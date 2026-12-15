import { type ValidateFunction } from "ajv/dist/2020.js";
import { FormatError } from "./rules.ts";
import { type ToolAnswer } from "./mcp-call.ts";
import { type ImapOperation, type ImapSource, type McpOperation, type McpSource, type McpWords, type OpenOperation, type OpenSource, type Operation, type Source, type Version, type Versions, type Words } from "./types.ts";
export { FormatError };
export interface LoadedOperation<M extends Operation | OpenOperation | ImapOperation = Operation> {
    id: string;
    manifest: M;
    /** SHA-256 over `source.json` and this operation's file, each framed as name, length, bytes. */
    digest: string;
    validateInput: ValidateFunction;
    validateOutput: ValidateFunction;
}
interface PackageParts {
    /** The bytes of `source.json`, which every operation's digest frames. */
    sourceBytes: Buffer;
    /** The texts for a person in other languages, by the tag of their `words.<tag>.json`; in no digest. */
    words: Record<string, Words>;
    /** Why these settings do not fit the source, in plain words, or undefined when they do. */
    settingsProblem(settings: unknown): string | undefined;
}
/**
 * A source with sign-in: its operations run in the account's browser, except its reads without an account, which the
 * fetcher reads as an open source's (`isOpenOperation`, `openPart`).
 */
export interface SignedInPackage extends PackageParts {
    kind: "signed-in";
    source: Source;
    operations: Array<LoadedOperation | LoadedOperation<OpenOperation>>;
}
/** An open source: no account, no browser; its reads go through the fetcher. */
export interface OpenPackage extends PackageParts {
    kind: "open";
    source: OpenSource;
    operations: LoadedOperation<OpenOperation>[];
}
/** A mail source speaking IMAP4 and SMTP submission through the host's binary bridge (source format 21). */
export interface ImapPackage extends PackageParts {
    kind: "imap";
    source: ImapSource;
    operations: LoadedOperation<ImapOperation>[];
}
export type LoadedPackage = SignedInPackage | OpenPackage | ImapPackage;
/** Whether a loaded operation is a read without an account: its first step is a `fetch`. */
export declare const isOpenOperation: (op: LoadedOperation<Operation | OpenOperation | ImapOperation>) => op is LoadedOperation<OpenOperation>;
/** A source with an account as an open source, for its reads without an account: what the fetcher's rules read. */
export declare function asOpenSource(source: Source): OpenSource;
/**
 * The part of a package read without an account, as an open package of the same id: an open source itself, or of a
 * source with an account its reads without an account, with its settings and words; undefined when
 * it has none. A connection of a source with an account is a connection of this part.
 */
export declare function openPart(pkg: LoadedPackage): OpenPackage | undefined;
/** A package's files, each by its path inside it (`operations/inbox.list.json`), in order. */
export type PackageFiles = ReadonlyMap<string, Buffer>;
/** A package folder's files, by their path inside it, in order; only files and folders, never a link. */
export declare function packageFiles(dir: string): PackageFiles;
/** Each part as its name, its length and its bytes, so no content can move from one part to the next. */
export declare function digestOf(parts: Array<[string, Buffer]>): string;
/** Reads and checks a package folder. Throws `FormatError` naming the broken rule. */
export declare const loadPackage: (dir: string) => LoadedPackage;
/**
 * The beginning of the id of a source a person imported from a file someone shared (bundle.ts `readShared`): kept for
 * those, so no package of the gallery has it.
 */
export declare const IMPORTED_PREFIX = "imported.";
/**
 * An MCP server the gallery names (format/README.md, "An MCP server"): not a package, as it has no operations; a person
 * adds it as one of their MCP servers.
 */
export interface LoadedMcp {
    kind: "mcp";
    source: McpSource;
    sourceBytes: Buffer;
    words: Record<string, McpWords>;
    /** Its typed reads and actions (source format 16), by file name; none before. */
    operations: LoadedMcpOperation[];
}
/** A typed operation of an MCP server, as a package's: its digest frames source.json and its file. */
export interface LoadedMcpOperation {
    id: string;
    manifest: McpOperation;
    digest: string;
    validateInput: ValidateFunction;
    validateOutput: ValidateFunction;
}
/** Whether a folder's files are an MCP server's (its source.json's `kind` is `mcp`), not a package's. */
export declare function isMcpFiles(files: PackageFiles): boolean;
/** Reads and checks an MCP server's files. Throws `FormatError` naming the broken rule. */
export declare function loadMcpFiles(files: PackageFiles): LoadedMcp;
/** Checks a package from its files. Throws `FormatError` naming the broken rule; an MCP server's files are not a package (`loadMcpFiles`). */
export declare function loadPackageFiles(files: PackageFiles): LoadedPackage;
/** The fixed bytes an operation that is not a file yet is stored as. */
export declare const operationBytes: (value: unknown) => Buffer;
/**
 * An operation of a package that is not in its folder (a builder's draft, a stored proposal), from its bytes: checked
 * by the same rules as the package's own, together with them, and digested the same way. Throws `FormatError`.
 */
export declare function loadOperation(pkg: SignedInPackage, bytes: Buffer): LoadedOperation;
export * from "./mcp-call.ts";
/**
 * The output of a typed operation of an MCP server from one answer: by its map when it has one (mapAnswer, the one
 * mapper), else taken as its `extract` says and checked against its `output`. A failure says why in words.
 */
export declare function outputOf(op: Pick<LoadedMcpOperation, "manifest" | "validateOutput">, answer: ToolAnswer, o?: {
    base?: string;
    limit?: number;
}): {
    ok: true;
    output: unknown;
    end?: boolean;
} | {
    ok: false;
    error: boolean;
    why: string;
};
/** A package's two versions (source format 19), or undefined for a source of one. */
export declare const versionsOf: (pkg: LoadedPackage | undefined) => Versions | undefined;
/** The versions an operation of a package runs in: Via browser by its steps, Via MCP by its mcp. */
export declare const operationVersions: (op: Operation | OpenOperation | ImapOperation) => Version[];
/** Whether an operation of a package runs in this version. An open read runs in both: it needs no account. */
export declare const runsIn: (op: Operation | OpenOperation | ImapOperation, version: Version) => boolean;
