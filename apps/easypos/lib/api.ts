import { SERVER_URL } from "@/lib/urls";
import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import type { AuthUser } from "@easypos/types";
import { router } from "expo-router";
import { clearSession, getAccessToken, getRefreshToken, saveSession } from "./auth-storage";

const BASE_URL = SERVER_URL;
const REQUEST_TIMEOUT_MS = 20_000;
const REFRESH_TIMEOUT_MS = 12_000;

// ── Error class ────────────────────────────────────────────────────

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

// ── Session refresh (single-flight) ────────────────────────────────

export type RefreshResult =
  | { status: "success"; user: AuthUser }
  | { status: "invalid" }
  | { status: "offline" };

let refreshPromise: Promise<RefreshResult> | null = null;

async function doRefresh(): Promise<RefreshResult> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) return { status: "invalid" };

  try {
    const { data } = await axios.post<{ accessToken: string; refreshToken: string; user: AuthUser }>(
      `${BASE_URL}/api/auth/refresh`,
      { refreshToken },
      { timeout: REFRESH_TIMEOUT_MS },
    );
    await saveSession(data);
    return { status: "success", user: data.user };
  } catch (error) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    // Only a definite "no" from the server ends the session; anything else
    // (timeouts, 5xx, no network) keeps the user signed in.
    if (status === 400 || status === 401 || status === 403) {
      await clearSession();
      return { status: "invalid" };
    }
    return { status: "offline" };
  }
}

/** Refresh the session. Concurrent callers share one request so a rotated token is never reused. */
export function refreshSession(): Promise<RefreshResult> {
  if (!refreshPromise) {
    refreshPromise = doRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

// Registered by the auth store (avoids a circular import).
let onSessionExpired: (() => void) | null = null;
export function setSessionExpiredHandler(handler: () => void) {
  onSessionExpired = handler;
}

// Endpoints whose 401 means "wrong credentials", never "token expired".
const NO_REFRESH_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
  "/auth/forgot-password",
  "/auth/reset-password",
];

function isNoRefreshPath(url: string | undefined) {
  return !!url && NO_REFRESH_PATHS.some((p) => url.startsWith(p) || url.startsWith(`/api${p}`));
}

// ── Axios instance for our API ─────────────────────────────────────

type RequestWithRetry = InternalAxiosRequestConfig & { _retry?: boolean };

export const apiClient = axios.create({
  baseURL: `${BASE_URL}/api`,
  headers: { "Content-Type": "application/json" },
  timeout: REQUEST_TIMEOUT_MS,
});

// Attach auth token to every outgoing request (except auth endpoints)
apiClient.interceptors.request.use(async (config) => {
  if (!isNoRefreshPath(config.url)) {
    const token = await getAccessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

async function setOffline(isOffline: boolean) {
  const { useAuthStore } = await import("@/store/auth");
  if (useAuthStore.getState().isOfflineMode !== isOffline) {
    useAuthStore.getState().setOfflineMode(isOffline);
  }
}

// Handle 401 → refresh + retry once; 402 → billing lock; convert AxiosError → ApiError
apiClient.interceptors.response.use(
  async (response) => {
    await setOffline(false);
    return response;
  },
  async (error: AxiosError<{ error?: string; message?: string; details?: unknown }>) => {
    const original = error.config as RequestWithRetry | undefined;

    // ── No response at all: offline / timeout ──
    if (!error.response) {
      await setOffline(true);
      const timedOut = error.code === "ECONNABORTED" || error.code === "ETIMEDOUT";
      throw new ApiError(
        0,
        timedOut ? "The server is taking too long to respond. Check your connection." : "No internet connection.",
      );
    }

    const { status, data } = error.response;

    // ── 402 Billing lock (trial_expired or payment_due) ──
    if (status === 402) {
      const reason = data?.error;
      const lockReason = reason === "trial_expired" || reason === "payment_due" ? reason : null;
      const message =
        typeof data?.message === "string"
          ? data.message
          : lockReason === "payment_due"
            ? "Your subscription payment is due. Please complete payment to continue."
            : "Your free trial has ended. Please subscribe to continue.";

      if (lockReason) {
        const { useAuthStore } = await import("@/store/auth");
        useAuthStore.getState().setBillingLockReason(lockReason);
        try {
          router.replace("/(app)/billing/plans" as any);
        } catch {
          // navigation not ready
        }
      }
      throw new ApiError(402, message, data?.details);
    }

    // ── 401 on an authenticated request: try one refresh ──
    const sentToken = !!original?.headers?.Authorization;
    if (status === 401 && original && sentToken && !isNoRefreshPath(original.url)) {
      if (!original._retry) {
        original._retry = true;
        const result = await refreshSession();
        if (result.status === "success") {
          const newToken = await getAccessToken();
          original.headers.Authorization = `Bearer ${newToken}`;
          return apiClient(original);
        }
        if (result.status === "offline") {
          await setOffline(true);
          throw new ApiError(0, "Couldn't reach the server. Check your connection and try again.");
        }
      }
      // Refresh was rejected (or the retried request still got 401): session is over.
      onSessionExpired?.();
      throw new ApiError(401, "Your session has expired. Please sign in again.");
    }

    // 401 on a protected endpoint without any token stored: nothing to refresh.
    if (status === 401 && original && !sentToken && !isNoRefreshPath(original.url)) {
      onSessionExpired?.();
      throw new ApiError(401, "Please sign in again.");
    }

    const message = data?.error ?? data?.message ?? error.message ?? "Request failed";
    throw new ApiError(status, message, data?.details);
  },
);

// ── apiFetch ───────────────────────────────────────────────────────

export async function apiFetch<T = unknown>(
  path: string,
  config?: Parameters<typeof apiClient.request>[0],
): Promise<T> {
  const { data } = await apiClient.request<T>({ url: path, ...config });
  return data;
}

// ── API convenience wrappers ───────────────────────────────────────

export const api = {
  get: <T = unknown>(path: string) =>
    apiFetch<T>(path, { method: "get" }),

  post: <T = unknown>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: "post", data: body }),

  put: <T = unknown>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: "put", data: body }),

  patch: <T = unknown>(path: string, body?: unknown) =>
    apiFetch<T>(path, { method: "patch", data: body }),

  delete: <T = unknown>(path: string) =>
    apiFetch<T>(path, { method: "delete" }),
};

// ── External HTTP client (presigned URLs etc., no auth interceptors) ──
export const http = axios.create();
