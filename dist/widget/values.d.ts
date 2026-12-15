/**
 * A condition: a leaf, `field` (a dotted path in the item; left out where the value is the subject itself) and exactly
 * one test; or exactly one of `all`, `any` and `not`. A list of conditions means all of them. `contains` ignores case,
 * `matches` takes `flags` "i", `after` and `before` take "now" moved by `days`. A time is judged when the task runs, a
 * day in the task's time zone.
 */
export interface Condition {
    field?: string;
    equals?: unknown;
    in?: unknown[];
    above?: number;
    below?: number;
    contains?: string | string[];
    matches?: string;
    flags?: "i";
    after?: "now";
    before?: "now";
    days?: number;
    day?: "today" | "tomorrow";
    weekday?: Weekday[];
    all?: Condition[];
    any?: Condition[];
    not?: Condition;
}
export declare const WEEKDAYS: readonly ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
export type Weekday = (typeof WEEKDAYS)[number];
/** The tests of a leaf, exactly one of which it has, and the combinators. */
export declare const TESTS: readonly ["equals", "in", "above", "below", "contains", "matches", "after", "before", "day", "weekday"];
export declare const COMBINATORS: readonly ["all", "any", "not"];
/** How deep `all`, `any` and `not` nest, and how many tests one rule has. */
export declare const MAX_DEPTH = 3;
export declare const MAX_LEAVES = 12;
/**
 * RFC 8785-like JSON with keys in code-unit order, so equal values give equal text: unlike RFC 8785 (`/canonical`) it
 * leaves out a key whose value is undefined, writes undefined as null, and checks no number or string.
 */
export declare const looseCanonical: (value: unknown) => string;
/** The value at a dotted path such as `data.items` or `from.address`; undefined when it is not there. */
export declare const at: (value: unknown, path: string) => unknown;
/** A value as a time in milliseconds: a text Date.parse reads, or a number of milliseconds, or of seconds below 10^11; NaN otherwise. */
export declare const asTime: (v: unknown) => number;
/** A time's date in a time zone, `YYYY-MM-DD`, and its weekday (`mon` to `sun`); undefined for no time. */
export declare function dateIn(time: number, timeZone: string): {
    date: string;
    weekday: Weekday;
} | undefined;
/** A value's day in a time zone: a date without a time (`YYYY-MM-DD`) is that day in every zone, a time its day there. */
export declare function dayIn(value: unknown, timeZone: string): {
    date: string;
    weekday: Weekday;
} | undefined;
/** When a condition is judged: the run's now, in the task's time zone (UTC for a task without one). */
export interface When {
    now: number;
    timeZone: string;
}
/**
 * Whether the item (the value itself, for a leaf without `field`) meets the condition, or every one of a list; `when`
 * for a test of a time. The one function the engines and the client use.
 */
export declare function meets(item: unknown, where: Condition | Condition[], when?: Partial<When>): boolean;
/** The words that say what a condition is, for a refusal: with its field, or on the value itself. */
export declare const conditionWords: (field: boolean) => string;
/**
 * What is wrong with a condition (or a list of them), in words that start with where it is (`where[0].any[1]`);
 * undefined when nothing is. `field`: whether its tests have one, must have one, or may.
 */
export declare function conditionWrong(given: unknown, at: string, field?: "required" | "none" | "optional"): string | undefined;
