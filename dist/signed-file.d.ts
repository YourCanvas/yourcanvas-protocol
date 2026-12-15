import { type KeyObject } from "node:crypto";
/** The largest signature file: 88 characters of base64 and a line break. */
export declare const MAX_SIGNATURE_BYTES = 1024;
export declare const signFile: (bytes: Buffer, key: KeyObject) => Buffer;
/** A key's public half as it is listed: the raw 32-byte Ed25519 key, base64url. */
export declare const publicKeyOf: (key: KeyObject) => string;
/** Which of `keys` made `signature` (the file's bytes), an Ed25519 signature over `bytes`; undefined when none did. */
export declare function signerOf(bytes: Buffer, signature: Buffer, keys: readonly string[]): string | undefined;
/**
 * The keys of `keys` still trusted once the keys in `seen` have signed a file that was taken: the last of `keys` that
 * was seen and every key listed after it. A key listed later replaces the ones before it, so once a file of the reserve
 * key is taken, the key before it is refused from then on, also when it leaked. A seen key that is not listed changes
 * nothing, so a release that lists a new pair trusts both.
 */
export declare function trustedKeys(keys: readonly string[], seen: Iterable<string>): readonly string[];
/** Whether `signature` (the file's bytes) is an Ed25519 signature over `bytes` by one of `keys`. */
export declare const signedBy: (bytes: Buffer, signature: Buffer, keys: readonly string[]) => boolean;
