import type { ListedFile } from "./release.ts";
export declare const MAP_FORMAT = 1;
/** The largest map taken as listed (compressed), and the most its JSON may unpack to. */
export declare const MAX_MAP_BYTES: number;
export declare const MAX_MAP_JSON: number;
/** A chunk of the source: where it is, how many bytes it takes there (0 for all zeros), its size unpacked, its sum. */
export type Chunk = [offset: number, length: number, size: number, sha256: string];
export type Entry = {
    type: "dir";
    path: string;
    mode: number;
} | {
    type: "symlink";
    path: string;
    target: string;
} | {
    type: "file";
    path: string;
    mode: number;
    size: number;
    sha256: string;
    chunks: number[];
};
/** `packed`: the source is a `.ycpack` of zstd frames, one per chunk; otherwise the plain file itself, read by offset. */
export interface SyncMap {
    format: typeof MAP_FORMAT;
    packed: boolean;
    size: number;
    chunks: Chunk[];
    entries: Entry[];
}
export type SyncResult = {
    full: false;
    fetched: number;
    requests: number;
} | {
    full: true;
    reason: string;
    fetched: number;
};
/** How far a download is: the bytes that came, of the bytes it will take. */
export type SyncProgress = (p: {
    fetched: number;
    total: number;
}) => void;
/** Why a map is not taken, in words a person can read after "The update's map was refused: ". */
export declare class MapRefused extends Error {
}
/**
 * The map of a folder or a file, compressed (`.ycmap.zst`). A folder needs `pack`, where its chunks are written as
 * a `.ycpack`; a file without `pack` is its own source, read by offset (an AppImage's blocks are compressed already).
 */
export declare function makeMap(from: string, pack?: string): Promise<Buffer>;
/** The map in `bytes` (a `.ycmap.zst`), once its size and sum are the ones the release's list gives. Throws MapRefused. */
export declare function readMap(bytes: Buffer, listed: ListedFile): SyncMap;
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
/** Builds the map's tree in `into`. "full" means: fetch the whole release file instead. Reports the bytes fetched. */
export declare function sync(options: SyncOptions): Promise<SyncResult>;
