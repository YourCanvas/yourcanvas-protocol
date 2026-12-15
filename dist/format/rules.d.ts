import { compileSchema } from "./schema.ts";
import { type ImapOperation, type ImapSource, type JsonSchema, type McpContext, type McpOperation, type McpSource, type McpWords, type OpenOperation, type OpenSource, type Operation, type Source, type Words } from "./types.ts";
export { compileSchema };
/** A broken package: the rule it breaks (a name from format/README.md, or "schema" or "json"), and where. */
export declare class FormatError extends Error {
    readonly rule: string;
    readonly where: string;
    constructor(rule: string, where: string, detail: string);
}
/** The settings of type url: the ones that may stand for a whole origin. */
export declare const urlSettings: (source: {
    settings?: JsonSchema;
}) => string[];
/** The settings of type address (open sources only): a whole https address, such as a feed's, approved by the person. */
export declare const addressSettings: (source: {
    settings?: JsonSchema;
}) => string[];
/**
 * The secret settings (`"writeOnly": true`): a value the person gives that is itself the key, such
 * as a calendar's private address. The engine never gives it back: not in a listing, a log line, a reason or a file.
 */
export declare const secretSettings: (source: {
    settings?: JsonSchema;
}) => string[];
/**
 * The rows a list reads when its `limit` placeholder has no value: the `default` of the input field it names, as a
 * read that reads only a site's first page unless asked for more says it. Undefined without one.
 */
export declare function limitDefault(op: {
    limit?: number | string;
    input: JsonSchema;
}): number | undefined;
/** The most rows a read that pages gives one widget opened: as many as a limit's default may be (rule limit-default). */
export declare const MOST_PAGED = 500;
/**
 * How a list read pages, when it does: it reads the site's next page by its `more`, and its `limit` is a placeholder
 * naming an input field with a `maximum`. Then that field's name, the most rows to ask for (its maximum, at most
 * MOST_PAGED), the rows of one page (the field's default, else 25, never above the most), and the field of a row
 * that tells it from the others (its `more`'s key, when it names one). Undefined for any other read: one with a fixed
 * limit, without `more`, or whose limit field has no maximum.
 */
export declare function pagesOf(op: {
    more?: unknown;
    mcp?: {
        more?: unknown;
    };
    limit?: number | string;
    input: JsonSchema;
}): {
    input: string;
    most: number;
    step: number;
    key?: string;
} | undefined;
/** Every rule's name, as format/README.md lists them. */
export declare const RULES: readonly ["first-step-goto", "one-acting-click", "after-click-only-wait-extract", "read-fill-plain", "receipt-after-click", "confirm-names-list-read", "readback-names-input", "more-key-in-row", "limit-default", "every-template-resolves", "setting-whole-origin", "login-url-on-origins", "narrow-pattern", "account-open-needs-signed-in", "signed-in-signal", "account-check-on-origins", "storage-needs-signed-in", "account-name-not-secret", "returns-names-a-result", "list-fields-on-a-list", "id-is-file-name", "setting-whole-address", "fetch-on-origins", "fetch-time-zone", "words-tag", "words-match-english", "picture-in-a-read", "secret-is-address", "test-only-on-a-read", "test-from-same-source", "test-from-one-deep", "test-input-fits", "test-covers-required", "test-from-bounded", "mcp-address", "mcp-only-files", "mcp-context", "mcp-operation", "versions-both", "mcp-version", "imap-source", "imap-operation", "implements-contract"];
export declare function checkSource(source: Source): void;
/** A source's `accountOpen` as its click paths: one path (format 12) or several (format 18). */
export declare const clickPaths: (open: string[] | string[][]) => string[][];
/** The row fields of a list read: its returned extract has one field, and that field is a list. Else undefined. */
export declare function rowFields(op: Operation): Set<string> | undefined;
export declare function checkOperation(source: Source, op: Operation, where: string): void;
/** The rules between operations of one package. */
export declare function checkPackage(ops: Operation[]): void;
/** An open source: its origins are exact https origins (the schema) or a whole-origin or whole-address setting. */
export declare function checkOpenSource(source: OpenSource): void;
/**
 * An MCP server's source.json: its address is https, on its site's own domain (the site's host or under it), with no
 * user, password, query or fragment, so no entry can hold a key or point away from the service it names.
 */
export declare function checkMcpSource(source: McpSource, files: Iterable<string>): void;
/** An MCP server's words say only what source.json and its operations say, under their keys. */
export declare function checkMcpWords(source: McpSource, words: McpWords, where: string, operations?: string[]): void;
/**
 * A typed operation of an MCP server: named after its file; its input an object that takes no other field; `call` never
 * one of the input's fields, as it is merged after them.
 */
export declare function checkMcpOperation(op: McpOperation, where: string, tools: Record<string, "read" | "write"> | undefined, context?: McpContext): void;
export declare function checkOpenOperation(source: OpenSource, op: OpenOperation, where: string): void;
/** A words file's name: `words.<tag>.json`, a tag of another language than English. */
export declare function checkWordsTag(tag: string, where: string): void;
/**
 * A words file says only what the English says, under its keys: the name, the about and via the source has, a setting's
 * title or description the English setting has, an operation's title and its sends where it has one, both together.
 */
export declare function checkWords(source: Source | OpenSource | ImapSource, operations: Array<Operation | OpenOperation | ImapOperation>, words: Words, where: string): void;
/**
 * The rules of the test blocks of one package's operations: only a read has one; a value from elsewhere comes from
 * another read of this source that itself takes none, at a field whose schema keeps it small; the values as they are fit
 * the input; every required field has a value.
 */
export declare function checkTests(ops: Array<Operation | OpenOperation | ImapOperation>): void;
/** A host's registrable domain: its public suffix and one label more. */
export declare function registrableDomain(host: string): string;
/**
 * A source of two versions (source format 19): its MCP server's address on the site's own domain, the help page https,
 * never in a file a person imports, and each version with an operation of its own. An operation's `mcp` only in such
 * a source.
 */
export declare function checkVersions(source: Source, ops: Operation[], imported: boolean): void;
/** Checks a `kind: "imap"` source's presets (unique preset ids, https help pages) and settings. */
export declare function checkImapSource(source: ImapSource): void;
/** Checks one operation of a `kind: "imap"` source: file name, effect matches command, closed input object. */
export declare function checkImapOperation(op: ImapOperation, where: string): void;
/** Checks that a source satisfies every interface named in `source.implements`. */
export declare function checkImplements(implementsList: readonly string[] | undefined, ops: ReadonlyArray<{
    id: string;
    effect: "read" | "action";
    input: JsonSchema;
    output: JsonSchema;
}>): void;
