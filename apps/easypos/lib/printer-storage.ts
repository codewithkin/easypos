/**
 * Remembers the Bluetooth printer the user picked, so every print after the
 * first goes straight to it — no scanning, no re-selecting.
 */
import * as SecureStore from "expo-secure-store";

const KEY = "easypos.savedPrinter.v1";

export interface SavedPrinter {
    /** BLE device id (MAC address on Android, UUID on iOS) */
    id: string;
    name: string;
    savedAt: string;
}

let cache: SavedPrinter | null | undefined;
const listeners = new Set<(p: SavedPrinter | null) => void>();

export async function getSavedPrinter(): Promise<SavedPrinter | null> {
    if (cache !== undefined) return cache;
    try {
        const raw = await SecureStore.getItemAsync(KEY);
        cache = raw ? (JSON.parse(raw) as SavedPrinter) : null;
    } catch {
        cache = null;
    }
    return cache;
}

export async function savePrinter(printer: { id: string; name: string }): Promise<SavedPrinter> {
    const saved: SavedPrinter = { ...printer, savedAt: new Date().toISOString() };
    cache = saved;
    await SecureStore.setItemAsync(KEY, JSON.stringify(saved));
    listeners.forEach((l) => l(saved));
    return saved;
}

export async function forgetPrinter(): Promise<void> {
    cache = null;
    await SecureStore.deleteItemAsync(KEY);
    listeners.forEach((l) => l(null));
}

export function subscribeSavedPrinter(listener: (p: SavedPrinter | null) => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

// ── Auto-print preference ───────────────────────────────────────────

const AUTO_PRINT_KEY = "easypos.autoPrint.v1";

/** Print the receipt automatically when a sale completes (default: on). */
export async function getAutoPrint(): Promise<boolean> {
    try {
        return (await SecureStore.getItemAsync(AUTO_PRINT_KEY)) !== "0";
    } catch {
        return true;
    }
}

export async function setAutoPrint(enabled: boolean): Promise<void> {
    await SecureStore.setItemAsync(AUTO_PRINT_KEY, enabled ? "1" : "0");
}
