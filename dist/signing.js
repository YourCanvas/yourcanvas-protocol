import { canonical } from "./canonical.js";
export const HEADERS = {
    device: "yce-device",
    time: "yce-time",
    nonce: "yce-nonce",
    signature: "yce-signature",
};
/**
 * The newest protocol a side speaks, said in PROTOCOL_HEADER by every signed request and pairing; `OLDEST_PROTOCOL` is
 * the oldest it still answers. The supervisor's core routes (`x-core` in contracts/openapi.json) answer at any number.
 */
export const PROTOCOL = 2;
export const OLDEST_PROTOCOL = 2;
export const PROTOCOL_HEADER = "yce-protocol";
/** How far a request's time may be from the checking side's clock, either way. */
export const CLOCK_WINDOW_MS = 2 * 60_000;
export const utf8 = (text) => new TextEncoder().encode(text);
export function base64url(bytes) {
    let text = "";
    for (const b of new Uint8Array(bytes))
        text += String.fromCharCode(b);
    return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64url(text) {
    if (!/^[A-Za-z0-9_-]*$/.test(text) || text.length % 4 === 1)
        return undefined;
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(text.length / 4) * 4, "="));
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}
/** SHA-256 of the bytes (a text as its UTF-8), lowercase hex. */
export async function sha256hex(bytes) {
    const data = typeof bytes === "string" ? utf8(bytes) : bytes;
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
    return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}
/** The bytes the Ed25519 signature is over: the fields as one RFC 8785 canonical JSON object, UTF-8. */
export const signedBytes = (fields) => utf8(canonical(fields));
/** A one-time number for a signed request: 18 random bytes, base64url. */
export const newNonce = () => base64url(crypto.getRandomValues(new Uint8Array(18)));
/**
 * A signer for a WebCrypto Ed25519 private key (in Node, a KeyObject's `toCryptoKey("Ed25519", false, ["sign"])`). Its
 * usages are not part of the type: Node's typings list usages the DOM's do not, so with both a Node key would not fit.
 */
export const cryptoKeySigner = (privateKey) => ({
    async sign(bytes) {
        return base64url(await crypto.subtle.sign("Ed25519", privateKey, bytes));
    },
});
/** The yce-* headers that sign one request of `device`. `time` and `nonce` are given only by tests. */
export async function signatureHeaders(signer, device, method, pathWithQuery, body = "", { time = Date.now(), nonce = newNonce() } = {}) {
    const bytes = signedBytes({ method, path: pathWithQuery, body: await sha256hex(body), time, nonce, device });
    return {
        [HEADERS.device]: device,
        [HEADERS.time]: String(time),
        [HEADERS.nonce]: nonce,
        [HEADERS.signature]: await signer.sign(bytes),
        [PROTOCOL_HEADER]: String(PROTOCOL),
    };
}
/** The refusal for a request whose PROTOCOL_HEADER is outside OLDEST_PROTOCOL to PROTOCOL, or is missing; undefined when it is within. */
export function protocolDiffers(headers) {
    const v = headers[PROTOCOL_HEADER];
    const sent = typeof v === "string" && /^\d{1,9}$/.test(v) ? Number(v) : null;
    return sent !== null && sent >= OLDEST_PROTOCOL && sent <= PROTOCOL ? undefined : { code: "protocol differs", sent, reads: PROTOCOL, oldest: OLDEST_PROTOCOL };
}
/**
 * The yce-* headers of a request, read; `"unsigned"` when one is missing, `"malformed"` when one is not of its form (a
 * time of up to 16 digits, a nonce of 16 to 128 base64url characters, a 64-byte signature in base64url).
 */
export function readSignatureHeaders(headers) {
    const header = (name) => {
        const v = headers[name];
        return typeof v === "string" ? v : undefined;
    };
    const device = header(HEADERS.device);
    const time = header(HEADERS.time);
    const nonce = header(HEADERS.nonce);
    const signature = header(HEADERS.signature);
    if (!device || !time || !nonce || !signature)
        return "unsigned";
    if (!/^\d{1,16}$/.test(time) || !/^[A-Za-z0-9_-]{16,128}$/.test(nonce) || !/^[A-Za-z0-9_-]{86}$/.test(signature))
        return "malformed";
    return { device, time: Number(time), nonce, signature };
}
/** Whether `publicKey` is a raw 32-byte Ed25519 public key in base64url, as a key list (PUT /host/devices) takes it. */
export const isPublicKey = (publicKey) => typeof publicKey === "string" && /^[A-Za-z0-9_-]{43}$/.test(publicKey);
/** A raw 32-byte Ed25519 public key, base64url, as a WebCrypto key; undefined for anything else. */
export async function importPublicKey(publicKey) {
    const raw = isPublicKey(publicKey) ? fromBase64url(publicKey) : undefined;
    if (!raw)
        return undefined;
    try {
        return await crypto.subtle.importKey("raw", raw, "Ed25519", true, ["verify"]);
    }
    catch {
        return undefined;
    }
}
/** Whether `signature` (base64url) is `publicKey`'s Ed25519 signature over `bytes`; false for a key or signature not of their form. */
export async function verifyBytes(publicKey, bytes, signature) {
    const key = await importPublicKey(publicKey);
    const raw = fromBase64url(signature);
    if (!key || !raw || raw.length !== 64)
        return false;
    return crypto.subtle.verify("Ed25519", key, raw, bytes);
}
/** Whether the headers' signature is `publicKey`'s over this request: its method, its path with its query as sent, its body bytes. */
export async function verifyRequest(publicKey, request, signed) {
    const bytes = signedBytes({ method: request.method, path: request.path, body: await sha256hex(request.body), time: signed.time, nonce: signed.nonce, device: signed.device });
    return verifyBytes(publicKey, bytes, signed.signature);
}
/** Whether a request's time is within the window of `now`, either way. */
export const withinClockWindow = (time, now) => Math.abs(now - time) <= CLOCK_WINDOW_MS;
