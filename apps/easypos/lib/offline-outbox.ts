/**
 * Offline sales queue.
 *
 * Stored in AsyncStorage (SecureStore caps values at ~2 KB, which a handful of
 * queued sales easily exceeds). All read-modify-write operations go through a
 * lock so a sale queued while a sync is running is never lost. Each entry
 * remembers who made it, so it is only ever replayed under that user's session.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import type { CreateSaleRequest } from "@easypos/types";

const OUTBOX_KEY = "easypos.outbox.v2";
const LEGACY_SECURESTORE_KEY = "easypos_offline_outbox_v1";

export type SaleOutboxEntry = {
  id: string;
  type: "create_sale";
  createdAt: string;
  retryCount: number;
  lastError: string | null;
  /** userId + orgId that queued the sale (absent on entries queued by older builds). */
  ownerUserId?: string;
  ownerOrgId?: string;
  payload: CreateSaleRequest;
};

type OutboxState = { version: 2; entries: SaleOutboxEntry[] };

// ── Lock ───────────────────────────────────────────────────────────

let chain: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}

// ── Persistence ────────────────────────────────────────────────────

function isValidEntry(entry: any): entry is SaleOutboxEntry {
  return (
    !!entry &&
    typeof entry.id === "string" &&
    entry.type === "create_sale" &&
    typeof entry.createdAt === "string" &&
    typeof entry.retryCount === "number" &&
    !!entry.payload
  );
}

let migrated = false;
async function migrateLegacy(entries: SaleOutboxEntry[]): Promise<SaleOutboxEntry[]> {
  if (migrated) return entries;
  migrated = true;
  try {
    const raw = await SecureStore.getItemAsync(LEGACY_SECURESTORE_KEY);
    if (!raw) return entries;
    const legacy = JSON.parse(raw) as { entries?: unknown[] };
    const known = new Set(entries.map((e) => e.id));
    const extra = (legacy.entries ?? []).filter(isValidEntry).filter((e) => !known.has(e.id));
    const merged = [...entries, ...extra];
    await AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify({ version: 2, entries: merged }));
    await SecureStore.deleteItemAsync(LEGACY_SECURESTORE_KEY);
    return merged;
  } catch {
    return entries;
  }
}

async function readState(): Promise<OutboxState> {
  let entries: SaleOutboxEntry[] = [];
  try {
    const raw = await AsyncStorage.getItem(OUTBOX_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<OutboxState>;
      entries = Array.isArray(parsed?.entries) ? parsed.entries.filter(isValidEntry) : [];
    }
  } catch {
    // Corrupt JSON: start fresh rather than crash (should never happen with AsyncStorage)
    entries = [];
  }
  entries = await migrateLegacy(entries);
  return { version: 2, entries };
}

async function writeState(state: OutboxState): Promise<void> {
  await AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(state));
}

// ── Public API ─────────────────────────────────────────────────────

function createEntryId() {
  return `outbox_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createClientMutationId() {
  return `sale_mut_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

type Owner = { userId: string; orgId: string };

function belongsTo(entry: SaleOutboxEntry, owner?: Owner | null) {
  return !owner || entry.ownerUserId === owner.userId;
}

/**
 * Entries the given user may replay. Untagged entries (queued by builds before
 * 1.1) are claimed — and permanently tagged — by the first signed-in user to
 * look at the queue, so they can never be replayed by two different accounts.
 */
export function listOutboxEntries(owner?: Owner | null): Promise<SaleOutboxEntry[]> {
  return withLock(async () => {
    const state = await readState();
    if (owner && state.entries.some((e) => !e.ownerUserId)) {
      state.entries = state.entries.map((e) =>
        e.ownerUserId ? e : { ...e, ownerUserId: owner.userId, ownerOrgId: owner.orgId },
      );
      await writeState(state);
    }
    return state.entries
      .filter((e) => belongsTo(e, owner))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  });
}

export async function getOutboxCount(owner?: Owner | null): Promise<number> {
  return (await listOutboxEntries(owner)).length;
}

export function enqueueSaleMutation(
  payload: CreateSaleRequest,
  owner?: Owner | null,
): Promise<SaleOutboxEntry> {
  return withLock(async () => {
    const state = await readState();
    const entry: SaleOutboxEntry = {
      id: createEntryId(),
      type: "create_sale",
      createdAt: new Date().toISOString(),
      retryCount: 0,
      lastError: null,
      ownerUserId: owner?.userId,
      ownerOrgId: owner?.orgId,
      payload,
    };
    state.entries.push(entry);
    await writeState(state);
    return entry;
  });
}

export function removeOutboxEntry(entryId: string): Promise<void> {
  return withLock(async () => {
    const state = await readState();
    const next = state.entries.filter((e) => e.id !== entryId);
    if (next.length !== state.entries.length) await writeState({ version: 2, entries: next });
  });
}

export function markOutboxEntryError(entryId: string, message: string): Promise<void> {
  return withLock(async () => {
    const state = await readState();
    let changed = false;
    const next = state.entries.map((e) => {
      if (e.id !== entryId) return e;
      changed = true;
      return { ...e, retryCount: e.retryCount + 1, lastError: message };
    });
    if (changed) await writeState({ version: 2, entries: next });
  });
}

export function clearOutbox(): Promise<void> {
  return withLock(() => AsyncStorage.removeItem(OUTBOX_KEY));
}
