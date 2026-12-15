import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { closeSync, fsyncSync, openSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const SALT = 16;
const NONCE = 12;
const TAG = 16;

/** A sealed file or envelope that does not open with the key it was given: a wrong key, a wrong role, or changed. */
export class DoesNotOpen extends Error {}

const keyFor = (key: Uint8Array, salt: Uint8Array) => Buffer.from(hkdfSync("sha256", key, salt, "yourcanvas sealed file", 32));

/** `plain` sealed under `key` for `role`: the one line of a sealed file. */
export function seal(key: Uint8Array, role: string, plain: Uint8Array | string): string {
  const salt = randomBytes(SALT);
  const nonce = randomBytes(NONCE);
  const cipher = createCipheriv("aes-256-gcm", keyFor(key, salt), nonce, { authTagLength: TAG });
  cipher.setAAD(Buffer.from(role, "utf8"));
  const sealed = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);
  return [salt, nonce, sealed].map((b) => b.toString("base64url")).join(".");
}

/** What `seal` sealed, opened with the same key and role; DoesNotOpen for anything else. */
export function unseal(key: Uint8Array, role: string, line: string): Buffer {
  const parts = line.trim().split(".");
  const [salt, nonce, sealed] = parts.map((p) => Buffer.from(p, "base64url"));
  if (parts.length !== 3 || !parts.every((p) => /^[A-Za-z0-9_-]+$/.test(p)) || salt.length !== SALT || nonce.length !== NONCE || sealed.length < TAG) {
    throw new DoesNotOpen(`${role} is not in the sealed form.`);
  }
  const decipher = createDecipheriv("aes-256-gcm", keyFor(key, salt), nonce, { authTagLength: TAG });
  decipher.setAAD(Buffer.from(role, "utf8"));
  decipher.setAuthTag(sealed.subarray(sealed.length - TAG));
  try {
    return Buffer.concat([decipher.update(sealed.subarray(0, sealed.length - TAG)), decipher.final()]);
  } catch {
    throw new DoesNotOpen(`${role} does not open with this key.`);
  }
}

/** Where the sealed form of `file` lives. */
export const sealedPath = (file: string) => `${file}.sealed`;

/**
 * Writes `text` (or bytes) to `file` whole or not at all, readable by its owner only, and on the disk before it returns:
 * a file that held a good secret is replaced only by a whole new one, and a half-written copy is removed.
 */
export function writeWhole(file: string, text: string | Buffer): void {
  const next = `${file}.${randomBytes(6).toString("hex")}.new`;
  const fd = openSync(next, "wx", 0o600);
  try {
    try {
      writeFileSync(fd, text);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(next, file);
  } catch (error) {
    rmSync(next, { force: true });
    throw error;
  }
  const dir = openSync(path.dirname(file), "r");
  try {
    fsyncSync(dir);
  } finally {
    closeSync(dir);
  }
}

/** Keeps `text` as the sealed form of `file`, under `key`, with the file's name as its role. */
export function writeSealed(file: string, key: Uint8Array, text: string): void {
  writeWhole(sealedPath(file), `${seal(key, path.basename(file), text)}\n`);
}

/** The text kept as the sealed form of `file`; throws ENOENT when there is none, DoesNotOpen when it does not open. */
export function readSealed(file: string, key: Uint8Array): string {
  return unseal(key, path.basename(file), readFileSync(sealedPath(file), "utf8")).toString("utf8");
}
