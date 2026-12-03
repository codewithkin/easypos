import { create } from "zustand";
import { router } from "expo-router";
import type { AuthUser } from "@easypos/types";

import { api, ApiError, refreshSession, setSessionExpiredHandler } from "@/lib/api";
import {
  clearSession,
  getCachedUser,
  getRefreshToken,
  hasCompletedFirstOnlineSignIn,
  migrateLegacyStorage,
  saveSession,
  setCachedUser,
} from "@/lib/auth-storage";
import { queryClient } from "@/lib/query-client";
import { toast } from "@/lib/toast";
import { useSaleStore } from "@/store/sale";

type BillingLockReason = "trial_expired" | "payment_due";
type Session = { accessToken: string; refreshToken: string; user: AuthUser };

interface AuthState {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isOfflineMode: boolean;
  hasCompletedOnlineSignIn: boolean;
  billingLockReason: BillingLockReason | null;
  isLoading: boolean;
  isInitialized: boolean;

  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (data: {
    orgName: string;
    email: string;
    password: string;
    name: string;
    logoUrl?: string;
    trialPlan?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  setUser: (user: AuthUser) => void;
  setOfflineMode: (isOfflineMode: boolean) => void;
  setBillingLockReason: (reason: BillingLockReason | null) => void;
}

const SIGNED_OUT = {
  user: null,
  isAuthenticated: false,
  isOfflineMode: false,
  billingLockReason: null,
} as const;

/** Drop every trace of the previous user's data held in memory. */
function resetInMemoryData() {
  queryClient.cancelQueries();
  queryClient.clear();
  useSaleStore.getState().reset();
}

/** Don't let a slow network keep the app on the splash screen. */
function withTimeout<T>(promise: Promise<T>, ms: number, onTimeout: T): Promise<T> {
  return Promise.race([promise, new Promise<T>((resolve) => setTimeout(() => resolve(onTimeout), ms))]);
}

export const useAuthStore = create<AuthState>((set, get) => {
  async function startSession(session: Session) {
    const previousUserId = get().user?.id;
    await saveSession(session);
    if (previousUserId !== session.user.id) resetInMemoryData();
    set({
      user: session.user,
      isAuthenticated: true,
      isOfflineMode: false,
      hasCompletedOnlineSignIn: true,
      billingLockReason: null,
      isLoading: false,
    });
  }

  let expiring = false;
  function expireSession() {
    if (expiring || !get().isAuthenticated) return;
    expiring = true;
    void (async () => {
      await clearSession();
      resetInMemoryData();
      set({ ...SIGNED_OUT });
      toast.error("Signed out", "Your session has expired. Please sign in again.");
      try {
        router.replace("/(auth)/login");
      } catch {
        // navigation not mounted yet; the (app) layout redirects anyway
      }
      expiring = false;
    })();
  }
  setSessionExpiredHandler(expireSession);

  return {
    user: null,
    isAuthenticated: false,
    isOfflineMode: false,
    hasCompletedOnlineSignIn: false,
    billingLockReason: null,
    isLoading: false,
    isInitialized: false,

    initialize: async () => {
      if (get().isInitialized) return;
      set({ isLoading: true });

      try {
        await migrateLegacyStorage();
        const [refreshToken, cachedUser, hasOnlineSignIn] = await Promise.all([
          getRefreshToken(),
          getCachedUser(),
          hasCompletedFirstOnlineSignIn(),
        ]);

        if (!refreshToken) {
          set({ ...SIGNED_OUT, hasCompletedOnlineSignIn: hasOnlineSignIn, isInitialized: true, isLoading: false });
          return;
        }

        // With a cached profile we can open the app right away if the network is slow.
        const refreshing = refreshSession();
        const result = await withTimeout(refreshing, cachedUser ? 6_000 : 15_000, {
          status: "offline" as const,
        });

        // If we gave up waiting, still apply the real answer when it arrives.
        if (result.status === "offline") {
          void refreshing.then((late) => {
            if (late.status === "success" && get().isAuthenticated) {
              set({ user: late.user, isOfflineMode: false });
            } else if (late.status === "invalid" && get().isAuthenticated) {
              expireSession();
            }
          });
        }

        if (result.status === "success") {
          set({
            user: result.user,
            isAuthenticated: true,
            isOfflineMode: false,
            hasCompletedOnlineSignIn: true,
            billingLockReason: null,
            isInitialized: true,
            isLoading: false,
          });
          return;
        }

        if (result.status === "offline" && cachedUser) {
          // Keep working offline; the next successful request refreshes the session.
          set({
            user: cachedUser,
            isAuthenticated: true,
            isOfflineMode: true,
            hasCompletedOnlineSignIn: true,
            isInitialized: true,
            isLoading: false,
          });
          return;
        }

        // Refresh rejected (session revoked/expired) or offline with nothing cached.
        set({ ...SIGNED_OUT, hasCompletedOnlineSignIn: hasOnlineSignIn, isInitialized: true, isLoading: false });
      } catch (error) {
        console.warn("[auth] initialize failed", error);
        set({ ...SIGNED_OUT, isInitialized: true, isLoading: false });
      }
    },

    login: async (email, password) => {
      set({ isLoading: true });
      try {
        const session = await api.post<Session>("/auth/login", {
          email: email.trim().toLowerCase(),
          password,
        });
        await startSession(session);
      } catch (err) {
        set({ isLoading: false });
        throw err;
      }
    },

    register: async (data) => {
      set({ isLoading: true });
      try {
        const session = await api.post<Session>("/auth/register", {
          ...data,
          email: data.email.trim().toLowerCase(),
        });
        await startSession(session);
      } catch (err) {
        set({ isLoading: false });
        throw err;
      }
    },

    logout: async () => {
      const refreshToken = await getRefreshToken();
      // Sign out locally first so the UI never waits on the network.
      await clearSession();
      resetInMemoryData();
      set({ ...SIGNED_OUT });
      if (refreshToken) {
        // Best effort: revoke this device's session on the server.
        api.post("/auth/logout", { refreshToken }).catch(() => undefined);
      }
    },

    changePassword: async (currentPassword, newPassword) => {
      const session = await api.post<Session>("/auth/change-password", { currentPassword, newPassword });
      await saveSession(session);
      set({ user: session.user });
    },

    setUser: (user) => {
      void setCachedUser(user);
      set({ user });
    },

    setOfflineMode: (isOfflineMode) => set({ isOfflineMode }),

    setBillingLockReason: (reason) => set({ billingLockReason: reason }),
  };
});

export function isNetworkError(error: unknown) {
  return error instanceof ApiError && error.status === 0;
}
