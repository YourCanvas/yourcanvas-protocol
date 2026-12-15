import { createPublicKey, sign, verify } from "node:crypto";
/** The largest signature file: 88 characters of base64 and a line break. */
export const MAX_SIGNATURE_BYTES = 1024;
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
export const signFile = (bytes, key) => Buffer.from(`${sign(null, bytes, key).toString("base64")}\n`, "utf8");
/** A key's public half as it is listed: the raw 32-byte Ed25519 key, base64url. */
export const publicKeyOf = (key) => createPublicKey(key).export({ format: "jwk" }).x;
/** Which of `keys` made `signature` (the file's bytes), an Ed25519 signature over `bytes`; undefined when none did. */
export function signerOf(bytes, signature, keys) {
    if (signature.length > MAX_SIGNATURE_BYTES)
        return undefined;
    const text = signature.toString("utf8").trim();
    if (!BASE64.test(text))
        return undefined;
    const raw = Buffer.from(text, "base64");
    if (raw.length !== 64)
        return undefined;
    return keys.find((x) => {
        try {
            return verify(null, bytes, createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x }, format: "jwk" }), raw);
        }
        catch {
            return false;
        }
    });
}
/**
 * The keys of `keys` still trusted once the keys in `seen` have signed a file that was taken: the last of `keys` that
 * was seen and every key listed after it. A key listed later replaces the ones before it, so once a file of the reserve
 * key is taken, the key before it is refused from then on, also when it leaked. A seen key that is not listed changes
 * nothing, so a release that lists a new pair trusts both.
 */
export function trustedKeys(keys, seen) {
    const at = Math.max(0, ...[...seen].map((key) => keys.indexOf(key)));
    return keys.slice(at);
}
/** Whether `signature` (the file's bytes) is an Ed25519 signature over `bytes` by one of `keys`. */
export const signedBy = (bytes, signature, keys) => signerOf(bytes, signature, keys) !== undefined;
