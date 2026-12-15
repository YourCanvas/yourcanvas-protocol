import type { Decimals, Source } from "./types.ts";

const PATH = String.raw`[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z0-9_-]+)*`;
const PLACEHOLDER = new RegExp(`\\{(${PATH})\\}`, "g");
const SINGLE = new RegExp(`^\\{(${PATH})\\}$`);

export type Scope = Record<string, unknown>;

/** The path of every placeholder in a template, such as "input.limit". */
export const placeholders = (template: string): string[] => [...template.matchAll(PLACEHOLDER)].map((m) => m[1]!);

/**
 * A whole origin: http or https, a host and maybe a port, nothing after it. A host that ends in a dot is refused: it
 * names the same site another way, and its last label would be empty; so is one with a `*`, which a list would take
 * for a pattern.
 */
export function isOrigin(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && url.origin === value && !url.hostname.endsWith(".") && !url.hostname.includes("*");
  } catch {
    return false;
  }
}

/** A whole https address (an open source's feed): no user or password, no `#` part. */
export function isAddress(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000) return false;
  const url = URL.parse(value);
  return url !== null && url.protocol === "https:" && !url.username && !url.password && !url.hash && !value.includes("#") && !url.hostname.includes("*");
}

/**
 * A number cut (not rounded) to at most `decimals` decimals, as text without trailing zeros: 52.36789 to 4 is
 * "52.3678". Cut from the number as JavaScript writes it (the shortest text that is this number), so 5.1 stays 5.1.
 */
export function cutDecimals(value: number, decimals: number): string {
  const written = String(value);
  const [whole, part = ""] = (/e/i.test(written) ? value.toFixed(20) : written).split(".");
  const kept = part.slice(0, decimals).replace(/0+$/, "");
  const text = kept ? `${whole}.${kept}` : whole!;
  return text === "-0" ? "0" : text;
}

/** How far ahead a fetch address may name a day: `{days.0.date}` is today, `{days.7.date}` a week on. */
export const DAYS_AHEAD = 7;
/** How far ahead an MCP read's arguments may name a day (source format 20): today through 30 days on. */
export const MCP_DAYS_AHEAD = 30;
/** The forms a day takes in an address or an MCP read's arguments. */
export const DAY_FORMS = ["date", "year", "month", "day", "start", "end"] as const;
export type Day = Record<(typeof DAY_FORMS)[number], string>;

/** Whether a placeholder path names a valid day (`days.<0 to max>.<form>`). */
export function isDayField(field: string, ahead = MCP_DAYS_AHEAD): boolean {
  const [head, n = "", form = "", ...more] = field.split(".");
  return head === "days" && /^(0|[1-9]\d*)$/.test(n) && Number(n) <= ahead && (DAY_FORMS as readonly string[]).includes(form) && !more.length;
}

/**
 * Today and the days after it, at `now` in `timeZone`, for `{days.<n>.<form>}`: `date` is
 * YYYY-MM-DD, `year`, `month` and `day` its parts (two digits each), `start` the day's first moment and `end` its last
 * millisecond, in ISO 8601 in UTC.
 */
export function days(now: number, timeZone: string, ahead = DAYS_AHEAD): Record<string, Day> {
  const today = Temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO(timeZone).toPlainDate();
  const two = (n: number) => String(n).padStart(2, "0");
  return Object.fromEntries(Array.from({ length: ahead + 1 }, (_, n) => {
    const day = today.add({ days: n });
    const start = day.toZonedDateTime(timeZone).epochMilliseconds;
    const end = day.add({ days: 1 }).toZonedDateTime(timeZone).epochMilliseconds - 1;
    return [String(n), {
      date: day.toString(), year: String(day.year), month: two(day.month), day: two(day.day),
      start: new Date(start).toISOString(), end: new Date(end).toISOString(),
    }];
  }));
}

/**
 * Whether `zone` is an IANA time zone name the engines count days in (Europe/Oslo, UTC), not an offset such as +01:00:
 * checked by `days` itself, as Intl takes aliases (PST) that Temporal refuses. The one check for a person's or a task's zone.
 */
export function isTimeZone(zone: string): boolean {
  if (!/^[A-Za-z][A-Za-z0-9_+-]*(\/[A-Za-z0-9_+-]+)*$/.test(zone)) return false;
  try {
    days(0, zone);
    return true;
  } catch {
    return false;
  }
}

/** The value at a path, through own properties only: `{input.constructor}` must not reach into a prototype. */
export function lookup(path: string, scope: Scope): unknown {
  let value: unknown = scope;
  for (const key of path.split(".")) {
    if (!value || typeof value !== "object" || !Object.hasOwn(value, key)) return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}

const missing = (value: unknown) => value === undefined || value === null || value === "";

/**
 * A template that is exactly one placeholder is that value as it is, of any type. Otherwise each placeholder becomes
 * its value as text; a placeholder without a value is an error that names the placeholder, never a value.
 */
export function fill(template: string, scope: Scope): unknown {
  const whole = SINGLE.exec(template)?.[1];
  if (whole !== undefined) return lookup(whole, scope);
  return template.replace(PLACEHOLDER, (_, path: string) => {
    const value = lookup(path, scope);
    if (missing(value) || typeof value === "object") throw new Error(`{${path}} has no value to fill in`);
    return String(value);
  });
}

/**
 * One address template filled in. A setting at its start is a whole origin, checked as one and put in as it is;
 * every other placeholder is URL-encoded as a part of the address.
 */
export function fillAddress(template: string, scope: Scope): string {
  let rest = template;
  let origin = "";
  const first = /^\{(settings\.[A-Za-z_][A-Za-z0-9_]*)\}(?=$|[/?#])/.exec(template);
  if (first) {
    const value = lookup(first[1]!, scope);
    if (template === first[0] && !isOrigin(value) && isAddress(value)) return value;
    if (!isOrigin(value)) throw new Error(`{${first[1]}} is not a whole origin such as https://mail.example.test`);
    origin = value;
    rest = template.slice(first[0].length);
  }
  return origin + rest.replace(PLACEHOLDER, (_, path: string) => {
    const value = lookup(path, scope);
    if (missing(value) || typeof value === "object") throw new Error(`{${path}} has no value to fill in`);
    return encodeURIComponent(String(value));
  });
}

/**
 * The address a `goto` step stands for: of a list, the first template whose placeholders all have a value; a relative
 * address resolves against the first operation origin; `query` entries are added. Every value is encoded, so a `#`
 * part can only come from the template itself.
 */
export function address(
  step: { goto: string | string[]; query?: Record<string, string | { when: string; value: string } | Decimals> },
  scope: Scope,
  operationOrigins: string[],
): string {
  const template = [step.goto].flat().find((t) => placeholders(t).every((p) => !missing(lookup(p, scope))));
  if (template === undefined) throw new Error("no address of this step has a value for every part");
  const url = new URL(fillAddress(template, scope), `${operationOrigins[0]}/`);
  for (const [name, entry] of Object.entries(step.query ?? {})) {
    if (typeof entry !== "string" && "decimals" in entry) {
      const value = fill(entry.value, scope);
      if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${entry.value} is not a number`);
      url.searchParams.append(name, cutDecimals(value, entry.decimals));
    } else if (typeof entry !== "string") {
      if (lookup(entry.when, scope)) url.searchParams.append(name, entry.value);
    } else if (placeholders(entry).every((p) => !missing(lookup(p, scope)))) {
      url.searchParams.append(name, String(fill(entry, scope)));
    }
  }
  return url.href;
}

/** The CSSOM's `CSS.escape`, which Node lacks: a value that stands as itself in a selector, quoted or not. */
export function cssEscape(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    const c = value.charCodeAt(i);
    const ch = value[i]!;
    if (c === 0) out += "�";
    else if ((c >= 0x01 && c <= 0x1f) || c === 0x7f || (i === 0 && c >= 0x30 && c <= 0x39) ||
      (i === 1 && c >= 0x30 && c <= 0x39 && value.charCodeAt(0) === 0x2d)) out += `\\${c.toString(16)} `;
    else if (i === 0 && ch === "-" && value.length === 1) out += "\\-";
    else if (c >= 0x80 || ch === "-" || ch === "_" || (c >= 0x30 && c <= 0x39) || (c >= 0x41 && c <= 0x5a) || (c >= 0x61 && c <= 0x7a)) out += ch;
    else out += `\\${ch}`;
  }
  return out;
}

/** A selector with each `{input.x}` filled in, escaped as a CSS value; a placeholder without a value is an error. */
export function fillSelector(selector: string, scope: Scope): string {
  return selector.replace(PLACEHOLDER, (_, path: string) => {
    const value = lookup(path, scope);
    if (missing(value) || typeof value === "object") throw new Error(`{${path}} has no value to fill in`);
    return cssEscape(String(value));
  });
}

/** A source with an account's settings filled into its addresses: what its profile and its runs work with. */
export function withSettings(source: Source, settings: Scope): Source {
  const scope = { settings };
  const origin = (template: string) => new URL(fillAddress(template, scope)).origin;
  return {
    ...source,
    origins: source.origins.map(origin),
    ...(source.loginOrigins ? { loginOrigins: source.loginOrigins.map(origin) } : {}),
    operationOrigins: source.operationOrigins.map(origin),
    login: { url: fillAddress(source.login.url, scope) },
    ...(source.requests ? { requests: source.requests.map((r) => ({ ...r, origin: origin(r.origin) })) } : {}),
    ...(source.accountResponse ? { accountResponse: source.accountResponse.map((r) => ({ ...r, origin: origin(r.origin) })) } : {}),
    ...(source.accountStatus ? { accountStatus: { ...source.accountStatus, url: fillAddress(source.accountStatus.url, scope) } } : {}),
  };
}
