import type { Field, Fields, JsonName } from "./types.ts";
/** Markup as plain text on one line: no element, script or style survives; only what a person would read is left. */
export declare function plainText(html: string): string;
/**
 * Markup as plain text that keeps its paragraphs (a field of type markup): as plainText, but a line break stays one and
 * a paragraph's edge is an empty line. What was written as a character reference (`&lt;b&gt;`) is text, and stays text.
 */
export declare function paragraphText(html: string): string;
/** An http or https address's host name, without a leading www. (a field of type host). */
export declare function hostOf(text: string, base: string): string | undefined;
/**
 * The first number in a text: "12 comments" 12, "1,234" 1234, "1.2k" 1200, "4,5M" 4500000, "-3 points" -3. One
 * separator followed by exactly three digits and no k, M or B separates thousands; with both kinds, the last one is
 * the decimal one.
 */
export declare function toNumber(text: string): number | undefined;
/** When and where a read happens: its time, and the profile's language and time zone. */
export interface Clock {
    now: number;
    locale: string;
    timeZone: string;
}
/**
 * A date read against the time of the read, in the profile's language and time zone: an ISO time, a Unix time, a
 * relative one ("5m", "2 uur geleden"), today or yesterday with a time, a time alone, or a written or numeric date
 * ("vr 20 nov", "3 Mar 2025", "20-11-2026"). A date without a year is the most recent one not in the future; a date
 * without a time stays a date (`YYYY-MM-DD`); a moment is ISO 8601 in UTC. A year and month alone is not a date.
 */
export declare function toDate(text: string, clock: Clock): string | undefined;
/** Why a read has no value for a field: the field's path and selector, never the page's text. */
export declare class MissingValue extends Error {
    readonly reason: "missing-value" | "closed-shadow-root";
    constructor(message: string, reason: MissingValue["reason"]);
}
/** Where and when the read was: the page's address (for urls), the clock (for dates), and whether the page holds a closed shadow root. */
export interface ReadAt {
    url: string;
    clock: Clock;
    closedShadowRoot?: boolean;
}
/** One field's value: its first alternative with a value, else its default. Throws `MissingValue` naming the path. */
export declare function valueOfField(field: Field | Field[], raws: unknown[], at: ReadAt, path: string): unknown;
/** The result from the reader's raw values: each field's first alternative that gives a value. */
export declare function shape(fields: Fields, values: Record<string, unknown[]>, at: ReadAt, path?: string): Record<string, unknown>;
/**
 * The account's name in a JSON body (source format 18): the first `path` that holds a non-empty text or a number,
 * trimmed; undefined when none does.
 */
export declare function jsonName(name: JsonName | JsonName[], body: unknown): string | undefined;
