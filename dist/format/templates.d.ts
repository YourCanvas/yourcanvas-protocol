import type { Decimals, Source } from "./types.ts";
export type Scope = Record<string, unknown>;
/** The path of every placeholder in a template, such as "input.limit". */
export declare const placeholders: (template: string) => string[];
/**
 * A whole origin: http or https, a host and maybe a port, nothing after it. A host that ends in a dot is refused: it
 * names the same site another way, and its last label would be empty; so is one with a `*`, which a list would take
 * for a pattern.
 */
export declare function isOrigin(value: unknown): value is string;
/** A whole https address (an open source's feed): no user or password, no `#` part. */
export declare function isAddress(value: unknown): value is string;
/**
 * A number cut (not rounded) to at most `decimals` decimals, as text without trailing zeros: 52.36789 to 4 is
 * "52.3678". Cut from the number as JavaScript writes it (the shortest text that is this number), so 5.1 stays 5.1.
 */
export declare function cutDecimals(value: number, decimals: number): string;
/** How far ahead a fetch address may name a day: `{days.0.date}` is today, `{days.7.date}` a week on. */
export declare const DAYS_AHEAD = 7;
/** How far ahead an MCP read's arguments may name a day (source format 20): today through 30 days on. */
export declare const MCP_DAYS_AHEAD = 30;
/** The forms a day takes in an address or an MCP read's arguments. */
export declare const DAY_FORMS: readonly ["date", "year", "month", "day", "start", "end"];
export type Day = Record<(typeof DAY_FORMS)[number], string>;
/** Whether a placeholder path names a valid day (`days.<0 to max>.<form>`). */
export declare function isDayField(field: string, ahead?: number): boolean;
/**
 * Today and the days after it, at `now` in `timeZone`, for `{days.<n>.<form>}`: `date` is
 * YYYY-MM-DD, `year`, `month` and `day` its parts (two digits each), `start` the day's first moment and `end` its last
 * millisecond, in ISO 8601 in UTC.
 */
export declare function days(now: number, timeZone: string, ahead?: number): Record<string, Day>;
/**
 * Whether `zone` is an IANA time zone name the engines count days in (Europe/Oslo, UTC), not an offset such as +01:00:
 * checked by `days` itself, as Intl takes aliases (PST) that Temporal refuses. The one check for a person's or a task's zone.
 */
export declare function isTimeZone(zone: string): boolean;
/** The value at a path, through own properties only: `{input.constructor}` must not reach into a prototype. */
export declare function lookup(path: string, scope: Scope): unknown;
/**
 * A template that is exactly one placeholder is that value as it is, of any type. Otherwise each placeholder becomes
 * its value as text; a placeholder without a value is an error that names the placeholder, never a value.
 */
export declare function fill(template: string, scope: Scope): unknown;
/**
 * One address template filled in. A setting at its start is a whole origin, checked as one and put in as it is;
 * every other placeholder is URL-encoded as a part of the address.
 */
export declare function fillAddress(template: string, scope: Scope): string;
/**
 * The address a `goto` step stands for: of a list, the first template whose placeholders all have a value; a relative
 * address resolves against the first operation origin; `query` entries are added. Every value is encoded, so a `#`
 * part can only come from the template itself.
 */
export declare function address(step: {
    goto: string | string[];
    query?: Record<string, string | {
        when: string;
        value: string;
    } | Decimals>;
}, scope: Scope, operationOrigins: string[]): string;
/** The CSSOM's `CSS.escape`, which Node lacks: a value that stands as itself in a selector, quoted or not. */
export declare function cssEscape(value: string): string;
/** A selector with each `{input.x}` filled in, escaped as a CSS value; a placeholder without a value is an error. */
export declare function fillSelector(selector: string, scope: Scope): string;
/** A source with an account's settings filled into its addresses: what its profile and its runs work with. */
export declare function withSettings(source: Source, settings: Scope): Source;
