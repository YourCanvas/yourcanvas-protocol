/** A sealed file or envelope that does not open with the key it was given: a wrong key, a wrong role, or changed. */
export declare class DoesNotOpen extends Error {
}
/** `plain` sealed under `key` for `role`: the one line of a sealed file. */
export declare function seal(key: Uint8Array, role: string, plain: Uint8Array | string): string;
/** What `seal` sealed, opened with the same key and role; DoesNotOpen for anything else. */
export declare function unseal(key: Uint8Array, role: string, line: string): Buffer;
/** Where the sealed form of `file` lives. */
export declare const sealedPath: (file: string) => string;
/**
 * Writes `text` (or bytes) to `file` whole or not at all, readable by its owner only, and on the disk before it returns:
 * a file that held a good secret is replaced only by a whole new one, and a half-written copy is removed.
 */
export declare function writeWhole(file: string, text: string | Buffer): void;
/** Keeps `text` as the sealed form of `file`, under `key`, with the file's name as its role. */
export declare function writeSealed(file: string, key: Uint8Array, text: string): void;
/** The text kept as the sealed form of `file`; throws ENOENT when there is none, DoesNotOpen when it does not open. */
export declare function readSealed(file: string, key: Uint8Array): string;
