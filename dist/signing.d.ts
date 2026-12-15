export declare const HEADERS: {
    readonly device: "yce-device";
    readonly time: "yce-time";
    readonly nonce: "yce-nonce";
    readonly signature: "yce-signature";
};
/**
 * The newest protocol a side speaks, said in PROTOCOL_HEADER by every signed request and pairing; `OLDEST_PROTOCOL` is
 * the oldest it still answers. The supervisor's core routes (`x-core` in contracts/openapi.json) answer at any number.
 */
export declare const PROTOCOL = 2;
export declare const OLDEST_PROTOCOL = 2;
export declare const PROTOCOL_HEADER = "yce-protocol";
/** How far a request's time may be from the checking side's clock, either way. */
export declare const CLOCK_WINDOW_MS: number;
export interface SignedFields {
    method: string;
    /** The path with its query, exactly as sent. */
    path: string;
    /** SHA-256 of the body bytes, lowercase hex; of no bytes when there is no body. */
    body: string;
    /** Milliseconds since 1970, from the device's clock. */
    time: number;
    nonce: string;
    device: string;
}
export declare const utf8: (text: string) => Uint8Array;
export declare function base64url(bytes: ArrayBuffer | Uint8Array): string;
/** SHA-256 of the bytes (a text as its UTF-8), lowercase hex. */
export declare function sha256hex(bytes: Uint8Array | string): Promise<string>;
/** The bytes the Ed25519 signature is over: the fields as one RFC 8785 canonical JSON object, UTF-8. */
export declare const signedBytes: (fields: SignedFields) => Uint8Array;
/** A one-time number for a signed request: 18 random bytes, base64url. */
export declare const newNonce: () => string;
/** What signs with a device's Ed25519 key: the signature over `bytes`, base64url. Its private half stays where it is kept. */
export interface Signer {
    sign(bytes: Uint8Array): Promise<string>;
}
/**
 * A signer for a WebCrypto Ed25519 private key (in Node, a KeyObject's `toCryptoKey("Ed25519", false, ["sign"])`). Its
 * usages are not part of the type: Node's typings list usages the DOM's do not, so with both a Node key would not fit.
 */
export declare const cryptoKeySigner: (privateKey: Omit<CryptoKey, "usages">) => Signer;
/** The yce-* headers that sign one request of `device`. `time` and `nonce` are given only by tests. */
export declare function signatureHeaders(signer: Signer, device: string, method: string, pathWithQuery: string, body?: Uint8Array | string, { time, nonce }?: {
    time?: number;
    nonce?: string;
}): Promise<Record<string, string>>;
/** The refusal of a side on a number outside its range: the number the other side sent (null for none), and the range it reads. */
export interface ProtocolDiffers {
    code: "protocol differs";
    sent: number | null;
    reads: number;
    oldest: number;
}
/** The refusal for a request whose PROTOCOL_HEADER is outside OLDEST_PROTOCOL to PROTOCOL, or is missing; undefined when it is within. */
export declare function protocolDiffers(headers: Record<string, string | string[] | undefined>): ProtocolDiffers | undefined;
/** The signature headers of a request, read: each there and well formed. */
export interface SignatureHeaders {
    device: string;
    time: number;
    nonce: string;
    signature: string;
}
/**
 * The yce-* headers of a request, read; `"unsigned"` when one is missing, `"malformed"` when one is not of its form (a
 * time of up to 16 digits, a nonce of 16 to 128 base64url characters, a 64-byte signature in base64url).
 */
export declare function readSignatureHeaders(headers: Record<string, string | string[] | undefined>): SignatureHeaders | "unsigned" | "malformed";
/** Whether `publicKey` is a raw 32-byte Ed25519 public key in base64url, as a key list (PUT /host/devices) takes it. */
export declare const isPublicKey: (publicKey: unknown) => publicKey is string;
/** A raw 32-byte Ed25519 public key, base64url, as a WebCrypto key; undefined for anything else. */
export declare function importPublicKey(publicKey: string): Promise<CryptoKey | undefined>;
/** Whether `signature` (base64url) is `publicKey`'s Ed25519 signature over `bytes`; false for a key or signature not of their form. */
export declare function verifyBytes(publicKey: string, bytes: Uint8Array, signature: string): Promise<boolean>;
/** Whether the headers' signature is `publicKey`'s over this request: its method, its path with its query as sent, its body bytes. */
export declare function verifyRequest(publicKey: string, request: {
    method: string;
    path: string;
    body: Uint8Array | string;
}, signed: SignatureHeaders): Promise<boolean>;
/** Whether a request's time is within the window of `now`, either way. */
export declare const withinClockWindow: (time: number, now: number) => boolean;
