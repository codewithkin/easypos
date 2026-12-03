/**
 * Session storage.
 *
 *  - Tokens live in SecureStore (small, secret). Every call is wrapped: Android's
 *    keystore can throw (e.g. after a reinstall/restore), and a throwing read
 *    must never leave the app stuck on the splash screen.
 *  - The cached user profile is not secret and can exceed SecureStore's ~2 KB
 *    value limit, so it lives in AsyncStorage.
 *  - Tokens are memoised in memory so each API request doesn't hit the keystore.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import type { AuthUser } from "@easypos/types";

const ACCESS_TOKEN_KEY = "easypos_access_token";
const REFRESH_TOKEN_KEY = "easypos_refresh_token";
const USER_KEY = "easypos.user.v2";
const FIRST_ONLINE_SIGNIN_KEY = "easypos.firstOnlineSignIn.v2";

// Pre-1.1 builds kept these in SecureStore.
const LEGACY_USER_KEY = "easypos_auth_user_snapshot";
const LEGACY_FIRST_SIGNIN_KEY = "easypos_first_online_signin";

// ── Safe SecureStore helpers ───────────────────────────────────────

async function secureGet(key: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key);
  } catch (error) {
    console.warn(`[auth-storage] could not read ${key}; discarding it`, error);
    await secureDelete(key);
    return null;
  }
}

async function secureSet(key: string, value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, value);
  } catch (error) {
    console.warn(`[auth-storage] could not write ${key}`, error);
  }
}

async function secureDelete(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {
    // nothing to delete
  }
}

// ── Tokens ─────────────────────────────────────────────────────────

let memo: { access: string | null; refresh: string | null } | null = null;

async function loadTokens() {
  if (!memo) {
    const [access, refresh] = await Promise.all([secureGet(ACCESS_TOKEN_KEY), secureGet(REFRESH_TOKEN_KEY)]);
    memo = { access, refresh };
  }
  return memo;
}

export async function getAccessToken(): Promise<string | null> {
  return (await loadTokens()).access;
}

export async function getRefreshToken(): Promise<string | null> {
  return (await loadTokens()).refresh;
}

export async function setTokens(accessToken: string, refreshToken: string): Promise<void> {
  memo = { access: accessToken, refresh: refreshToken };
  await Promise.all([secureSet(ACCESS_TOKEN_KEY, accessToken), secureSet(REFRESH_TOKEN_KEY, refreshToken)]);
}

export async function clearTokens(): Promise<void> {
  memo = { access: null, refresh: null };
  await Promise.all([secureDelete(ACCESS_TOKEN_KEY), secureDelete(REFRESH_TOKEN_KEY)]);
}

// ── Cached user (for offline start-up) ────────────────────────────

export async function getCachedUser(): Promise<AuthUser | null> {
  try {
    const raw = await AsyncStorage.getItem(USER_KEY);
    if (!raw) return null;
    const user = JSON.parse(raw) as AuthUser;
    return user && typeof user.id === "string" && user.org ? user : null;
  } catch {
    await clearCachedUser();
    return null;
  }
}

export async function setCachedUser(user: AuthUser): Promise<void> {
  try {
    await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch (error) {
    console.warn("[auth-storage] could not cache user", error);
  }
}

export async function clearCachedUser(): Promise<void> {
  try {
    await AsyncStorage.removeItem(USER_KEY);
  } catch {
    // ignore
  }
}

// ── "Has signed in online on this device" flag ─────────────────────

export async function hasCompletedFirstOnlineSignIn(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(FIRST_ONLINE_SIGNIN_KEY)) === "1";
  } catch {
    return false;
  }
}

export async function markFirstOnlineSignInCompleted(): Promise<void> {
  try {
    await AsyncStorage.setItem(FIRST_ONLINE_SIGNIN_KEY, "1");
  } catch {
    // ignore
  }
}

// ── Whole-session helpers ──────────────────────────────────────────

/** Persist everything a successful login/refresh returns. */
export async function saveSession(session: { accessToken: string; refreshToken: string; user: AuthUser }) {
  await Promise.all([
    setTokens(session.accessToken, session.refreshToken),
    setCachedUser(session.user),
    markFirstOnlineSignInCompleted(),
  ]);
}

export async function clearSession(): Promise<void> {
  await Promise.all([clearTokens(), clearCachedUser()]);
}

/** One-time clean-up of values older builds stored in SecureStore. */
export async function migrateLegacyStorage(): Promise<void> {
  try {
    if ((await AsyncStorage.getItem("easypos.storageMigrated.v2")) === "1") return;
    const legacyFlag = await secureGet(LEGACY_FIRST_SIGNIN_KEY);
    if (legacyFlag === "1") await markFirstOnlineSignInCompleted();
    await Promise.all([secureDelete(LEGACY_USER_KEY), secureDelete(LEGACY_FIRST_SIGNIN_KEY)]);
    await AsyncStorage.setItem("easypos.storageMigrated.v2", "1");
  } catch {
    // best effort
  }
}
