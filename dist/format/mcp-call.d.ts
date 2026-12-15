import type { ValidateFunction } from "ajv/dist/2020.js";
import { type Day } from "./templates.ts";
import type { McpAccount, McpContext, McpOperation, McpReadBack, Operation, OpenFields, ToolChoice, Versions } from "./types.ts";
/** What a tool of an MCP server answered: MCP's CallToolResult, as the engine passes it on. */
export interface ToolAnswer {
    content?: unknown;
    structuredContent?: unknown;
    isError?: unknown;
}
/** Where a typed operation's output lies in a tool's answer. */
export type Extract = "text-json" | "structured" | "answer";
/** Scalar values of a chosen workspace's `take` fields (McpContext). */
export type ContextValues = Record<string, string | number | boolean>;
/** One workspace a sign-in holds, as listed for the person to choose from. */
export interface ContextChoice {
    /** Stable identifier: the canonical JSON of `values`. */
    id: string;
    name: string;
    detail?: string;
    values: ContextValues;
}
/** A lookup call before the call: a read tool whose map finds values the call's args name as `{before.<field>}`. */
export interface BeforeCall {
    tool: string;
    args?: unknown;
    extract: Extract;
    map: OpenFields;
    /** The list at this path must hold exactly one entry (or one matching `choose`), else the run fails, unclear. */
    one?: string;
    /** When the sign-in holds more than one entry at `one`, pick the one whose fields equal these values. */
    choose?: ContextValues;
}
/**
 * The one shape of a call of an MCP tool that the engine runs, for a package's operation Via MCP and for an MCP entry's
 * typed operation alike (`callOf`): its arguments as a JSON template, an optional lookup first, the answer read as
 * `extract` says, by `map` when there is one (else the answer itself is the output), page after page by `more`, with
 * `partial` naming where the answer says it left something out.
 */
export interface RunCall {
    /** The tool, or one of two by a field of the input (toolOf). */
    tool: string | ToolChoice;
    args: unknown;
    extract: Extract;
    map?: OpenFields;
    more?: {
        from: string;
        arg: string;
    };
    partial?: string;
    /** Run in turn; a later lookup's args may name what an earlier one found. */
    before?: BeforeCall[];
    /** After the lookups, before the call: each found value must equal the input's (`readBackWrong`), else nothing is sent. */
    readBack?: McpReadBack[];
}
/** The tool a call calls with this input: its one tool, or of two the one its field chooses. */
export declare const toolOf: (call: Pick<RunCall, "tool">, input: Record<string, unknown>) => string;
/** Every tool a call may call. */
export declare const toolsOf: (call: Pick<RunCall, "tool">) => string[];
/** The one call of a package's operation Via MCP. */
export declare const packageCall: (op: Operation) => RunCall | undefined;
/**
 * An MCP entry's typed operation (source formats 16 and 17) as the one call shape: every input field sent as it is,
 * `call`'s fixed fields after it, under `inputAt` the input as one object with `call`'s object there merged after, and
 * the workspace's fields of the entry's `context` found by a lookup (matching `chosen` when the sign-in holds several).
 * With `args` (source format 20, an action's from 26) the template instead; the operation's own lookups (source format
 * 26) run after the workspace's, and its `readBack` checks what they found.
 */
export declare function entryCall(op: McpOperation, context?: McpContext, chosen?: ContextValues): RunCall;
/**
 * Why a call may not be sent: the first `readBack` whose lookup's value (`found`) differs from the approved input's, or
 * is missing; undefined when every one matches. Values are compared as canonical JSON, so a text matches only exactly.
 */
export declare function readBackWrong(readBack: McpReadBack[] | undefined, found: Record<string, unknown>, input: Record<string, unknown>): {
    input: string;
    why: string;
} | undefined;
/** The lookup that names an account Via MCP (or an MCP server entry) when its sign-in gives no verified email: a read whose answer holds the name. */
export declare const accountCall: (from: Versions | {
    mcp: {
        account?: McpAccount;
    };
}) => BeforeCall | undefined;
/**
 * A call's arguments from their template, any JSON: a text that is exactly one `{input.<field>}` or `{before.<field>}`
 * is that value with its type; a text with fields inside is filled as text; `{"$split": "<template>"}` is its text
 * split at commas, each entry trimmed, empty ones left out; `{"$if": "<template>", "then": …, "else": …}` the one or
 * the other as the field is true or not (a missing `else` leaves the key out). A key or list entry whose input field
 * has no value is left out; a lookup field (`{before.<field>}`) that would be left out or is not a scalar in text
 * throws `NoValue`, so the arguments sent keep the shape the approval showed.
 */
export declare function mcpArgs(template: unknown, scope: {
    input: Record<string, unknown>;
    before?: Record<string, unknown>;
    days?: Record<string, Day>;
}): Record<string, unknown>;
/**
 * What an action's call sends, as its approval shows and signs it: its arguments from the input as they are, and where a
 * lookup finds a value when it runs, never a text: `{"$found": "<field>"}` for the whole value, `{"$join": [...]}` for a
 * text with one inside (its texts and `$found`s in order), `{"$literal": <value>}` for a value with a `$` key of its own.
 * The client words `$found` as found at run time and shows a `$literal` as its value.
 */
export declare function sendsOf(call: Pick<RunCall, "args" | "before">, input: Record<string, unknown>): Record<string, unknown>;
/** Every field a call's argument template names, as "input.x", "before.x" or "days.0.date"; texts with braces that name none are listed as "". */
export declare function argFields(template: unknown): string[];
/** Whether an argument template names any day placeholder (`{days.<n>.<form>}`). */
export declare const usesDays: (template: unknown) => boolean;
/**
 * Any tool's answer as one object a map reads, whatever the server sent: `structuredContent` as given, `json` (the
 * first text block parsed, when it is JSON), `jsons` (every text block that is JSON, parsed, in order), `text` (every
 * text block, joined by line breaks), `content` (every block as given: text, image, audio, resource, resource link) and
 * `resources` (the embedded resources and links: uri, mimeType, name, and text where it is text). An empty answer is
 * an object with empty text and lists.
 */
export declare function answerEnvelope(answer: ToolAnswer): Record<string, unknown>;
type Taken = {
    ok: true;
    output: unknown;
} | {
    ok: false;
    error: boolean;
    why: string;
};
/** The answer at `extract`; an answer marked `isError` fails with the server's words. */
export declare function answerOf(answer: ToolAnswer, extract: Extract): Taken;
/**
 * The workspaces a server's context tool lists, for the person to choose between when a sign-in holds more than one.
 * Each entry's identity is the canonical JSON of its `take` fields; entries with missing or non-scalar `take` fields or
 * duplicate identities are skipped (duplicates cannot match uniquely).
 */
export declare function contextChoices(context: McpContext, answer: ToolAnswer): {
    ok: true;
    choices: ContextChoice[];
} | {
    ok: false;
    error: boolean;
    why: string;
};
/**
 * What a lookup call found, from its answer: its map read with the input (a find may match an input field), every field
 * a value. With `one`, the list there must hold exactly one entry (or one matching `choose`), else `unclear`. A failure
 * says why; the run then fails with nothing sent.
 */
export declare function beforeOf(before: BeforeCall, answer: ToolAnswer, o: {
    base: string;
    input: Record<string, unknown>;
}): {
    ok: true;
    values: Record<string, unknown>;
} | {
    ok: false;
    error: boolean;
    why: string;
    unclear?: true;
};
/** One page of a call's answer read: its output, the next page's token (`next`) and whether the answer left something out. */
export type Page = {
    ok: true;
    output: Record<string, unknown>;
    next?: unknown;
    cut: boolean;
    partial: boolean;
} | {
    ok: false;
    error: boolean;
    why: string;
};
/**
 * The one mapper of every MCP tool's answer to a typed operation's output: taken as `extract` says, read by `map` (a
 * list cut to `limit`), else the answer itself. Not yet checked against the output: pages are joined first
 * (`joinPages`), then `finish` checks.
 */
export declare function mapPage(call: Pick<RunCall, "extract" | "map" | "more" | "partial">, answer: ToolAnswer, o: {
    base: string;
    limit: number;
    input?: Record<string, unknown>;
}): Page;
/** The lists (each) of a map joined page after page, cut to `limit`; every other field as the first page gave it. */
export declare function joinPages(map: OpenFields | undefined, pages: Array<Record<string, unknown>>, limit: number): Record<string, unknown>;
/** A joined output checked against the operation's output schema. */
export declare function finish(validateOutput: ValidateFunction, output: Record<string, unknown>): {
    ok: true;
    output: Record<string, unknown>;
} | {
    ok: false;
    error: false;
    why: string;
};
/**
 * One answer read and checked at once, as for a call of one page: `end` is false when the answer names a next page or
 * a list was cut. The engine's runner pages with mapPage and joinPages instead.
 */
export declare function mapAnswer(validateOutput: ValidateFunction, call: Pick<RunCall, "extract" | "map" | "more" | "partial">, answer: ToolAnswer, o: {
    base: string;
    limit: number;
    input?: Record<string, unknown>;
}): {
    ok: true;
    output: Record<string, unknown>;
    end: boolean;
    partial: boolean;
} | {
    ok: false;
    error: boolean;
    why: string;
};
/**
 * The answer an approved action gives an elicitation (MCP form mode) by itself: a
 * form of no fields is accepted, one of exactly one boolean field is answered true, a confirm of exactly what the person
 * approved. Undefined for any other form: the person answers it (or declines or cancels).
 */
export declare function elicitationFill(requestedSchema: unknown): Record<string, unknown> | undefined;
export {};
