import { createHash } from "node:crypto";
import { constants as fsc } from "node:fs";
import { chmod, copyFile, link, lstat, mkdir, open, readdir, readlink, rm, symlink, type FileHandle } from "node:fs/promises";
import path from "node:path";
import { constants as zc, zstdCompressSync, zstdDecompressSync } from "node:zlib";
import type { ListedFile } from "./release.ts";

export const MAP_FORMAT = 1;
/** The largest map taken as listed (compressed), and the most its JSON may unpack to. */
export const MAX_MAP_BYTES = 16 * 1024 * 1024;
export const MAX_MAP_JSON = 64 * 1024 * 1024;

const MIN = 16 * 1024;
const AVG = 64 * 1024;
const MAX = 256 * 1024;
const MASK_S = 0xffffc000 | 0;
const MASK_L = 0xfffc0000 | 0;
const WINDOW = 4 * 1024 * 1024;
const GAP = 64 * 1024;
const SPAN = 4 * 1024 * 1024;
const MISSING_FOR_FULL = 0.6;
const ZEROS = Buffer.alloc(MAX);
const isZeroChunk = (bytes: Buffer) => ZEROS.subarray(0, bytes.length).equals(bytes);

const GEAR = Uint32Array.from({ length: 256 }, (_, i) => createHash("sha256").update(`yourcanvas-gear-${i}`).digest().readUInt32BE(0));

/** A chunk of the source: where it is, how many bytes it takes there (0 for all zeros), its size unpacked, its sum. */
export type Chunk = [offset: number, length: number, size: number, sha256: string];
export type Entry =
  | { type: "dir"; path: string; mode: number }
  | { type: "symlink"; path: string; target: string }
  | { type: "file"; path: string; mode: number; size: number; sha256: string; chunks: number[] };
/** `packed`: the source is a `.ycpack` of zstd frames, one per chunk; otherwise the plain file itself, read by offset. */
export interface SyncMap {
  format: typeof MAP_FORMAT;
  packed: boolean;
  size: number;
  chunks: Chunk[];
  entries: Entry[];
}
export type SyncResult = { full: false; fetched: number; requests: number } | { full: true; reason: string; fetched: number };
/** How far a download is: the bytes that came, of the bytes it will take. */
export type SyncProgress = (p: { fetched: number; total: number }) => void;

/** Why a map is not taken, in words a person can read after "The update's map was refused: ". */
export class MapRefused extends Error {}

/** The length of the chunk that starts at `start`, FastCDC with normalised chunking. */
function cut(buf: Buffer, start: number, end: number): number {
  let n = end - start;
  if (n <= MIN) return n;
  if (n > MAX) n = MAX;
  const normal = Math.min(AVG, n);
  let h = 0;
  let i = MIN;
  for (; i < normal; i++) {
    h = (h << 1) + GEAR[buf[start + i]!]! | 0;
    if ((h & MASK_S) === 0) return i + 1;
  }
  for (; i < n; i++) {
    h = (h << 1) + GEAR[buf[start + i]!]! | 0;
    if ((h & MASK_L) === 0) return i + 1;
  }
  return n;
}

async function* chunksOf(handle: FileHandle): AsyncGenerator<{ offset: number; bytes: Buffer }> {
  const buf = Buffer.allocUnsafe(WINDOW);
  let base = 0;
  let start = 0;
  let have = 0;
  let done = false;
  for (;;) {
    if (!done && have - start < MAX) {
      buf.copy(buf, 0, start, have);
      base += start;
      have -= start;
      start = 0;
      while (!done && have < WINDOW) {
        const { bytesRead } = await handle.read(buf, have, WINDOW - have, base + have);
        if (bytesRead === 0) done = true;
        have += bytesRead;
      }
    }
    if (start >= have) return;
    const length = cut(buf, start, have);
    yield { offset: base + start, bytes: buf.subarray(start, start + length) };
    start += length;
  }
}

const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

async function sumOf(file: string): Promise<string> {
  const handle = await open(file, "r");
  try {
    const hash = createHash("sha256");
    const buf = Buffer.allocUnsafe(WINDOW);
    for (let at = 0, n = 1; n > 0; at += n) {
      n = (await handle.read(buf, 0, WINDOW, at)).bytesRead;
      hash.update(buf.subarray(0, n));
    }
    return hash.digest("hex");
  } finally {
    await handle.close();
  }
}

/**
 * The map of a folder or a file, compressed (`.ycmap.zst`). A folder needs `pack`, where its chunks are written as
 * a `.ycpack`; a file without `pack` is its own source, read by offset (an AppImage's blocks are compressed already).
 */
export async function makeMap(from: string, pack?: string): Promise<Buffer> {
  const top = await lstat(from);
  if (top.isDirectory() && pack === undefined) throw new Error("a folder's map needs a pack");
  const entries: Entry[] = [];
  const files: { entry: Extract<Entry, { type: "file" }>; file: string }[] = [];
  const add = (rel: string, file: string, mode: number) => {
    const entry = { type: "file" as const, path: rel, mode, size: 0, sha256: "", chunks: [] };
    entries.push(entry);
    files.push({ entry, file });
  };
  const walk = async (rel: string) => {
    for (const name of (await readdir(path.join(from, rel))).sort()) {
      const sub = rel === "" ? name : `${rel}/${name}`;
      const file = path.join(from, sub);
      const st = await lstat(file);
      if (st.isDirectory()) {
        entries.push({ type: "dir", path: sub, mode: st.mode & 0o777 });
        await walk(sub);
      } else if (st.isSymbolicLink()) entries.push({ type: "symlink", path: sub, target: await readlink(file) });
      else if (st.isFile()) add(sub, file, st.mode & 0o777);
      else throw new Error(`${sub} is neither a file, a folder nor a link`);
    }
  };
  if (top.isDirectory()) await walk("");
  else add(path.basename(from), from, top.mode & 0o777);

  const chunks: Chunk[] = [];
  const known = new Map<string, number>();
  const out = pack === undefined ? undefined : await open(pack, "w");
  let size = out === undefined ? top.size : 0;
  try {
    for (const { entry, file } of files) {
      const handle = await open(file, "r");
      const whole = createHash("sha256");
      try {
        for await (const { offset, bytes } of chunksOf(handle)) {
          whole.update(bytes);
          entry.size += bytes.length;
          const sum = sha256(bytes);
          let index = known.get(sum);
          if (index === undefined) {
            index = chunks.length;
            known.set(sum, index);
            if (isZeroChunk(bytes)) chunks.push([out === undefined ? offset : size, 0, bytes.length, sum]);
            else if (out === undefined) chunks.push([offset, bytes.length, bytes.length, sum]);
            else {
              const packed = zstdCompressSync(bytes, { params: { [zc.ZSTD_c_compressionLevel]: 12 } });
              await out.write(packed, 0, packed.length, size);
              chunks.push([size, packed.length, bytes.length, sum]);
              size += packed.length;
            }
          }
          entry.chunks.push(index);
        }
      } finally {
        await handle.close();
      }
      entry.sha256 = whole.digest("hex");
    }
  } finally {
    await out?.close();
  }
  const map: SyncMap = { format: MAP_FORMAT, packed: out !== undefined, size, chunks, entries };
  const json = Buffer.from(JSON.stringify(map));
  parseMap(json);
  return zstdCompressSync(json, { params: { [zc.ZSTD_c_compressionLevel]: 19 } });
}

/** The map in `bytes` (a `.ycmap.zst`), once its size and sum are the ones the release's list gives. Throws MapRefused. */
export function readMap(bytes: Buffer, listed: ListedFile): SyncMap {
  if (bytes.length > MAX_MAP_BYTES) throw new MapRefused("it is larger than a map is");
  if (bytes.length !== listed.size || sha256(bytes) !== listed.sha256) throw new MapRefused("it is not the one the release lists");
  let json: Buffer;
  try {
    json = zstdDecompressSync(bytes, { maxOutputLength: MAX_MAP_JSON });
  } catch {
    throw new MapRefused("it does not unpack within its limit");
  }
  return parseMap(json);
}

const SUM = /^[0-9a-f]{64}$/;
const count = (n: unknown, min = 0): n is number => Number.isSafeInteger(n) && (n as number) >= min;
const mode = (m: unknown) => Number.isInteger(m) && (m as number) >= 0 && (m as number) <= 0o777;
const plainPath = (p: unknown): p is string => typeof p === "string" && p.length <= 4096 && !/[\0\\]/.test(p) && !p.startsWith("/")
  && p.split("/").every((s) => s !== "" && s !== "." && s !== "..");

function inside(link: string, target: unknown): boolean {
  if (typeof target !== "string" || target.length === 0 || target.length > 4096 || /[\0\\]/.test(target) || target.startsWith("/")) return false;
  const parts = target.split("/");
  const up = parts.findIndex((s) => s !== "..");
  const rest = up === -1 ? [] : parts.slice(up);
  if (rest.length === 0 || !rest.every((s) => s !== "" && s !== "." && s !== "..")) return false;
  return up <= link.split("/").length - 1;
}

function parseMap(json: Buffer): SyncMap {
  try {
    return checkMap(JSON.parse(json.toString("utf8")));
  } catch (e) {
    throw e instanceof MapRefused ? e : new MapRefused("it is not valid JSON");
  }
}

function checkMap(map: SyncMap): SyncMap {
  if (map?.format !== MAP_FORMAT) throw new MapRefused("its format is not one this version reads");
  if (typeof map.packed !== "boolean" || !count(map.size) || !Array.isArray(map.chunks) || !Array.isArray(map.entries)) throw new MapRefused("it is not a map");
  for (const c of map.chunks) {
    const fine = Array.isArray(c) && c.length === 4 && count(c[0]) && count(c[1]) && count(c[2], 1) && c[2] <= MAX && typeof c[3] === "string" && SUM.test(c[3])
      && c[0] + c[1] <= map.size && (c[1] === 0 || (map.packed ? c[1] <= SPAN : c[1] === c[2]));
    if (!fine) throw new MapRefused("a chunk in it is not placed, sized and summed as a map's are");
  }
  const folders = new Set<string>([""]);
  const folded = new Set<string>();
  for (const e of map.entries) {
    if (!plainPath(e?.path)) throw new MapRefused("a path in it leaves its folder");
    const key = e.path.normalize("NFC").toLowerCase();
    if (folded.has(key)) throw new MapRefused("a path is in it twice");
    folded.add(key);
    if (!folders.has(path.posix.dirname(e.path).replace(/^\.$/, ""))) throw new MapRefused("a path in it is not in a folder before it");
    if (e.type === "dir" && mode(e.mode)) folders.add(e.path);
    else if (e.type === "symlink") {
      if (!inside(e.path, e.target)) throw new MapRefused("a link in it leaves its folder");
    } else if (e.type === "file" && mode(e.mode) && count(e.size) && typeof e.sha256 === "string" && SUM.test(e.sha256) && Array.isArray(e.chunks)) {
      let sum = 0;
      for (const i of e.chunks) {
        if (!Number.isInteger(i) || map.chunks[i] === undefined) throw new MapRefused("a file in it names a chunk it does not have");
        sum += map.chunks[i]![2];
      }
      if (sum !== e.size) throw new MapRefused("a file in it is not the size of its chunks");
    } else throw new MapRefused("an entry in it is not a file, a folder or a link");
  }
  return map;
}

export interface SyncOptions {
  map: SyncMap;
  /** The address of the map's source: its `.ycpack`, or the plain file. */
  source: string;
  /** Earlier trees or files to take chunks from; a folder is matched path by path, a file is cut and used whole. */
  seeds: readonly string[];
  /** A folder that is not there yet; the tree is built in it. Removed again when the result is "full" or on an error. */
  into: string;
  /** Link an unchanged file instead of copying it where the disk cannot clone. */
  hardlink?: boolean;
  /** Told the bytes it will fetch once it knows them, then each time some came. */
  onProgress?: SyncProgress;
}

type Spot = { file: string; offset: number };

/** Builds the map's tree in `into`. "full" means: fetch the whole release file instead. Reports the bytes fetched. */
export async function sync(options: SyncOptions): Promise<SyncResult> {
  checkMap(options.map);
  await mkdir(options.into);
  try {
    const result = await build(options);
    if (result.full) await rm(options.into, { recursive: true, force: true });
    return result;
  } catch (e) {
    await rm(options.into, { recursive: true, force: true });
    throw e;
  }
}

async function build({ map, source, seeds, into, hardlink = false, onProgress }: SyncOptions): Promise<SyncResult> {
  const folders: string[] = [];
  const files: string[] = [];
  for (const seed of seeds) {
    const st = await lstat(seed).catch(() => undefined);
    if (st?.isDirectory()) folders.push(seed);
    else if (st?.isFile()) files.push(seed);
  }
  const index = new Map<string, number>(map.chunks.map((c, i) => [c[3], i]));
  const local = new Map<number, Spot>();
  const note = (e: Extract<Entry, { type: "file" }>, file: string) => {
    let at = 0;
    for (const i of e.chunks) {
      if (!local.has(i)) local.set(i, { file, offset: at });
      at += map.chunks[i]![2];
    }
  };
  const scan = async (file: string) => {
    const handle = await open(file, "r");
    try {
      for await (const { offset, bytes } of chunksOf(handle)) {
        if (isZeroChunk(bytes)) continue;
        const i = index.get(sha256(bytes));
        if (i !== undefined && !local.has(i)) local.set(i, { file, offset });
      }
    } finally {
      await handle.close();
    }
  };

  for (const e of map.entries) if (e.type === "dir") await mkdir(path.join(into, e.path));
  const misses: Extract<Entry, { type: "file" }>[] = [];
  for (const e of map.entries) {
    if (e.type !== "file") continue;
    const out = path.join(into, e.path);
    if (await whole(e, out, folders, hardlink)) note(e, out);
    else misses.push(e);
  }
  for (const e of misses) {
    for (const seed of folders) {
      const file = path.join(seed, e.path);
      if ((await lstat(file).catch(() => undefined))?.isFile()) await scan(file);
    }
  }
  for (const file of files) await scan(file);

  const wanted = new Map<number, Spot[]>();
  const seen = new Reader();
  try {
    for (const e of misses) {
      const out = path.join(into, e.path);
      const handle = await open(out, "w", 0o600);
      try {
        await handle.truncate(e.size);
        let at = 0;
        for (const i of e.chunks) {
          const [, length, size, sum] = map.chunks[i]!;
          const spot = local.get(i);
          const bytes = length === 0 || spot === undefined ? undefined : await seen.read(spot, size);
          if (bytes !== undefined && sha256(bytes) === sum) await handle.write(bytes, 0, size, at);
          else if (length !== 0) {
            if (spot !== undefined) local.delete(i);
            wanted.set(i, [...(wanted.get(i) ?? []), { file: out, offset: at }]);
          }
          at += size;
        }
      } finally {
        await handle.close();
      }
    }
  } finally {
    await seen.close();
  }

  const spans: { start: number; end: number; chunks: number[] }[] = [];
  for (const i of [...wanted.keys()].sort((a, b) => map.chunks[a]![0] - map.chunks[b]![0])) {
    const [offset, length] = map.chunks[i]!;
    const last = spans.at(-1);
    if (last !== undefined && offset - last.end <= GAP && offset + length - last.start <= SPAN) {
      last.end = Math.max(last.end, offset + length);
      last.chunks.push(i);
    } else spans.push({ start: offset, end: offset + length, chunks: [i] });
  }
  const missing = spans.reduce((n, s) => n + s.end - s.start, 0);
  if (missing > MISSING_FOR_FULL * map.size) return { full: true, reason: "most of it is missing", fetched: 0 };

  const remote = new Ranges(source, map.size, onProgress && ((fetched) => onProgress({ fetched, total: missing })));
  onProgress?.({ fetched: 0, total: missing });
  for (const span of spans) {
    const got = await remote.get(span.start, span.end);
    if (typeof got === "string") return { full: true, reason: got, fetched: remote.fetched };
    for (const i of span.chunks) {
      const [offset, length, size, sum] = map.chunks[i]!;
      const slice = got.subarray(offset - span.start, offset - span.start + length);
      let bytes: Buffer;
      try {
        bytes = map.packed ? zstdDecompressSync(slice, { maxOutputLength: size }) : slice;
      } catch {
        return { full: true, reason: "a chunk does not unpack to its size", fetched: remote.fetched };
      }
      if (bytes.length !== size || sha256(bytes) !== sum) return { full: true, reason: "a chunk does not match its sum", fetched: remote.fetched };
      for (const spot of wanted.get(i)!) await writeAt(spot, bytes);
    }
  }

  for (const e of misses) {
    const out = path.join(into, e.path);
    if (await sumOf(out) !== e.sha256) throw new Error(`${e.path} came out other than its map says`);
    await chmod(out, e.mode);
  }
  for (const e of map.entries) if (e.type === "symlink") await symlink(e.target, path.join(into, e.path));
  for (const e of [...map.entries].reverse()) if (e.type === "dir") await chmod(path.join(into, e.path), e.mode);
  return { full: false, fetched: remote.fetched, requests: remote.requests };
}

async function whole(e: Extract<Entry, { type: "file" }>, out: string, folders: string[], hardlink: boolean): Promise<boolean> {
  for (const seed of folders) {
    const from = path.join(seed, e.path);
    const st = await lstat(from).catch(() => undefined);
    if (!st?.isFile() || st.size !== e.size) continue;
    let linked = false;
    try {
      await copyFile(from, out, fsc.COPYFILE_FICLONE_FORCE);
    } catch {
      if (hardlink && (st.mode & 0o777) === e.mode) linked = await link(from, out).then(() => true, () => false);
      if (!linked) await copyFile(from, out);
    }
    if (await sumOf(out) === e.sha256) {
      if (!linked) await chmod(out, e.mode);
      return true;
    }
    await rm(out, { force: true });
  }
  return false;
}

class Reader {
  private last: { file: string; handle: FileHandle } | undefined;
  private readonly buf = Buffer.allocUnsafe(MAX);

  async read({ file, offset }: Spot, size: number): Promise<Buffer | undefined> {
    if (this.last?.file !== file) {
      await this.close();
      this.last = { file, handle: await open(file, "r") };
    }
    const { bytesRead } = await this.last.handle.read(this.buf, 0, size, offset);
    return bytesRead === size ? this.buf.subarray(0, size) : undefined;
  }

  async close(): Promise<void> {
    const was = this.last;
    this.last = undefined;
    await was?.handle.close();
  }
}

async function writeAt({ file, offset }: Spot, bytes: Buffer): Promise<void> {
  const handle = await open(file, "r+");
  try {
    await handle.write(bytes, 0, bytes.length, offset);
  } finally {
    await handle.close();
  }
}

/** Range reads of one source; a redirect (GitHub's to its storage) is followed once and asked again on 403 or 404. */
class Ranges {
  fetched = 0;
  requests = 0;
  private at: string | undefined;
  private readonly source: string;
  private readonly size: number;
  private readonly came: ((fetched: number) => void) | undefined;

  constructor(source: string, size: number, came?: (fetched: number) => void) {
    this.source = source;
    this.size = size;
    this.came = came;
  }

  private async ask(from: string, range: string): Promise<{ res: Response; at: string }> {
    let at = from;
    for (let hops = 0; hops < 5; hops++) {
      this.requests++;
      const res = await fetch(at, { redirect: "manual", headers: { range, "accept-encoding": "identity" } });
      const location = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
      if (location === null) return { res, at };
      await res.body?.cancel();
      at = new URL(location, at).href;
    }
    throw new Error("the release's address redirects too often");
  }

  async get(start: number, end: number): Promise<Buffer | string> {
    const range = `bytes=${start}-${end - 1}`;
    let { res, at } = await this.ask(this.at ?? this.source, range);
    if ((res.status === 403 || res.status === 404) && this.at !== undefined && this.at !== this.source) {
      await res.body?.cancel();
      ({ res, at } = await this.ask(this.source, range));
    }
    this.at = at;
    if (res.status !== 206) {
      await res.body?.cancel();
      if (res.status === 200) return "the server sends whole files only";
      throw new Error(`the release's server answered ${res.status}`);
    }
    const encoding = res.headers.get("content-encoding");
    if ((encoding !== null && encoding !== "identity") || res.headers.get("content-range") !== `bytes ${start}-${end - 1}/${this.size}`) {
      await res.body?.cancel();
      return "the server sent another part than asked";
    }
    const parts: Buffer[] = [];
    let got = 0;
    for await (const part of res.body!) {
      got += part.length;
      this.fetched += part.length;
      if (got > end - start) return "the server sent more than asked";
      this.came?.(this.fetched);
      parts.push(Buffer.from(part));
    }
    if (got !== end - start) return "the server sent less than asked";
    return Buffer.concat(parts);
  }
}
