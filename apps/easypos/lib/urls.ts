/** Public base URLs used by the app. */
export const SERVER_URL = (process.env.EXPO_PUBLIC_SERVER_URL ?? "https://api.easypos.co.zw").replace(/\/$/, "");
export const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL ?? "https://easypos.co.zw").replace(/\/$/, "");

/**
 * URL printed as a QR on every receipt. Opens a public "Genuine receipt" page on
 * the website for anyone's phone camera; the in-app scanner understands it too.
 */
export function receiptVerifyUrl(receiptNumber: string): string {
    return `${WEB_URL}/verify/${encodeURIComponent(receiptNumber)}`;
}

/** Map any scanned receipt URL (website or API) to the public API verify endpoint. */
export function toApiVerifyUrl(scanned: string): string | null {
    if (scanned.includes("/api/sales/verify/")) return scanned;
    const m = scanned.match(/^https?:\/\/[^/]+\/verify\/([^/?#]+)/);
    return m ? `${SERVER_URL}/api/sales/verify/${m[1]}` : null;
}
