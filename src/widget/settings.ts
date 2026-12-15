
/** What a setting is. */
export const SETTING_KINDS = ["text", "list", "number", "choice", "toggle", "place"] as const;
export type SettingKind = (typeof SETTING_KINDS)[number];
/** A place as the source places gives it, and the person picked it. */
export interface Place {
  name: string;
  region: string | null;
  country: string | null;
  latitude: number;
  longitude: number;
}
/** A setting's value: a text, a list of texts, a number, a choice's value, on and off, or a place. */
export type SettingValue = string | string[] | number | boolean | Place;
/** The fields of a place a read's input takes (`{ "$setting", "field" }`), and those a tile's words take (`{<name>.name}`). */
export const PLACE_FIELDS = ["latitude", "longitude", "name", "region", "country"] as const;
export const PLACE_WORDS = ["name", "region", "country"] as const;

/** What each kind of setting is, as the guide tells an assistant; a new kind needs its line here. */
export const SETTING_LINES: Record<SettingKind, string> = {
  text: "a few words",
  list: "texts, of fixed options when it has them",
  number: 'with min and max; a condition\'s "days" may take one',
  choice: 'one of its options, or of what a read lists ("from")',
  toggle: "on or off",
  place: `a place the person picks; a read takes one of its fields as { "$setting", "field": ${PLACE_FIELDS.map((f) => JSON.stringify(f)).join(" | ")} }`,
};
/** An option of a choice, or of a list that picks from fixed options: the value it gives, its label, a short line under it. */
export interface SettingOption {
  value: string;
  label: string;
  hint?: string;
}
/**
 * Where a choice's options come from when no file can hold them (widget format 14): a read of the person's own account
 * that lists them (their task lists, calendars, chats). `items` is the dotted path to the list in its output; of each
 * item `value` is what the setting keeps (an id, or the name where the source keys by name), `label` what a person picks
 * it by and `hint` a short line under it. Its input holds only values as they are.
 */
export interface OptionsRead {
  operation: string;
  input?: Record<string, unknown>;
  items: string;
  value: string;
  label: string;
  hint?: string;
}
/** A task's setting's read of its options, on one of the task's accounts. */
export interface SettingFrom extends OptionsRead {
  account: string;
}
/** What a setting is, as a task keeps it in the person's language. */
export interface SettingDefinition {
  kind: SettingKind;
  label: string;
  /** A choice's 2 to MAX_CHOICE options; a list's fixed options (then it picks from them), 2 to 20. */
  options?: SettingOption[];
  /** A choice's options, or a list's, read on the person's account; its own options, if any, come first (a default such as "My Tasks"). */
  from?: SettingFrom;
  /** A number's least and most; a list's most items (20 at most). */
  min?: number;
  max?: number;
}
/** What a setting is, a task's or a widget file's: its read of its options on an account or on a source. */
export type AnySettingDefinition = Omit<SettingDefinition, "from"> & { from?: OptionsRead };
/** A setting on a task: what it is and its value now. */
export interface TaskSetting extends SettingDefinition {
  value: SettingValue;
}

/** The most settings a task or a widget has; the most items of a list; the most characters of a text and of a list's item. */
export const MAX_SETTINGS = 8;
export const MAX_LIST = 20;
/** The most options of a choice: a country of the euro area, a time zone's region. */
export const MAX_CHOICE = 30;
export const MAX_TEXT = 200;
export const MAX_ITEM = 100;
/** The most parts of a `$query`, and characters of a fixed part, a prefix, a join or a suffix. */
export const MAX_QUERY_PARTS = 20;
export const MAX_PART = 200;
const ID = /^[a-z][a-z0-9-]{0,29}$/;
/** Names a setting cannot have: a repeat's own count `{n}`, and `{account.<source>}` in words. */
export const RESERVED_SETTING_NAMES: readonly string[] = ["n", "account"];

const isObject = (v: unknown): v is Record<string, any> => v !== null && typeof v === "object" && !Array.isArray(v);
const quote = (s: unknown) => JSON.stringify(s);
const oneLine = (s: string) => !/[\n\r\t]/.test(s);
const PATH = /^[^.\s[\]]+(\.[^.\s[\]]+)*$/;
const isPath = (v: unknown) => typeof v === "string" && v.length <= 100 && PATH.test(v);
const FROM_VALUE = "is the value of one of the items its read lists: a text on one line of 1 to 100 characters";

/**
 * What is wrong with a setting's read of its options by itself, at `at` (`settings.list`); `by` is what names where it
 * reads: a task's `account`, a widget file's `source`. Undefined when nothing is.
 */
export function settingFromWrong(from: unknown, at: string, by: "account" | "source"): string | undefined {
  const keys = [by, "operation", "input", "items", "value", "label", "hint"];
  const shape = `{ "${by}", "operation", "input"?, "items", "value", "label", "hint"? }`;
  const here = `${at}.from`;
  if (!isObject(from)) return `${here} is ${shape}: where the options come from, read on the person's own account.`;
  const other = Object.keys(from).find((k) => !keys.includes(k));
  if (other) return `${here} has ${quote(other)}, which it does not have: ${shape}.`;
  const name = (v: unknown) => typeof v === "string" && v.trim() !== "" && v.length <= 200 && oneLine(v);
  if (!name(from[by]) || !name(from.operation)) return `${here} is ${shape}: where the options come from, read on the person's own account.`;
  for (const k of ["items", "value", "label", "hint"]) {
    if ((k !== "hint" || from[k] !== undefined) && !isPath(from[k])) return `${here}.${k} is a dotted path to a field (items, data.lists): no brackets or spaces.`;
  }
  if (from.input !== undefined) {
    if (!isObject(from.input)) return `${here}.input is an object: the read's input, values as they are.`;
    if (/"\$(setting|query|from|item|ask)"/.test(JSON.stringify(from.input))) return `${here}.input takes only values as they are: no setting, no earlier step's output.`;
  }
  return undefined;
}

/** A setting by its name, only one of its own (never an inherited property such as `constructor`). */
export const settingOf = <T>(settings: Readonly<Record<string, T>> | undefined, id: unknown): T | undefined =>
  settings && typeof id === "string" && Object.hasOwn(settings, id) ? settings[id] : undefined;

/** `{ "$setting": id }`: a setting's value, whole; `{ "$setting": id, "field": "latitude" }` a field of a place's. */
export const isSettingRef = (v: unknown): v is { $setting: string; field?: string } => isObject(v) && Object.hasOwn(v, "$setting");
/** `{ "$query": [...] }`: words built from fixed parts and settings. */
export const isQuery = (v: unknown): v is { $query: unknown[] } => isObject(v) && Object.hasOwn(v, "$query");
/** A piece of a `$query`: a setting's value with what goes around it, left out when the value is empty. */
export interface QueryPiece {
  setting: string;
  prefix?: string;
  join?: string;
  suffix?: string;
  quote?: boolean;
}

/** Whether a value is empty: an empty text or list. A number, a choice and a toggle never are. */
export const isEmptySetting = (v: unknown) => (typeof v === "string" && v.trim() === "") || (Array.isArray(v) && v.length === 0);

/** What is wrong with a setting's value for what it is, as the end of a sentence about it; undefined when it fits. */
export function settingValueWrong(def: AnySettingDefinition, value: unknown): string | undefined {
  const values = (def.options ?? []).map((o) => o.value);
  switch (def.kind) {
    case "text":
      return typeof value === "string" && value.length <= MAX_TEXT && oneLine(value) ? undefined : `is a text on one line of at most ${MAX_TEXT} characters`;
    case "number": {
      const ok = typeof value === "number" && Number.isFinite(value) && (def.min === undefined || value >= def.min) && (def.max === undefined || value <= def.max);
      return ok ? undefined : `is a number${def.min !== undefined && def.max !== undefined ? ` from ${def.min} to ${def.max}` : def.min !== undefined ? ` of at least ${def.min}` : def.max !== undefined ? ` of at most ${def.max}` : ""}`;
    }
    case "choice":
      if (def.from) return typeof value === "string" && value.trim() !== "" && value.length <= MAX_ITEM && oneLine(value) ? undefined : FROM_VALUE;
      return typeof value === "string" && values.includes(value) ? undefined : `is one of ${values.map(quote).join(", ")}`;
    case "toggle":
      return typeof value === "boolean" ? undefined : "is true or false";
    case "place": {
      const p = value as Record<string, unknown>;
      const text = (v: unknown, empty = false) => typeof v === "string" && v.length <= 100 && (empty || v.trim() !== "") && oneLine(v);
      const fits = isObject(value) && Object.keys(p).sort().join(",") === "country,latitude,longitude,name,region" && text(p.name)
        && (p.region === null || text(p.region, true)) && (p.country === null || text(p.country, true))
        && typeof p.latitude === "number" && p.latitude >= -90 && p.latitude <= 90 && typeof p.longitude === "number" && p.longitude >= -180 && p.longitude <= 180;
      return fits ? undefined : 'is a place as the source places gives it: { "name", "region", "country", "latitude", "longitude" }';
    }
    case "list": {
      const most = def.max ?? MAX_LIST;
      if (!Array.isArray(value) || value.length > most) return `is a list of at most ${most} ${values.length ? "of its options" : "texts"}`;
      if (new Set(value).size !== value.length) return "has the same item twice";
      if (values.length && !def.from) return value.every((v) => values.includes(v as string)) ? undefined : `is a list of its options' values: ${values.map(quote).join(", ")}`;
      return value.every((v) => typeof v === "string" && v.trim() !== "" && v.length <= MAX_ITEM && oneLine(v)) ? undefined : `is a list of texts on one line, each of 1 to ${MAX_ITEM} characters`;
    }
  }
}

/** What is wrong with what a setting is, its place `at` (`settings.senders`); undefined when nothing is. */
export function settingDefinitionWrong(def: AnySettingDefinition, at: string): string | undefined {
  const values = (def.options ?? []).map((o) => o.value);
  const twice = values.find((v, i) => values.indexOf(v) !== i);
  if (twice !== undefined) return `${at}.options has the value ${quote(twice)} twice: each option gives a value of its own.`;
  if (def.from !== undefined && def.kind !== "choice" && def.kind !== "list") return `${at} has "from", which only a choice or a list has.`;
  const least = def.from === undefined ? 2 : 1;
  if (def.kind === "choice" && (def.from === undefined || def.options) && (values.length < least || values.length > MAX_CHOICE)) return `${at} is a choice: "options" holds ${least} to ${MAX_CHOICE} of them${def.from ? ", the ones before those its read lists" : ""}.`;
  if (def.kind === "list" && def.options && (values.length < least || values.length > MAX_LIST)) return `${at}.options holds ${least} to ${MAX_LIST}: the options a list picks from${def.from ? ", before those its read lists" : ""}.`;
  if (def.kind !== "choice" && def.kind !== "list" && def.options) return `${at} has "options", which only a choice or a list has.`;
  if (def.kind !== "number" && def.min !== undefined) return `${at} has "min", which only a number has.`;
  if (def.kind !== "number" && def.kind !== "list" && def.max !== undefined) return `${at} has "max", which only a number or a list has.`;
  if (def.kind === "list" && def.max !== undefined && (!Number.isInteger(def.max) || def.max < 1 || def.max > MAX_LIST)) return `${at}.max is how many items the list holds at most: 1 to ${MAX_LIST}.`;
  if (def.kind === "number" && def.min !== undefined && def.max !== undefined && def.min > def.max) return `${at}.min is more than its max.`;
  return undefined;
}

/** A list's item with `"`, `\`, `(`, `)`, `{`, `}` and line breaks taken out, between quotes; empty when nothing is left. */
export function quotedItem(item: string): string {
  const bare = item.replace(/["\\(){}\r\n]/g, " ").replace(/\s+/g, " ").trim();
  return bare === "" ? "" : `"${bare}"`;
}

function pieceText(piece: QueryPiece, value: SettingValue | undefined): string {
  if (typeof value === "boolean") return value ? `${piece.prefix ?? ""}${piece.suffix ?? ""}` : "";
  const items = (Array.isArray(value) ? value : value === undefined ? [] : [String(value)])
    .map((x) => (piece.quote ? quotedItem(x) : x.trim()))
    .filter((x) => x !== "");
  return items.length ? `${piece.prefix ?? ""}${items.join(piece.join ?? " ")}${piece.suffix ?? ""}` : "";
}

/** A `$query`'s words with the values given: its fixed parts and its pieces in order, side by side. */
export function queryText(parts: unknown[], value: (id: string) => SettingValue | undefined): string {
  return parts.map((p) => (typeof p === "string" ? p : pieceText(p as QueryPiece, value((p as QueryPiece).setting)))).join("");
}

function inputWith(v: unknown, value: (id: string) => SettingValue | undefined): unknown {
  if (isSettingRef(v)) {
    const whole = value(v.$setting);
    return typeof v.field === "string" ? (isObject(whole) && !Array.isArray(whole) ? (whole as Place)[v.field as keyof Place] : undefined) : whole;
  }
  if (isQuery(v)) return queryText(v.$query, value);
  if (Array.isArray(v)) return v.map((x) => inputWith(x, value));
  return isObject(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, inputWith(x, value)])) : v;
}

const itemsOf = (v: SettingValue | undefined) => (v === undefined || isEmptySetting(v) ? [] : Array.isArray(v) ? v : [v]);

function clauseWith(c: unknown, value: (id: string) => SettingValue | undefined): unknown {
  if (!isObject(c)) return c;
  if (isObject(c.not)) {
    const inner = clauseWith(c.not, value);
    return inner === undefined ? undefined : { ...c, not: inner };
  }
  const out: Record<string, unknown> = { ...c };
  if (isSettingRef(c.equals)) {
    const v = value(c.equals.$setting);
    if (v === undefined || isEmptySetting(v)) return undefined;
    out.equals = v;
  }
  if (isSettingRef(c.contains) || (Array.isArray(c.contains) && c.contains.some(isSettingRef))) {
    const items = (Array.isArray(c.contains) ? c.contains : [c.contains]).flatMap((x) => (isSettingRef(x) ? itemsOf(value(x.$setting)) : [x])).map(String);
    if (items.length === 0) return undefined;
    out.contains = items.length === 1 ? items[0] : items;
  }
  if (isSettingRef(c.days)) {
    const v = value(c.days.$setting);
    if (typeof v !== "number") return undefined;
    out.days = v;
  }
  if (isSettingRef(c.in) || (Array.isArray(c.in) && c.in.some(isSettingRef))) {
    const items = (Array.isArray(c.in) ? c.in : [c.in]).flatMap((x) => (isSettingRef(x) ? itemsOf(value(x.$setting)) : [x]));
    if (items.length === 0) return undefined;
    out.in = items;
  }
  return out;
}

/**
 * A task's steps with its settings' values put in, as every check and run reads them; a condition whose setting is
 * empty is left out. A setting that is not there gives nothing: `settingRefsWrong` refuses that first.
 */
export function resolveSettings<S>(steps: readonly S[], settings: Readonly<Record<string, { value: SettingValue }>> | undefined): S[] {
  const value = (id: string) => settingOf(settings, id)?.value;
  return steps.map((step) => {
    const s = structuredClone(step) as Record<string, any>;
    if (!isObject(s)) return s as S;
    if (isObject(s.list)) {
      if (Array.isArray(s.list.where)) {
        const where = s.list.where.map((c: unknown) => clauseWith(c, value)).filter((c: unknown) => c !== undefined);
        if (where.length) s.list.where = where;
        else delete s.list.where;
      }
    } else {
      if (isObject(s.input)) s.input = inputWith(s.input, value);
      if (isSettingRef(s.each)) {
        const v = value(s.each.$setting);
        s.each = { ...s.each, values: Array.isArray(v) ? v : [] };
      }
    }
    return s as S;
  });
}

/**
 * The settings with a stand-in value for each empty one (a list of one text, a text), so a check sees every condition and
 * piece with a value of its kind, as it will run once the person fills it in: what a check resolves with, never a run.
 */
export function probeSettings<T extends { kind?: SettingKind; value: SettingValue }>(settings: Readonly<Record<string, T>> | undefined): Record<string, T> | undefined {
  if (!settings) return undefined;
  const stand = (s: T) => (s.kind === "number" ? 1 : Array.isArray(s.value) ? ["x"] : "x");
  return Object.fromEntries(Object.entries(settings).map(([id, s]) => [id, isEmptySetting(s.value) || (s.kind === "number" && typeof s.value !== "number") ? { ...s, value: stand(s) } : s]));
}

const IN_PLACE: Record<"equals" | "contains" | "in" | "in item", readonly SettingKind[]> = {
  equals: ["text", "number", "choice", "toggle"],
  contains: ["text", "list", "choice"],
  in: ["list"],
  "in item": ["text", "number", "choice", "list"],
};

/**
 * What is wrong with the steps' references to settings, in words; undefined when nothing is. A `$setting` may stand in
 * a read's input, a list step's `where` and a read's `each` over a list; a `$query` only in a read's input.
 */
export function settingRefsWrong(steps: readonly unknown[], settings: Readonly<Record<string, AnySettingDefinition>> | undefined, at: string): string | undefined {
  const known = (id: unknown, here: string, kinds?: readonly SettingKind[]): string | undefined => {
    const def = settingOf(settings, id);
    if (!def) return `${here} takes the setting ${quote(id)}, which ${settings && Object.keys(settings).length ? "is not one of its settings" : "is not there: it has no settings"}.`;
    if (kinds && !kinds.includes(def.kind)) return `${here} takes the setting ${quote(id)}, a ${def.kind}, and takes only ${kinds.map((k) => `a ${k}`).join(" or ")} there.`;
    return undefined;
  };
  const whole = (v: { $setting: string; field?: string }, here: string, kinds: readonly SettingKind[]): string | undefined =>
    (Object.keys(v).length !== 1 ? `${here} is { "$setting": "<a setting's name>" } and nothing else.` : known(v.$setting, here, kinds));
  const nowhere = (v: unknown, here: string): string | undefined => {
    if (isSettingRef(v) || isQuery(v)) return `${here} takes a setting, and a setting goes only into a read's input, a step's each (a list), or a list step's where: a condition's equals, contains or in, or the days of its before or after, in the list or under its not.`;
    if (Array.isArray(v)) return v.map((x, i) => nowhere(x, `${here}[${i}]`)).find(Boolean);
    return isObject(v) ? Object.entries(v).map(([k, x]) => nowhere(x, `${here}.${k}`)).find(Boolean) : undefined;
  };
  const input = (v: unknown, here: string): string | undefined => {
    if (isSettingRef(v)) {
      if (Object.keys(v).some((k) => k !== "$setting" && k !== "field")) return `${here} is { "$setting": "<a setting's name>" }, with "field" for a place, and nothing else.`;
      const wrong = known(v.$setting, here);
      if (wrong) return wrong;
      const place = settingOf(settings, v.$setting)!.kind === "place";
      if (place && !(PLACE_FIELDS as readonly unknown[]).includes(v.field)) return `${here} takes the place ${quote(v.$setting)}: it gives one of its fields, "field" one of ${PLACE_FIELDS.map(quote).join(", ")}.`;
      if (!place && v.field !== undefined) return `${here} has "field", which only a place's setting has.`;
      return undefined;
    }
    if (isQuery(v)) {
      if (Object.keys(v).length !== 1 || !Array.isArray(v.$query) || v.$query.length === 0 || v.$query.length > MAX_QUERY_PARTS) return `${here} is { "$query": [...] }: 1 to ${MAX_QUERY_PARTS} parts, nothing beside it.`;
      for (const [i, p] of v.$query.entries()) {
        const there = `${here}.$query[${i}]`;
        if (typeof p === "string") {
          if (p.length > MAX_PART || !oneLine(p)) return `${there} is fixed words on one line of at most ${MAX_PART} characters.`;
          continue;
        }
        if (!isObject(p) || typeof p.setting !== "string") return `${there} is fixed words, or a piece { "setting", "prefix"?, "join"?, "suffix"?, "quote"? }.`;
        const other = Object.keys(p).find((k) => !["setting", "prefix", "join", "suffix", "quote"].includes(k));
        if (other) return `${there} has ${quote(other)}, which a piece has not: { "setting", "prefix"?, "join"?, "suffix"?, "quote"? }.`;
        for (const k of ["prefix", "join", "suffix"]) if (p[k] !== undefined && (typeof p[k] !== "string" || p[k].length > MAX_PART || !oneLine(p[k]))) return `${there}.${k} is fixed words on one line of at most ${MAX_PART} characters.`;
        if (p.quote !== undefined && typeof p.quote !== "boolean") return `${there}.quote is true or false.`;
        const wrong = known(p.setting, there, ["text", "list", "number", "choice", "toggle"]);
        if (wrong) return wrong;
      }
      return undefined;
    }
    if (Array.isArray(v)) return v.map((x, i) => input(x, `${here}[${i}]`)).find(Boolean);
    return isObject(v) ? Object.entries(v).map(([k, x]) => input(x, `${here}.${k}`)).find(Boolean) : undefined;
  };
  const eachWrong = (v: unknown, here: string): string | undefined => {
    if (!isSettingRef(v)) return nowhere(v, here);
    if (Object.keys(v).some((k) => k !== "$setting" && k !== "limit")) return `${here} is { "$setting": "<a list setting's name>", "limit": <1 to 10> } and nothing else.`;
    return known(v.$setting, `${here}.$setting`, ["list"]);
  };
  const clause = (c: unknown, here: string, top: boolean): string | undefined => {
    if (!isObject(c)) return undefined;
    for (const [k, x] of Object.entries(c)) {
      const there = `${here}.${k}`;
      if (k === "not" && top) {
        const wrong = clause(x, there, false);
        if (wrong) return wrong;
      } else if (k === "equals" && isSettingRef(x)) {
        const wrong = whole(x, there, IN_PLACE.equals);
        if (wrong) return wrong;
      } else if (k === "days" && isSettingRef(x)) {
        if (!Object.hasOwn(c, "before") && !Object.hasOwn(c, "after")) return `${there} takes a setting, and only a condition with "before" or "after" takes days.`;
        const wrong = whole(x, there, ["number"]);
        if (wrong) return wrong;
      } else if ((k === "contains" || k === "in") && isSettingRef(x)) {
        const wrong = whole(x, there, IN_PLACE[k]);
        if (wrong) return wrong;
      } else if ((k === "contains" || k === "in") && Array.isArray(x)) {
        for (const [i, y] of x.entries()) {
          const wrong = isSettingRef(y) ? whole(y, `${there}[${i}]`, k === "in" ? IN_PLACE["in item"] : IN_PLACE.contains) : nowhere(y, `${there}[${i}]`);
          if (wrong) return wrong;
        }
      } else {
        const wrong = nowhere(x, there);
        if (wrong) return wrong;
      }
    }
    return undefined;
  };
  for (const [i, step] of steps.entries()) {
    const here = `${at}[${i}]`;
    if (!isObject(step)) continue;
    if (isObject(step.list)) {
      const { where, ...rest } = step.list;
      const wrong = (Array.isArray(where) ? where.map((c, j) => clause(c, `${here}.list.where[${j}]`, true)).find(Boolean) : nowhere(where, `${here}.list.where`)) ?? nowhere(rest, `${here}.list`);
      if (wrong) return wrong;
      continue;
    }
    const { input: given, each, ...rest } = step;
    const wrong = input(given, `${here}.input`) ?? eachWrong(each, `${here}.each`) ?? nowhere(rest, here);
    if (wrong) return wrong;
  }
  return undefined;
}

/**
 * A tile's words with its task's settings in: `{<name>.label}` a choice's option's label, `{<name>}` a text's or a
 * number's value or the value a choice whose options are read keeps, `{<name>.name}` (region, country) a place's. A placeholder that names no such setting stays as it is
 * (a repeat's own `{n}`).
 */
export function settingWords(text: string, settings: Readonly<Record<string, TaskSetting>> | undefined): string {
  if (!settings || !text.includes("{")) return text;
  return text.replace(/\{([a-z][a-z0-9-]*)(?:\.([a-z]+))?\}/g, (whole, name: string, field?: string) => {
    const s = Object.hasOwn(settings, name) ? settings[name] : undefined;
    if (!s) return whole;
    if (s.kind === "choice" && field === "label") return s.options?.find((o) => o.value === s.value)?.label ?? String(s.value);
    if ((s.kind === "text" || s.kind === "number" || (s.kind === "choice" && s.from)) && field === undefined) return String(s.value);
    if (s.kind === "place" && (PLACE_WORDS as readonly unknown[]).includes(field) && isObject(s.value)) return String((s.value as Place)[field as keyof Place] ?? "");
    return whole;
  });
}

/** The settings a task's steps take, by their names: each once, in the order they come. */
export function settingsTaken(steps: readonly unknown[]): string[] {
  const found = new Set<string>();
  const walk = (v: unknown) => {
    if (isSettingRef(v) && typeof v.$setting === "string") found.add(v.$setting);
    else if (isQuery(v) && Array.isArray(v.$query)) for (const p of v.$query) if (isObject(p) && typeof p.setting === "string") found.add(p.setting);
    if (Array.isArray(v)) v.forEach(walk);
    else if (isObject(v)) Object.values(v).forEach(walk);
  };
  steps.forEach(walk);
  return [...found];
}

function shapeWrong(s: Record<string, any>, here: string, keys: readonly string[]): string | undefined {
  const other = Object.keys(s).find((k) => !keys.includes(k));
  if (other) return `${here} has ${quote(other)}, which a setting does not have.`;
  const words = (v: unknown, most: number) => typeof v === "string" && v.trim() !== "" && v === v.trim() && v.length <= most && oneLine(v);
  if (!words(s.label, 60)) return `${here}.label is the setting's name a person reads: 1 to 60 characters on one line.`;
  if (s.options !== undefined && !(Array.isArray(s.options) && s.options.every((o: unknown) => isObject(o) && Object.keys(o).every((k) => ["value", "label", "hint"].includes(k))
    && words(o.value, MAX_ITEM) && words(o.label, 60) && (o.hint === undefined || words(o.hint, 80))))) return `${here}.options is a list of { "value", "label", "hint"? }: a value of 1 to ${MAX_ITEM} characters, a label of 1 to 60, a hint of 1 to 80.`;
  for (const k of ["min", "max"]) if (s[k] !== undefined && (typeof s[k] !== "number" || !Number.isFinite(s[k]))) return `${here}.${k} is a number.`;
  return undefined;
}

/** What is wrong with a task's settings, by themselves (`at` is where they are); undefined when nothing is. */
export function settingsWrong(settings: unknown, at: string): string | undefined {
  if (settings === undefined) return undefined;
  if (!isObject(settings)) return `${at} is an object: per setting's name, what it is and its value.`;
  const ids = Object.keys(settings);
  if (ids.length > MAX_SETTINGS) return `${at} holds at most ${MAX_SETTINGS} settings.`;
  for (const id of ids) {
    if (!ID.test(id)) return `${at} has ${quote(id)}, and a setting's name is a short word: a small letter, then small letters, digits or -.`;
    if (RESERVED_SETTING_NAMES.includes(id)) return `${at} has ${quote(id)}, a name the words of a tile use for something else ({n} a list's count, {account.<source>} an account): name it otherwise.`;
    const s = settings[id];
    const here = `${at}.${id}`;
    if (!isObject(s) || !(SETTING_KINDS as readonly unknown[]).includes(s.kind)) return `${here}.kind is one of ${SETTING_KINDS.map(quote).join(", ")}.`;
    const shape = shapeWrong(s, here, ["kind", "label", "options", "from", "min", "max", "value"]);
    if (shape) return shape;
    const wrong = settingDefinitionWrong(s as SettingDefinition, here) ?? (s.from !== undefined ? settingFromWrong(s.from, here, "account") : undefined);
    if (wrong) return wrong;
    if (!Object.hasOwn(s, "value")) return `${here} needs "value".`;
    const bad = settingValueWrong(s as SettingDefinition, s.value);
    if (bad) return `${here}.value ${bad}.`;
  }
  return undefined;
}
