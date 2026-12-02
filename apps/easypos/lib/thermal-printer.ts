/**
 * Bluetooth Thermal Printer — ESC/POS over BLE
 *
 * Uses react-native-ble-plx to find a paired 58mm/80mm thermal printer and
 * write ESC/POS bytes to its characteristic.
 *
 * Most cheap BT thermal printers expose a Serial Port Profile or a generic
 * GATT service with a writable characteristic (SPP-over-BLE).
 * Common service/characteristic UUIDs for "cashino", "goojprt", "xprinter" etc:
 *   Service:        49535343-FE7D-4AE5-8FA9-9FAFD205E455
 *   Characteristic: 49535343-8841-43F4-A8D4-ECBE34729BB3
 * We try known UUIDs first, then fall back to scanning all characteristics
 * for one that is writable.
 */

import { BleManager, type Device, type Characteristic } from "react-native-ble-plx";
import { Platform, PermissionsAndroid } from "react-native";
import { Buffer } from "buffer";

import { getSavedPrinter, savePrinter } from "./printer-storage";

// ── ESC/POS constants ────────────────────────────────────────────────

const ESC = 0x1b;
const GS = 0x1d;

// Known printer GATT service/characteristic UUID pairs
const KNOWN_PRINT_SERVICES = [
    // Generic BLE SPP (most common cheap printers)
    {
        service: "49535343-FE7D-4AE5-8FA9-9FAFD205E455",
        characteristic: "49535343-8841-43F4-A8D4-ECBE34729BB3",
    },
    // Cashino / GoojPrt
    {
        service: "000018F0-0000-1000-8000-00805F9B34FB",
        characteristic: "00002AF1-0000-1000-8000-00805F9B34FB",
    },
    // XPrinter / Rongta
    {
        service: "E7810A71-73AE-499D-8C15-FAA9AEF0C3F2",
        characteristic: "BEF8D6C9-9C21-4C9E-B632-BD58C1009F9F",
    },
];

// ── Singleton BleManager ─────────────────────────────────────────────

let _manager: BleManager | null = null;
function getManager(): BleManager {
    if (!_manager) {
        _manager = new BleManager();
    }
    return _manager;
}

// ── Error types ──────────────────────────────────────────────────────

export class PrinterError extends Error {
    constructor(
        message: string,
        public code:
            | "BLUETOOTH_OFF"
            | "NO_PRINTER_FOUND"
            | "CONNECTION_FAILED"
            | "NO_PRINT_CHARACTERISTIC"
            | "WRITE_FAILED"
            | "PERMISSION_DENIED"
            | "UNKNOWN",
    ) {
        super(message);
        this.name = "PrinterError";
    }
}

// ── Helpers ─────────────────────────────────────────────────────────

function strToBytes(str: string): Uint8Array {
    // Encode as latin-1 (ESC/POS standard charset)
    const bytes = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) {
        bytes[i] = str.charCodeAt(i) & 0xff;
    }
    return bytes;
}

function concat(...arrays: Uint8Array[]): Uint8Array {
    const total = arrays.reduce((n, a) => n + a.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const a of arrays) {
        out.set(a, offset);
        offset += a.length;
    }
    return out;
}

function bytesToBase64(bytes: Uint8Array): string {
    return Buffer.from(bytes).toString("base64");
}

// ── ESC/POS receipt builder ──────────────────────────────────────────

export interface ReceiptData {
    orgName: string;
    branchName: string;
    receiptNumber: string;
    createdAt: string;       // formatted date/time string
    cashierName: string;
    customerName?: string;
    customerPhone?: string;
    items: { name: string; qty: number; unitPrice: number; total: number }[];
    subtotal: number;
    discount: number;
    tax: number;
    total: number;
    paymentMethod: string;
    amountTendered?: number;
    change?: number;
    note?: string;
    currency?: string;
    verifyUrl: string;       // URL to print as QR
    receiptHeader?: string | null; // custom text under the shop name (Store → Receipt settings)
    receiptFooter?: string | null; // custom text replacing the default thank-you message
}

function center(text: string, width = 32): string {
    const pad = Math.max(0, Math.floor((width - text.length) / 2));
    return " ".repeat(pad) + text;
}

function leftRight(left: string, right: string, width = 32): string {
    const gap = Math.max(1, width - left.length - right.length);
    return left + " ".repeat(gap) + right;
}

function fmt(amount: number, currency = "$"): string {
    return `${currency}${amount.toFixed(2)}`;
}

/** Word-wrap free text (respecting user line breaks) to the printer width. */
function wrapLines(text: string | null | undefined, width: number): string[] {
    if (!text?.trim()) return [];
    const out: string[] = [];
    for (const para of text.trim().split(/\r?\n/)) {
        let line = "";
        for (const word of para.split(/\s+/).filter(Boolean)) {
            if (!line) line = word.slice(0, width);
            else if (line.length + 1 + word.length <= width) line += " " + word;
            else { out.push(line); line = word.slice(0, width); }
        }
        out.push(line);
    }
    return out.slice(0, 8); // keep receipts short
}

export function buildEscPosReceipt(data: ReceiptData): Uint8Array {
    const curr = data.currency ?? "$";
    const W = 32; // 58mm printer width in chars
    const out: Uint8Array[] = [];

    // Only ESC @ (reset) as a formatting command — everything else is plain text
    out.push(new Uint8Array([ESC, 0x40]));

    function line(s: string) {
        // Truncate to width so we never accidentally wrap
        out.push(strToBytes(s.slice(0, W) + "\n"));
    }
    function c(s: string) {
        // Manually center a string within W chars
        const s2 = s.slice(0, W);
        const pad = Math.max(0, Math.floor((W - s2.length) / 2));
        out.push(strToBytes(" ".repeat(pad) + s2 + "\n"));
    }
    function lr(left: string, right: string) {
        const l = left.slice(0, W - right.length - 1);
        const gap = W - l.length - right.length;
        out.push(strToBytes(l + " ".repeat(Math.max(1, gap)) + right + "\n"));
    }
    function blank() { out.push(strToBytes("\n")); }
    function dashes() { out.push(strToBytes("-".repeat(W) + "\n")); }
    function equals() { out.push(strToBytes("=".repeat(W) + "\n")); }

    // ── HEADER ──────────────────────────────────────────────────
    blank();
    c(data.orgName.toUpperCase());
    c(data.branchName);
    for (const l of wrapLines(data.receiptHeader, W)) c(l);
    c(data.createdAt);
    equals();

    // ── RECEIPT INFO ────────────────────────────────────────────
    c("Receipt #" + data.receiptNumber);
    blank();
    line("Cashier: " + data.cashierName.slice(0, 22));
    if (data.customerName) {
        line("Customer: " + data.customerName.slice(0, 21));
        if (data.customerPhone) {
            line("Phone: " + data.customerPhone.slice(0, 25));
        }
    }
    dashes();

    // ── ITEMS ───────────────────────────────────────────────────
    for (const item of data.items) {
        const amount = fmt(item.total, curr);
        const nameMax = W - amount.length - 1;
        const name = item.name.slice(0, nameMax);
        const gap = W - name.length - amount.length;
        out.push(strToBytes(name + " ".repeat(Math.max(1, gap)) + amount + "\n"));
        line("  " + item.qty + " x " + fmt(item.unitPrice, curr));
    }

    dashes();

    // ── TOTALS ──────────────────────────────────────────────────
    lr("Subtotal", fmt(data.subtotal, curr));
    if (data.discount > 0) {
        lr("Discount", "-" + fmt(data.discount, curr));
    }
    if (data.tax > 0) {
        lr("Tax", fmt(data.tax, curr));
    }
    dashes();
    lr("Payment", data.paymentMethod);
    if (data.amountTendered !== undefined) {
        lr("Tendered", fmt(data.amountTendered, curr));
        lr("Change", fmt(data.change ?? 0, curr));
    }

    // ── NOTE ────────────────────────────────────────────────────
    if (data.note?.trim()) {
        dashes();
        line("Note: " + data.note.trim().slice(0, 26));
    }

    // ── TOTAL ───────────────────────────────────────────────────
    equals();
    blank();
    c("TOTAL: " + fmt(data.total, curr));
    blank();

    // ── QR CODE ─────────────────────────────────────────────────
    equals();
    c("SCAN TO VERIFY");
    blank();

    // Center the QR code
    out.push(new Uint8Array([ESC, 0x61, 0x01])); // center

    const qrData = strToBytes(data.verifyUrl);
    const storeLen = qrData.length + 3;
    const pL = storeLen & 0xff;
    const pH = (storeLen >> 8) & 0xff;
    out.push(new Uint8Array([GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00])); // model 2
    out.push(new Uint8Array([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x04]));        // size 4
    out.push(new Uint8Array([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x30]));        // error L
    out.push(new Uint8Array([GS, 0x28, 0x6b, pL, pH, 0x31, 0x50, 0x30]));            // store
    out.push(qrData);
    out.push(new Uint8Array([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30]));        // print

    // Reset to left align
    out.push(new Uint8Array([ESC, 0x61, 0x00]));

    // ── FOOTER ──────────────────────────────────────────────────
    blank();
    equals();
    const footerLines = wrapLines(data.receiptFooter, W);
    if (footerLines.length) {
        for (const l of footerLines) c(l);
    } else {
        c("THANK YOU!");
        if (data.customerName) {
            c("Thank you " + data.customerName + "!");
        } else {
            c("For shopping at");
            c(data.orgName);
            blank();
            c("We appreciate your business");
        }
    }
    equals();
    blank();

    // ── Feed + cut ──────────────────────────────────────────────
    out.push(new Uint8Array([ESC, 0x64, 0x04]));      // feed 4 lines
    out.push(new Uint8Array([GS, 0x56, 0x41, 0x00])); // partial cut

    return concat(...out);
}

// ── BLE writing ─────────────────────────────────────────────────────

// BLE MTU is typically 23 bytes. Leave 3 bytes for overhead → 20 byte payload.
// Cheap thermal printers have tiny buffers, so chunk small and delay between writes.
const CHUNK_SIZE = 20;
const CHUNK_DELAY_MS = 30;

async function writeInChunks(
    char: Characteristic,
    data: Uint8Array,
): Promise<void> {
    console.log(`[BLE] Sending ${data.length} bytes in ${Math.ceil(data.length / CHUNK_SIZE)} chunks of ${CHUNK_SIZE}`);
    for (let offset = 0; offset < data.length; offset += CHUNK_SIZE) {
        const chunk = data.slice(offset, offset + CHUNK_SIZE);
        const b64 = bytesToBase64(chunk);
        await char.writeWithoutResponse(b64);
        await new Promise((r) => setTimeout(r, CHUNK_DELAY_MS));
    }
}

async function findPrintCharacteristic(
    device: Device,
): Promise<Characteristic | null> {
    const services = await device.services();

    // Try known UUIDs first
    for (const pair of KNOWN_PRINT_SERVICES) {
        const svc = services.find(
            (s) => s.uuid.toLowerCase() === pair.service.toLowerCase(),
        );
        if (svc) {
            const chars = await svc.characteristics();
            const c = chars.find(
                (ch) => ch.uuid.toLowerCase() === pair.characteristic.toLowerCase() && ch.isWritableWithoutResponse,
            );
            if (c) return c;
        }
    }

    // Fallback: scan all services for the first writable-without-response characteristic
    for (const svc of services) {
        const chars = await svc.characteristics();
        const c = chars.find((ch) => ch.isWritableWithoutResponse);
        if (c) return c;
    }

    return null;
}

/** Request Bluetooth permissions on Android */
async function requestBlePermissions(): Promise<boolean> {
    if (Platform.OS !== "android") {
        return true; // iOS handles permissions via Info.plist + the expo-camera/ble-plx plugins
    }

    try {
        if (Number(Platform.Version) >= 31) {
            // Android 12+ (API 31+): needs BLUETOOTH_SCAN + BLUETOOTH_CONNECT
            const result = await PermissionsAndroid.requestMultiple([
                PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
                PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
            ]);
            return (
                result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
                    PermissionsAndroid.RESULTS.GRANTED &&
                result[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
                    PermissionsAndroid.RESULTS.GRANTED
            );
        } else {
            // Android < 12 (API < 31): BLE scanning requires ACCESS_FINE_LOCATION
            const result = await PermissionsAndroid.request(
                PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
                {
                    title: "Location Permission Required",
                    message:
                        "Bluetooth printing requires location access on this Android version to scan for nearby printers.",
                    buttonPositive: "Allow",
                    buttonNegative: "Deny",
                },
            );
            return result === PermissionsAndroid.RESULTS.GRANTED;
        }
    } catch (err) {
        console.error("Error requesting BLE permissions:", err);
        return false;
    }
}

// ── Printer discovery ────────────────────────────────────────────────

const PRINTER_NAME_HINTS = [
    "print", "pos", "bt-", "cashino", "rongta", "xprinter", "goojprt",
    "rpp", "mtp", "btp", "pt-", "thermal", "receipt", "mpt", "zj-", "spp",
];

export function looksLikePrinter(name: string | null | undefined): boolean {
    const n = (name ?? "").toLowerCase();
    return n.length > 0 && PRINTER_NAME_HINTS.some((h) => n.includes(h));
}

export interface DiscoveredPrinter {
    id: string;
    name: string;
    rssi: number | null;
    likelyPrinter: boolean;
}

async function ensureBluetoothReady(manager: BleManager): Promise<void> {
    if (Platform.OS === "android") {
        const hasPermissions = await requestBlePermissions();
        if (!hasPermissions) {
            throw new PrinterError(
                "Bluetooth permissions were denied. Please grant Nearby devices / Bluetooth access in Settings.",
                "PERMISSION_DENIED",
            );
        }
    }
    const state = await manager.state();
    if (state === "PoweredOff") {
        throw new PrinterError("Bluetooth is turned off. Please enable Bluetooth and try again.", "BLUETOOTH_OFF");
    }
    if (state === "Unauthorized") {
        throw new PrinterError("Bluetooth permission was denied. Please grant Bluetooth access in Settings.", "PERMISSION_DENIED");
    }
}

/**
 * Scan for nearby Bluetooth devices so the user can pick their printer.
 * Calls `onUpdate` with the growing, de-duplicated list (likely printers first).
 * Returns a function that stops the scan early.
 */
export async function scanForPrinters(
    onUpdate: (devices: DiscoveredPrinter[]) => void,
    timeoutMs = 12_000,
): Promise<() => void> {
    const manager = getManager();
    await ensureBluetoothReady(manager);

    const found = new Map<string, DiscoveredPrinter>();
    let stopped = false;
    const stop = () => {
        if (stopped) return;
        stopped = true;
        clearTimeout(timer);
        manager.stopDeviceScan();
    };
    const timer = setTimeout(stop, timeoutMs);

    manager.startDeviceScan(null, { allowDuplicates: false }, (err, d) => {
        if (err) {
            stop();
            return;
        }
        if (!d) return;
        const name = d.name ?? d.localName;
        if (!name) return; // unnamed devices are never printers worth showing
        found.set(d.id, { id: d.id, name, rssi: d.rssi ?? null, likelyPrinter: looksLikePrinter(name) });
        onUpdate(
            [...found.values()].sort(
                (a, b) => Number(b.likelyPrinter) - Number(a.likelyPrinter) || (b.rssi ?? -999) - (a.rssi ?? -999),
            ),
        );
    });

    return stop;
}

/** Scan until the first device whose name looks like a printer. */
function scanForFirstPrinter(manager: BleManager, timeoutMs: number): Promise<Device> {
    return new Promise<Device>((resolve, reject) => {
        const timer = setTimeout(() => {
            manager.stopDeviceScan();
            reject(
                new PrinterError(
                    "No printer found. Make sure your printer is on and in range, or pick it under Store → Printer.",
                    "NO_PRINTER_FOUND",
                ),
            );
        }, timeoutMs);

        manager.startDeviceScan(null, { allowDuplicates: false }, (err, d) => {
            if (err) {
                clearTimeout(timer);
                manager.stopDeviceScan();
                reject(new PrinterError(err.message ?? "BLE scan error", "UNKNOWN"));
                return;
            }
            if (d && looksLikePrinter(d.name ?? d.localName)) {
                clearTimeout(timer);
                manager.stopDeviceScan();
                resolve(d);
            }
        });
    });
}

// ── Live connection (kept open between receipts) ─────────────────────

interface LiveConnection {
    device: Device;
    char: Characteristic;
    name: string;
}

let live: LiveConnection | null = null;
let idleTimer: ReturnType<typeof setTimeout> | null = null;
/** Drop the connection after a few idle minutes so the printer can sleep. */
const IDLE_DISCONNECT_MS = 5 * 60_000;

function scheduleIdleDisconnect() {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
        void disconnectPrinter();
    }, IDLE_DISCONNECT_MS);
}

export async function disconnectPrinter(): Promise<void> {
    const current = live;
    live = null;
    if (idleTimer) clearTimeout(idleTimer);
    if (current) {
        try {
            await getManager().cancelDeviceConnection(current.device.id);
        } catch {
            // already disconnected
        }
    }
}

async function connectTo(manager: BleManager, deviceId: string, fallbackName?: string): Promise<LiveConnection> {
    let connected: Device;
    try {
        connected = await manager.connectToDevice(deviceId, { timeout: 8_000 });
        await connected.discoverAllServicesAndCharacteristics();
        // Printers drop the first bytes if we write immediately after connecting
        await new Promise((r) => setTimeout(r, 400));
    } catch (err: any) {
        throw new PrinterError(
            `Could not connect to ${fallbackName ?? "printer"}: ${err?.message ?? "unknown error"}`,
            "CONNECTION_FAILED",
        );
    }

    const char = await findPrintCharacteristic(connected);
    if (!char) {
        try { await manager.cancelDeviceConnection(deviceId); } catch { /* ignore */ }
        throw new PrinterError(
            "Connected, but this device has no writable print channel. Is it a receipt printer?",
            "NO_PRINT_CHARACTERISTIC",
        );
    }

    const name = connected.name ?? connected.localName ?? fallbackName ?? "Printer";
    connected.onDisconnected(() => {
        if (live?.device.id === connected.id) live = null;
    });
    return { device: connected, char, name };
}

/**
 * Resolve a ready-to-write printer connection:
 *  1. reuse the open connection, else
 *  2. connect straight to the saved printer (no scan), else
 *  3. scan for the first printer-looking device and remember it.
 */
async function getPrinterConnection(manager: BleManager, timeoutMs: number): Promise<LiveConnection> {
    if (live) {
        const stillUp = await live.device.isConnected().catch(() => false);
        if (stillUp) return live;
        live = null;
    }

    const saved = await getSavedPrinter();
    if (saved) {
        try {
            live = await connectTo(manager, saved.id, saved.name);
            return live;
        } catch (err) {
            if (err instanceof PrinterError && err.code === "NO_PRINT_CHARACTERISTIC") throw err;
            // Saved printer off / out of range — fall through to a scan.
            console.warn("[BLE] Saved printer unreachable, scanning…", err);
        }
    }

    const found = await scanForFirstPrinter(manager, timeoutMs);
    live = await connectTo(manager, found.id, found.name ?? found.localName ?? undefined);
    await savePrinter({ id: live.device.id, name: live.name });
    return live;
}

/** Connect to a specific device (used by the printer picker) and remember it. */
export async function selectPrinter(device: { id: string; name: string }): Promise<void> {
    const manager = getManager();
    await ensureBluetoothReady(manager);
    if (live && live.device.id !== device.id) await disconnectPrinter();
    live = await connectTo(manager, device.id, device.name);
    await savePrinter({ id: device.id, name: live.name });
    scheduleIdleDisconnect();
}

/** Print ESC/POS bytes to the remembered printer (or find one the first time). */
export async function printReceiptBLE(
    receipt: Uint8Array,
    timeoutMs = 15_000,
): Promise<{ printerName: string }> {
    const manager = getManager();
    await ensureBluetoothReady(manager);

    let conn = await getPrinterConnection(manager, timeoutMs);
    try {
        await writeInChunks(conn.char, receipt);
    } catch (firstErr) {
        // Stale connection (printer slept / was power-cycled): reconnect once and retry.
        live = null;
        try {
            conn = await getPrinterConnection(manager, timeoutMs);
            await writeInChunks(conn.char, receipt);
        } catch (err: any) {
            if (err instanceof PrinterError) throw err;
            throw new PrinterError(`Failed to write receipt data: ${err?.message ?? "unknown error"}`, "WRITE_FAILED");
        }
    }

    scheduleIdleDisconnect();
    return { printerName: conn.name };
}
