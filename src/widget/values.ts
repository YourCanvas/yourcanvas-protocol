import { makePattern } from "./pattern.ts";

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
export const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** The tests of a leaf, exactly one of which it has, and the combinators. */
export const TESTS = ["equals", "in", "above", "below", "contains", "matches", "after", "before", "day", "weekday"] as const;
export const COMBINATORS = ["all", "any", "not"] as const;
/** How deep `all`, `any` and `not` nest, and how many tests one rule has. */
export const MAX_DEPTH = 3;
export const MAX_LEAVES = 12;

/**
 * RFC 8785-like JSON with keys in code-unit order, so equal values give equal text: unlike RFC 8785 (`/canonical`) it
 * leaves out a key whose value is undefined, writes undefined as null, and checks no number or string.
 */
export const looseCanonical = (value: unknown): string =>
  Array.isArray(value) ? `[${value.map(looseCanonical).join(",")}]`
  : value !== null && typeof value === "object"
    ? `{${Object.keys(value).sort().filter((k) => (value as any)[k] !== undefined).map((k) => `${JSON.stringify(k)}:${looseCanonical((value as any)[k])}`).join(",")}}`
  : JSON.stringify(value ?? null);

/** The value at a dotted path such as `data.items` or `from.address`; undefined when it is not there. */
export const at = (value: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((v, key) => (v !== null && typeof v === "object" && Object.hasOwn(v, key) ? (v as any)[key] : undefined), value);

const asNumber = (v: unknown) => (typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);

/** Below this size a number is a time in seconds, as Unix and Stripe write it: 10^11 ms is March 1973, 10^11 s the year 5138. */
const SECONDS_BELOW = 1e11;
/** A value as a time in milliseconds: a text Date.parse reads, or a number of milliseconds, or of seconds below 10^11; NaN otherwise. */
export const asTime = (v: unknown) =>
  typeof v === "number" ? (Number.isFinite(v) && Math.abs(v) < SECONDS_BELOW ? v * 1000 : v) : typeof v === "string" && v.trim() !== "" ? Date.parse(v) : NaN;
const DAY = 86_400_000;

const dates = new Map<string, Intl.DateTimeFormat>();
/** A time's date in a time zone, `YYYY-MM-DD`, and its weekday (`mon` to `sun`); undefined for no time. */
export function dateIn(time: number, timeZone: string): { date: string; weekday: Weekday } | undefined {
  if (!Number.isFinite(time)) return undefined;
  let format = dates.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" });
    dates.set(timeZone, format);
  }
  const parts = Object.fromEntries(format.formatToParts(time).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, weekday: parts.weekday!.toLowerCase().slice(0, 3) as Weekday };
}

/** A value's day in a time zone: a date without a time (`YYYY-MM-DD`) is that day in every zone, a time its day there. */
export function dayIn(value: unknown, timeZone: string): { date: string; weekday: Weekday } | undefined {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return dateIn(asTime(value.trim()), "UTC");
  return dateIn(asTime(value), timeZone);
}

const nextDate = (date: string) => new Date(Date.parse(`${date}T12:00:00Z`) + DAY).toISOString().slice(0, 10);

/** When a condition is judged: the run's now, in the task's time zone (UTC for a task without one). */
export interface When {
  now: number;
  timeZone: string;
}

/**
 * Whether the item (the value itself, for a leaf without `field`) meets the condition, or every one of a list; `when`
 * for a test of a time. The one function the engines and the client use.
 */
export function meets(item: unknown, where: Condition | Condition[], when: Partial<When> = {}): boolean {
  const w = { now: when.now ?? Date.now(), timeZone: when.timeZone ?? "UTC" };
  if (Array.isArray(where)) return where.every((c) => meets(item, c, w));
  if (where.all) return where.all.every((c) => meets(item, c, w));
  if (where.any) return where.any.some((c) => meets(item, c, w));
  if (where.not) return !meets(item, where.not, w);
  const value = where.field === undefined ? item : at(item, where.field);
  const some = (has: (v: unknown) => boolean) => (Array.isArray(value) ? value.some(has) : has(value));
  if ("equals" in where) return looseCanonical(value) === looseCanonical(where.equals);
  if (where.in !== undefined) return where.in.some((v) => looseCanonical(value) === looseCanonical(v));
  if (where.contains !== undefined) {
    if (Array.isArray(where.contains)) return where.contains.some((text) => meets(item, { ...where, contains: text }, w));
    const wanted = where.contains.toLowerCase();
    return some((v) => typeof v === "string" && v.toLowerCase().includes(wanted));
  }
  if (where.matches !== undefined) {
    const pattern = makePattern(where.matches, where.flags ?? "");
    return typeof pattern === "object" && some((v) => (typeof v === "string" || typeof v === "number") && pattern.test(String(v)));
  }
  if (where.above !== undefined) return asNumber(value) > where.above;
  if (where.below !== undefined) return asNumber(value) < where.below;
  if (where.after !== undefined) return asTime(value) > w.now + (where.days ?? 0) * DAY;
  if (where.before !== undefined) return asTime(value) < w.now + (where.days ?? 0) * DAY;
  if (where.day !== undefined || where.weekday !== undefined) {
    const got = dayIn(value, w.timeZone);
    if (!got) return false;
    if (where.weekday !== undefined) return where.weekday.includes(got.weekday);
    const today = dateIn(w.now, w.timeZone)!.date;
    return got.date === (where.day === "today" ? today : nextDate(today));
  }
  return false;
}

const DOTTED = /^[^.\s\[\]]+(\.[^.\s\[\]]+)*$/;
const isPath = (v: unknown) => typeof v === "string" && DOTTED.test(v) && !v.split(".").some((part) => /^\d+$/.test(part));
const isScalar = (v: unknown) => (typeof v === "string" ? v.length <= 200 : typeof v === "boolean" || v === null || (typeof v === "number" && Number.isFinite(v)));
const EXPRESSION = /^\s*(<=?|>=?|!=|==?)|\s(<=?|>=?|!=|==|&&|\|\|)\s/;
const isObject = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const quoted = (words: readonly string[]) => words.map((w) => `"${w}"`).join(", ");

/** The words that say what a condition is, for a refusal: with its field, or on the value itself. */
export const conditionWords = (field: boolean) =>
  `{ ${field ? '"field": "<dotted path>", and ' : ""}one test: "equals": <value>, "in": [<values>], "above" or "below": <number>, "contains": "<text>" or [<texts>, any of them], "matches": "<pattern>" (with "flags"?: "i"), "after" or "before": "now" (with "days"?: <number>), "day": "today" or "tomorrow", "weekday": ["mon" ... "sun"] }, or one of { "all": [...] }, { "any": [...] }, { "not": {...} }`;

/**
 * What is wrong with a condition (or a list of them), in words that start with where it is (`where[0].any[1]`);
 * undefined when nothing is. `field`: whether its tests have one, must have one, or may.
 */
export function conditionWrong(given: unknown, at: string, field: "required" | "none" | "optional" = "required"): string | undefined {
  let leaves = 0;
  const shape = conditionWords(field !== "none");
  const deep = (here: string) => `${here} nests deeper than ${MAX_DEPTH}: keep "all", "any" and "not" within ${MAX_DEPTH} levels.`;
  const walk = (c: unknown, here: string, depth: number): string | undefined => {
    if (Array.isArray(c)) {
      if (c.length === 0) return `${here} is an empty list: give it at least one condition.`;
      for (const [i, one] of c.entries()) {
        const wrong = walk(one, `${here}[${i}]`, depth);
        if (wrong) return wrong;
      }
      return undefined;
    }
    if (!isObject(c)) return `${here} is a condition: ${shape}.`;
    const combinators = COMBINATORS.filter((k) => Object.hasOwn(c, k));
    if (combinators.length) {
      const [k] = combinators as [(typeof COMBINATORS)[number]];
      if (Object.keys(c).length !== 1) return `${here} has ${quoted(Object.keys(c))}: "${k}" stands alone, with its conditions inside it.`;
      if (depth >= MAX_DEPTH) return deep(`${here}.${k}`);
      if (k === "not") return Array.isArray(c.not) ? `${here}.not is one condition, not a list: { "not": { "any": [...] } } is none of them.` : walk(c.not, `${here}.not`, depth + 1);
      if (!Array.isArray(c[k])) return `${here}.${k} is a list of conditions.`;
      return walk(c[k], `${here}.${k}`, depth + 1);
    }
    if (++leaves > MAX_LEAVES) return `${at} has more than ${MAX_LEAVES} tests: keep one rule to ${MAX_LEAVES}.`;
    const unknown = Object.keys(c).find((k) => !["field", "days", "flags", ...TESTS].includes(k));
    if (unknown !== undefined) return `${here} has "${unknown}", which a condition has not: a condition is ${shape}; no expression.`;
    if (Object.hasOwn(c, "field")) {
      if (field === "none") return `${here} has "field": here the condition is on the value itself, ${shape}.`;
      if (typeof c.field === "string" && EXPRESSION.test(c.field)) return `${here} has the expression ${JSON.stringify(c.field)} as its field: write the test as a key, such as { "field": "price", "above": 5 }.`;
      if (!isPath(c.field)) return `${here} has a field that is no dotted path, such as title or author.name.`;
    } else if (field === "required") return `${here} needs "field": ${shape}.`;
    const tests = TESTS.filter((t) => Object.hasOwn(c, t));
    if (tests.length !== 1) return `${here} has exactly one test of ${quoted(TESTS)}${tests.length ? `, and it has ${tests.length}: ${quoted(tests)}` : ""}; combine tests with "all", "any" or "not".`;
    const test = tests[0]!;
    const value = c[test];
    const expression = (v: unknown) => typeof v === "string" && EXPRESSION.test(v);
    if (test === "equals" && !isScalar(value)) return `${here} "equals" a text of at most 200 characters, a number, true, false or null.`;
    if (test === "in" && (!Array.isArray(value) || value.length === 0 || value.length > 20 || !value.every(isScalar))) return `${here} "in" a list of 1 to 20 values: texts, numbers, true, false or null.`;
    if ((test === "above" || test === "below") && (typeof value !== "number" || !Number.isFinite(value))) return `${here} "${test}" a number.`;
    const text = (v: unknown) => typeof v === "string" && v !== "" && v.length <= 200;
    if (test === "contains" && !(text(value) || (Array.isArray(value) && value.length >= 1 && value.length <= 20 && value.every(text)))) return `${here} "contains" a text of 1 to 200 characters, or a list of 1 to 20 of them (any of them).`;
    if (test === "matches") {
      if (typeof value !== "string") return `${here} "matches" a pattern, as a text.`;
      const pattern = makePattern(value, typeof c.flags === "string" ? c.flags : "");
      if (typeof pattern === "string") return `${here} "matches" a pattern that has ${pattern}.`;
    } else if (Object.hasOwn(c, "flags")) return `${here} has "flags", which only "matches" takes.`;
    if ((test === "after" || test === "before") && value !== "now") return `${here} "${test}" is "now" (with "days" to move it), not a date: the condition is judged when the task runs.`;
    if (test === "day" && value !== "today" && value !== "tomorrow") return `${here} "day" is "today" or "tomorrow".`;
    if (test === "weekday" && (!Array.isArray(value) || value.length === 0 || new Set(value).size !== value.length || !value.every((d) => (WEEKDAYS as readonly unknown[]).includes(d)))) {
      return `${here} "weekday" is a list of days, each once: ${quoted(WEEKDAYS)}.`;
    }
    if (test !== "matches" && [value, ...(Array.isArray(value) ? value : [])].some(expression)) {
      return `${here} has the expression ${JSON.stringify(Array.isArray(value) ? value.find(expression) : value)}: write the test as a key, such as { "field": "price", "above": 5 }.`;
    }
    if (Object.hasOwn(c, "days")) {
      if (test !== "after" && test !== "before") return `${here} has "days", which only "after" or "before" takes.`;
      if (typeof c.days !== "number" || !Number.isFinite(c.days) || Math.abs(c.days) > 366) return `${here} "days" a number from -366 to 366.`;
    }
    return undefined;
  };
  return walk(given, at, 0);
}
