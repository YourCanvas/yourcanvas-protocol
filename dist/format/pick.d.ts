import type { OpenFields } from "./types.ts";
/** The most rows a list gives. */
export declare const LIST_CEILING = 500;
/** A field that found no value and has no default. */
export declare class NoValue extends Error {
}
/** The value at a dotted path from a row: names and list positions. */
export declare function valueAt(row: unknown, path: string | undefined): unknown;
/**
 * The fields read from a row of a body, as an open read's extract and an operation Via MCP's map say: per field the
 * first of its options that finds a value, else its default. A field without either throws `NoValue`. `input` is the
 * operation's, for a find Via MCP that matches one of its fields.
 */
export declare function pick(fields: OpenFields, row: unknown, base: string, limit: number, where?: string, input?: Record<string, unknown>): Record<string, unknown>;
