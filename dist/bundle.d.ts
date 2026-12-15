import type { KeyObject } from "node:crypto";
import { IMPORTED_PREFIX, type LoadedMcp, type LoadedPackage, type PackageFiles } from "./format/load.ts";
import type { Source } from "./format/types.ts";
export { IMPORTED_PREFIX };
export declare const BUNDLE_FILE = "sources-bundle.json";
export declare const SIGNATURE_FILE = "sources-bundle.sig";
/**
 * The gallery's list of widgets beside the bundle, `index.json` with the bundle's `serial`, and its signature by the
 * same key, `index.sig`, as the bundle's: the supervisor checks both as an engine checks the bundle.
 */
export declare const INDEX_FILE = "index.json";
export declare const INDEX_SIGNATURE_FILE = "index.sig";
/**
 * The public halves of the gallery's keys an engine trusts, raw 32-byte Ed25519 keys in base64url: the key the gallery
 * signs with, then its reserve, whose private half is kept offline, so a lost or leaked key is replaced by a bundle the
 * engines already trust. Once a home took a file of the reserve, it refuses the key before it (`trustedKeys`). Only a
 * test trusts other keys.
 */
export declare const GALLERY_KEYS: readonly string[];
/**
 * The largest bundle taken: 33 sources are about 1 MB, so this leaves room for many hundreds. It is raised long before
 * it is needed, as every release still supported must read the bundle the gallery publishes. The supervisor fetches no
 * more.
 */
export declare const MAX_BUNDLE_BYTES: number;
/**
 * The format of the bundle itself this version reads, its field `format`. A bundle of another format is not taken: the
 * engine keeps the last one it could read and says the app needs an update.
 */
export declare const BUNDLE_FORMAT = 1;
/**
 * The format of a source's package this version reads, which the gallery's build writes beside each source: the oldest
 * format that holds it. A source of a higher format is skipped, the rest taken: a newer gallery can carry a package this
 * engine cannot read yet. One of a lower format is read, as each format only adds to the one before.
 */
export declare const SOURCE_FORMAT = 27;
/** The format of an MCP server's entry (format/README.md, "An MCP server"): 13 added it, so an older engine skips one. */
export declare const MCP_FORMAT = 13;
/** The format of an MCP server's entry with typed operations or its tools judged: 16 added both. */
export declare const MCP_OPERATIONS_FORMAT = 16;
/** The format of an MCP server's entry whose calls name an account (mcp.context) or put the input under one argument (inputAt): 17. */
export declare const MCP_CONTEXT_FORMAT = 17;
/** The format of an MCP server's entry whose operations read their answer with a map or sets authorize: 19. */
export declare const MCP_MAP_FORMAT = 19;
/** The format of an MCP server's entry with own-app metadata (needs, help, scopes, account) or read args templates: 20. */
export declare const MCP_OWN_APP_FORMAT = 20;
/** The format of an MCP server's entry whose operations look something up first, or whose actions take args: 26. */
export declare const MCP_BEFORE_FORMAT = 26;
/** The oldest format that holds an MCP server's entry. */
export declare const mcpFormatOf: (server: LoadedMcp) => number;
/**
 * The format a package is written in, which the gallery's build writes beside it: the oldest that holds it, so the most
 * engines read it. A later format adds here the test of what it added, so a package without it stays of the format
 * before and the releases that read that one keep it.
 */
export declare function sourceFormatOf(pkg: LoadedPackage): number;
export interface Withdrawn {
    source: string;
    /** Why, in plain English, for a person to read. */
    reason: string;
}
/**
 * A withdrawal lifted: the source may be a source again. It lifts a withdrawal of a lower serial, in this bundle's
 * `restored`, beside `withdrawn`; the gallery's file `restored.json` in git, read by its build.
 */
export type Restored = Withdrawn;
/**
 * A source in a bundle that is skipped, not refused: of a format this version does not read, or a package of its own
 * that is not whole or does not load. The rest of the bundle is taken.
 */
export interface Skipped {
    source: string;
    /** Why, in English, after "The catalogue's source <id> is skipped: ". */
    why: string;
}
export interface Bundle {
    format: typeof BUNDLE_FORMAT;
    serial: number;
    madeAt: string;
    /** The sources of SOURCE_FORMAT or lower whose package is whole (and, after `checkPackages`, loads). */
    sources: Array<{
        id: string;
        files: PackageFiles;
    }>;
    /** The sources left out of `sources`, each with why. */
    skipped: Skipped[];
    withdrawn: Withdrawn[];
    restored: Restored[];
}
/** Why a bundle is not taken, in words a person can read after "The catalogue from the gallery was refused: ". */
export declare class BundleRefused extends Error {
}
/** A bundle of a format this version does not read: not taken, and the app needs an update. */
export declare class BundleNewer extends BundleRefused {
    readonly format: number;
    /** The format this version reads: the bundle's, or for a shared source (`readShared`) a package's. */
    readonly reads: number;
    constructor(format: number, reads?: number);
}
/**
 * Reads a bundle's shape: what it says, its files decoded; a source whose package is not whole is skipped. Throws
 * BundleRefused. Not its packages: see `checkPackages`.
 */
export declare function parseBundle(bytes: Buffer): Bundle;
/**
 * The sources a bundle withdraws and those it restores, read on their own, with its serial when it has one: only
 * `withdrawn`, `restored` and `serial`, each entry of the form taken and the rest left out, whatever else of the bundle
 * is wrong or of a later form; a source on both lists is on neither. For a bundle whose signature holds: a withdrawal or
 * a restoration from it is in force also when the bundle itself is refused (a lower serial, a form this version does
 * not know); between the two, the one of the higher serial holds.
 */
export declare function withdrawalsIn(bytes: Buffer): {
    serial: number | undefined;
    withdrawn: Withdrawn[];
    restored: Restored[];
};
/** A bundle after `checkPackages`: each source it takes with its package as the loader read it, so none is read twice. */
export interface CheckedBundle extends Bundle {
    sources: Array<{
        id: string;
        files: PackageFiles;
        pkg: LoadedPackage;
    }>;
    /** The MCP servers it names, each as `loadMcpFiles` read it: not packages, so not in `sources`. */
    servers: Array<{
        id: string;
        files: PackageFiles;
        server: LoadedMcp;
    }>;
}
/**
 * The bundle with every package checked by the loader, and that each is under its own id; one that is not is moved to
 * `skipped` with why, the rest taken (not those skipped already).
 */
export declare function checkPackages(bundle: Bundle): CheckedBundle;
/**
 * The bytes of a new bundle, for the tool (bundle-tool.ts): every package whole, checked by the loader and read back
 * the way this engine reads one before it is signed, none skipped. Throws BundleRefused.
 */
export declare function makeBundle({ serial, madeAt, packages, withdrawn, restored }: {
    serial: number;
    madeAt: string;
    packages: Array<{
        files: PackageFiles;
    }>;
    withdrawn: Withdrawn[];
    restored?: Restored[];
}): Buffer;
/** The signature file for `bytes`, by the gallery's private key. */
export declare const signBundle: (bytes: Buffer, key: KeyObject) => Buffer;
export { publicKeyOf, signedBy, signerOf, trustedKeys } from "./signed-file.ts";
/**
 * A source someone shared: one source as a bundle holds one, `{"format", "id", "files"}`, UTF-8 JSON, unsigned, so
 * never reviewed. The connection engine adds it under IMPORTED_PREFIX + its id, which no gallery package has, so a
 * gallery source and an imported one never take each other's place. It reaches only https, and shares no sign-in.
 */
export declare const MAX_SHARED_BYTES: number;
/** The shared file of the package `files`: its source, operations and words, read back as `readShared` reads one. Throws BundleRefused. */
export declare function makeShared(files: PackageFiles): Buffer;
/**
 * Reads a shared file by the bundle's own checks (its shape, paths, base64 and format as `parseBundle` reads a source,
 * then `checkPackages`) and the rules of a shared one, and gives it as it is added: under IMPORTED_PREFIX + its id,
 * only `source.json`'s `id` written anew, loaded again. Throws BundleRefused, or BundleNewer with `reads` SOURCE_FORMAT.
 */
export declare function readShared(bytes: Buffer): {
    id: string;
    files: PackageFiles;
    pkg: LoadedPackage;
};
/**
 * Every address a source's source.json names, as written: its lists of origins, its requests' origins, its sign-in
 * address and the addresses of its account check; a `{settings.<name>}` template stands for an address the person gives.
 */
export declare function addressesOf(source: Partial<Source> & {
    pictureOrigins?: string[];
}): string[];
