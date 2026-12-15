import { caseOf } from "./cases.ts";
import { asTime, at, dateIn, meets, type Condition, type When } from "./values.ts";
import { currencyOf, fromMinor } from "./money.ts";
import { INPUT_MOST, MAX_BARS, MAX_ITEMS, MAX_PICTURES, MAX_POINTS, partsOff, TONES, type Binding, type Block, type FieldKind, type Local, type Ref, type Tone } from "./blocks.ts";

/** A text value longer than this is cut: a widget is not a page. */
export const MAX_VALUE = 1000;
/** The most items a whole resolved view holds, its lists' together, however its lists nest. */
export const MAX_RESOLVED = 400;
/** The most items the list a widget opens with shows when its read pages (Scope.most): a read's most rows. */
export const MOST_OPENED = 500;
/**
 * A picture's id, the SHA-256 of its bytes in lower-case hex. The client draws a picture only from such an id, through
 * the connection engine (`GET /pictures/{id}`), so a widget never makes the client load an address.
 */
export const PICTURE_ID = /^[0-9a-f]{64}$/;

/** A value as the client gets it: what it is, the value as the data had it, an amount's currency, a number's unit, the decimals of either. */
export interface Value {
  as: FieldKind;
  value: string | number;
  currency?: string;
  unit?: string;
  /** How many decimals a number or an amount shows, 0 to 4, the least and the most alike. */
  decimals?: number;
}
/** A part of resolved words: fixed words, a value (null where the data has none), a local value the client writes, or another widget's value. */
export type Part = { text: string } | { value: Value | null } | { local: Local } | { widget: { placement: number; field: string } };

interface Kept {
  slot?: string;
  priority?: "low" | "high";
  grow?: true;
  key?: string;
  /** "open" (the widget, or this item when it has a key), "run" (the task by hand), or the address a link opens. */
  tap?: "open" | "run" | { link: string };
  tone?: Tone | null;
  /** Its place among its tree's children, where a block before it was left out (by its `when`, or turned off). */
  at?: number;
}
/**
 * An item of a resolved list: its block, its key when it opens with a read (`tile.open`) or is set aside
 * (`tile.aside`), whether it waits for its set-aside's action, and on a timeline its time and whether it is past. A
 * keyed item opens unless `opens` is false: an older home keys only items that open, and writes no `opens`.
 */
export interface Item {
  key?: string;
  opens?: boolean;
  aside?: "waiting";
  block: Resolved;
  time?: Value | null;
  past?: boolean;
}
/**
 * A message of a thread: its text, the words for it when it has none (a photo's "Photo"), its time (null when the read
 * has none), who sent it, whether it is yours, its picture, and what a thread with them gives: the sender's face, its
 * pictures (up to four, its picture left out when it has them), the clip that plays in place, whether it is a GIF or a
 * video, the video's length, and the https address that opens it on the site.
 */
export interface Message {
  text: Value | null;
  media: Value | null;
  at: Value | null;
  sender: Value | null;
  mine: boolean;
  picture: Value | null;
  avatar?: Value | null;
  pictures?: Value[];
  clip?: Value | null;
  motion?: "gif" | "video";
  duration?: Value | null;
  link?: string;
}
/** A list's items as resolved, at most its limit, and how many the list had before the limit (`total`): the rest is counted. */
interface Listed {
  items: Item[];
  total: number;
}
export type Resolved = Kept & (
  | { type: "col"; children: Resolved[]; gap?: string; align?: string }
  | { type: "row"; children: Resolved[]; gap?: string; align?: string; wrap?: true }
  | { type: "grid"; children: Resolved[]; gap?: string; columns?: number }
  | ({ type: "repeat"; fill?: true; divide?: true; gap?: string; columns?: number; more?: string; empty?: string } & Listed)
  | ({ type: "timeline"; fill?: true; more?: string; empty?: string } & Listed)
  /** The newest messages, oldest first, at most its limit; `total` is how many the list had, the older ones counted. */
  | { type: "thread"; messages: Message[]; total: number; group?: true; more?: string; empty?: string }
  | { type: "text"; role: string; parts: Part[]; lines?: number }
  | { type: "badge"; parts: Part[] }
  | { type: "dot" }
  | { type: "delta"; value: Value | null; better: "up" | "down"; than?: string }
  | { type: "avatar"; name: Value | null; picture: Value | null; size: string }
  | { type: "image"; picture?: Value | null; photo?: string; fit: string }
  /** The pictures of its list that have one, at most its limit. */
  | { type: "pictures"; pictures: Value[] }
  | { type: "quote"; children: Resolved[]; gap?: string }
  | { type: "icon"; symbol?: string; site?: Value | null }
  | { type: "spark"; points: Array<Value | null> }
  | { type: "bars"; bars: Array<{ value: Value | null; label: Value | null; tone: Tone | null }>; labels?: true }
  | { type: "meter"; value: Value | null; max: Value; style: "bar" | "ring" }
  | { type: "table"; columns: Array<{ header: string; priority?: "low" | "high" }>; rows: Array<{ key?: string; opens?: boolean; aside?: "waiting"; cells: Array<Value | null>; tones: Array<Tone | null> }>; total: number; divide?: true; more?: string; empty?: string }
  | { type: "check"; parts: Part[]; done: boolean | null }
  | { type: "button"; text: string }
  | { type: "ask"; parts: Part[] }
  /** A text field: its name, its label, the text it starts with ("" for none), its lines, the most characters it takes, what its text is for. */
  | { type: "input"; name: string; label: string; text: string; lines: number; most: number; for: "action" | "ai" }
);

/** Where a view's values come from, and how its conditions are judged. */
export interface Scope {
  /** The task's last result as `{ markdown, json }`, a fixed run's step outputs under `json.steps.<id>`; none before a run. */
  result?: { markdown?: string; json?: unknown };
  /** The values the device writes, when the client resolves; left as `{ local }` parts when not given (the engine). */
  locals?: Partial<Record<Local, string>>;
  /** When conditions are judged and what is past: the result's time, so a widget reads the same wherever it is drawn; a day in `timeZone`. */
  now?: number;
  timeZone?: string;
  /** The item `$item` names at the top: an opened item's. */
  item?: unknown;
  /** What opening an item read, which `$open` names. */
  open?: unknown;
  /** An item's key, for the items of the list the tile opens with: given, each of its items has one. */
  keyOf?: (item: unknown) => string | undefined;
  /** The keyed items open with a read (`tile.open`); without it they are keyed only to be set aside. */
  opens?: boolean;
  /** Where a keyed item stands by its key: set aside and done (left out of the list), or waiting for its action. */
  aside?: (key: string) => "hidden" | "waiting" | undefined;
  /** Whether an approval waits for the task: false leaves out the ask strips; left out, they stay (a preview). */
  approval?: boolean;
  /** The widget opened: each list shows every item up to its kind's most, whatever its limit on the canvas. */
  whole?: boolean;
  /**
   * The widget opened, read past its first page: the list it opens with (firstOpening) shows up to this many items
   * whatever its limit, at most MOST_OPENED, and the whole view holds that many more than MAX_RESOLVED.
   */
  most?: number;
  /** The parts turned off, by their slots' names (a tile's `hidden`): left out as a `when` that does not hold is. */
  hidden?: readonly string[];
}

const isObject = (v: unknown): v is Record<string, any> => v !== null && typeof v === "object" && !Array.isArray(v);

function refValue(ref: Ref & { first?: string; last?: string; limit?: number }, scope: Scope, item: unknown): unknown {
  const got = "$item" in ref ? at(item, ref.$item)
    : "$open" in ref ? at(scope.open, ref.$open)
    : "$result" in ref ? at(scope.result && { markdown: scope.result.markdown, json: scope.result.json }, ref.$result)
    : at((scope.result?.json as any)?.steps?.[ref.$from], ref.path);
  if (typeof ref.first !== "string" && typeof ref.last !== "string") return got;
  const list = Array.isArray(got) && typeof ref.limit === "number" ? got.slice(0, ref.limit) : got;
  return Array.isArray(list) && list.length ? at(typeof ref.first === "string" ? list[0] : list.at(-1), (ref.first ?? ref.last)!) : undefined;
}

function valueOf(ref: Record<string, any>, scope: Scope, item: unknown, kind: FieldKind): Value | null {
  const got = refValue(ref as Ref, scope, item);
  const as = (ref.as ?? kind) as FieldKind;
  if (as === "picture") return typeof got === "string" && PICTURE_ID.test(got) ? { as, value: got } : null;
  const fits = typeof got === "number" ? Number.isFinite(got) : typeof got === "string" && (as === "text" || as === "time" || as === "relative");
  if (!fits) return typeof got === "boolean" && as === "text" ? { as, value: String(got) } : null;
  const currency = as === "amount" ? currencyOf(isObject(ref.currency) ? refValue(ref.currency as Ref, scope, item) : ref.currency) : undefined;
  if (as === "amount" && (currency === undefined || typeof got !== "number")) return null;
  const value = typeof got === "string" && got.length > MAX_VALUE ? got.slice(0, MAX_VALUE)
    : typeof got === "number" && (as === "time" || as === "relative") ? asTime(got)
    : typeof got === "number" && ref.minor === true && currency ? fromMinor(got, currency) : (got as string | number);
  return { as, value, ...(currency ? { currency } : {}), ...(ref.unit ? { unit: ref.unit } : {}), ...((as === "number" || as === "amount") && typeof ref.decimals === "number" ? { decimals: ref.decimals } : {}) };
}

function toneOf(tone: unknown, subject: unknown, when: When): Tone | null {
  if (typeof tone === "string") return tone as Tone;
  if (!isObject(tone)) return null;
  for (const name of TONES) if (tone[name] && meets(subject, tone[name] as Condition, when)) return name;
  return null;
}

/**
 * The view `view` resolved from `scope`: each binding its value, each list its items, each block whose `when` does not
 * hold left out, cases chosen, tones judged. Never throws on data that does not fit: a value it cannot take is null.
 */
export function resolveView(view: Block, scope: Scope = {}): Resolved {
  const when: When = { now: scope.now ?? Date.now(), timeZone: scope.timeZone ?? "UTC" };
  const paged = scope.most !== undefined ? firstOpening(view) : undefined;
  const most = paged ? Math.max(Math.min(Math.floor(scope.most!), MOST_OPENED), MAX_ITEMS) : MAX_ITEMS;
  let budget = MAX_RESOLVED + (paged ? most : 0);
  const listOf = (ref: unknown, item: unknown): unknown[] => {
    const got = refValue(ref as Ref, scope, item);
    return Array.isArray(got) ? got : [];
  };
  const media = (n: Record<string, any>, x: unknown): Partial<Message> => {
    const out: Partial<Message> = {};
    if (n.avatar) out.avatar = valueOf(n.avatar, scope, x, "picture");
    if (isObject(n.pictures)) {
      const album = n.pictures as { items: Ref; picture: Ref };
      out.pictures = listOf(album.items, x).map((e) => valueOf(album.picture, scope, e, "picture")).filter((v): v is Value => v !== null).slice(0, MAX_PICTURES);
    }
    if (n.clip) out.clip = valueOf(n.clip, scope, x, "picture");
    const motion = n.motion !== undefined ? value(n.motion, x) : null;
    const kind = typeof motion?.value === "string" ? motion.value.trim().toLowerCase() : "";
    if (kind === "gif" || kind === "video" || kind === "true") out.motion = kind === "gif" ? "gif" : "video";
    if (n.duration !== undefined) out.duration = value(n.duration, x);
    const link = n.link ? valueOf(n.link, scope, x, "text") : null;
    if (link && typeof link.value === "string" && /^https:\/\/[^\s]+$/i.test(link.value)) out.link = link.value;
    return out;
  };
  const value = (b: Binding | undefined, item: unknown, kind: FieldKind = "text"): Value | null => {
    if (b === undefined) return null;
    if (typeof b === "string") return b === "" ? null : { as: "text", value: b };
    if (typeof b === "number") return { as: "number", value: b };
    if ("count" in b) {
      const { where, ...ref } = b.count;
      const items = refValue(ref as Ref, scope, item);
      if (!Array.isArray(items)) return null;
      const condition: Condition | undefined = where && (Object.keys(where).join() === "field" ? { field: where.field, equals: true } : where);
      return { as: "number", value: condition ? items.filter((i) => meets(i, condition, when)).length : items.length };
    }
    if ("cases" in b) {
      const chosen = caseOf(b.cases, refValue(b.cases.on, scope, item), when);
      return chosen === "" ? { as: "text", value: "" } : value(chosen, item, kind);
    }
    if ("local" in b) return scope.locals?.[b.local] !== undefined ? { as: "text", value: scope.locals[b.local]! } : null;
    if ("widget" in b) return null;
    return valueOf(b, scope, item, kind);
  };
  const subject = (b: Binding | undefined, item: unknown): unknown =>
    isObject(b) && !("count" in b) && !("cases" in b) && !("local" in b) && !("widget" in b) ? refValue(b as Ref, scope, item) : value(b, item)?.value;
  const part = (b: Binding, item: unknown): Part => {
    if (typeof b === "string") return { text: b };
    if (isObject(b) && "local" in b) return scope.locals?.[b.local as Local] !== undefined ? { text: scope.locals[b.local as Local]! } : { local: b.local as Local };
    if (isObject(b) && "widget" in b) return { widget: { ...(b as { widget: { placement: number; field: string } }).widget } };
    if (isObject(b) && "cases" in b) {
      const chosen = caseOf((b as { cases: any }).cases, refValue((b as { cases: any }).cases.on, scope, item), when) as Binding;
      if (chosen === "") return { text: "" };
      return typeof chosen === "string" ? { text: chosen } : { value: value(chosen, item) };
    }
    return { value: value(b, item) };
  };
  const partsOf = (node: Record<string, any>, item: unknown): Part[] =>
    Array.isArray(node.parts) ? node.parts.map((p: Binding) => part(p, item)) : node.value !== undefined ? [part(node.value, item)] : [];

  const shows = (node: Block, item: unknown) => {
    const w = (node as Record<string, any>).when;
    return !w || meets(isObject(w.on) && "count" in w.on ? value(w.on, item)?.value : refValue(w.on, scope, item), w.is, when);
  };
  const off = scope.hidden?.length ? partsOff(view, scope.hidden) : undefined;
  const keptOf = (list: unknown[], keyedList: boolean): unknown[] => {
    if (!keyedList || !scope.aside) return list;
    return list.filter((x) => {
      const key = scope.keyOf!(x);
      return key === undefined || scope.aside!(key) !== "hidden";
    });
  };
  const marks = (x: unknown): { key?: string; opens?: boolean; aside?: "waiting" } => {
    const key = scope.keyOf!(x);
    if (key === undefined) return {};
    return { key, opens: scope.opens === true, ...(scope.aside?.(key) === "waiting" ? { aside: "waiting" as const } : {}) };
  };
  const resolve = (node: Block, item: unknown, keyed: boolean): Resolved | null => {
    const n = node as Record<string, any>;
    if (off?.has(node) || !shows(node, item)) return null;
    if (node.type === "ask" && scope.approval === false) return null;
    const kept: Kept = {};
    for (const k of ["slot", "priority", "grow", "key"] as const) if (n[k] !== undefined) (kept as any)[k] = n[k];
    if (n.tap === "open" || n.tap === "run") kept.tap = n.tap;
    else if (isObject(n.tap)) {
      const link = valueOf(n.tap.link, scope, item, "text");
      if (link && typeof link.value === "string" && /^https?:\/\/[^\s]+$/i.test(link.value)) kept.tap = { link: link.value };
    }
    if (n.tone !== undefined && node.type !== "bars") kept.tone = toneOf(n.tone, inList.has(node) ? item : subject(n.value, item), when);
    const kids = (children: Block[]) => children.map((c) => resolve(c, item, keyed)).flatMap((c, i, all) => (c === null ? [] : [all.slice(0, i).includes(null) ? { ...c, at: i } : c]));
    const items = <T>(list: T[], limit: number | undefined, cap = node === paged ? most : MAX_ITEMS, newest = false): T[] => {
      const most = Math.min(scope.whole || node === paged ? cap : limit ?? cap, cap, Math.max(budget, 0));
      const shown = newest ? list.slice(Math.max(0, list.length - most)) : list.slice(0, most);
      budget -= shown.length;
      return shown;
    };
    switch (node.type) {
      case "col": case "row": case "grid": case "quote": {
        const { children: _c, when: _w, tap: _t, slot: _s, priority: _p, grow: _g, key: _k, ...rest } = n;
        return { ...rest, ...kept, children: kids(n.children) } as Resolved;
      }
      case "repeat": case "timeline": {
        const opens = keyed && scope.keyOf !== undefined && node === openList;
        const list = keptOf(listOf(n.items, item).filter((x) => shows(n.item, x)), opens);
        const out: Item[] = items(list, n.limit).map((x) => {
          const block = resolve(n.item, x, false);
          const entry: Item = { block: block ?? { type: "col", children: [] }, ...(opens ? marks(x) : {}) };
          if (node.type === "timeline") {
            entry.time = valueOf(n.time, scope, x, "time");
            const t = entry.time ? (typeof entry.time.value === "number" ? entry.time.value : Date.parse(String(entry.time.value))) : NaN;
            const raw = entry.time?.value;
            entry.past = typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim()) ? raw.trim() < dateIn(when.now, when.timeZone)!.date : Number.isFinite(t) && t < when.now;
          }
          return entry;
        });
        const extra = Object.fromEntries(["fill", "divide", "gap", "columns", "more", "empty"].filter((k) => n[k] !== undefined).map((k) => [k, n[k]]));
        return { type: node.type, ...kept, ...extra, items: out, total: list.length } as Resolved;
      }
      case "thread": {
        const list = listOf(n.items, item);
        const mine = (x: unknown): boolean => {
          if (!isObject(n.mine)) return false;
          if (isObject(n.mine.on)) return meets(refValue(n.mine.on as Ref, scope, x), n.mine.is, when);
          return refValue(n.mine as Ref, scope, x) === true;
        };
        const senderText = (v: Value | null) => (v && v.value !== null && v.value !== undefined ? String(v.value).trim() : "");
        let runWriter: Value | null = null;
        const others = new Set<string>();
        const prepared = list.map((x) => {
          const own = mine(x);
          const raw = n.sender !== undefined ? value(n.sender, x) : null;
          const text = senderText(raw);
          if (own) runWriter = null;
          else if (text) {
            runWriter = raw;
            others.add(text);
          }
          return { x, own, raw, runWriter };
        });
        const keptItems = items(prepared, n.limit, MAX_ITEMS, true);
        const messages = keptItems.map(({ x, own, raw, runWriter: inherited }, i): Message => ({
          text: value(n.text, x),
          media: n.media !== undefined ? value(n.media, x) : null,
          at: n.at ? valueOf(n.at, scope, x, "time") : null,
          sender: i === 0 && !own && !senderText(raw) && inherited ? inherited : raw,
          mine: own,
          picture: n.picture ? valueOf(n.picture, scope, x, "picture") : null,
          ...media(n, x),
        }));
        const extra = Object.fromEntries(["more", "empty"].filter((k) => n[k] !== undefined).map((k) => [k, n[k]]));
        return { type: "thread", ...kept, messages, total: list.length, ...(others.size > 1 ? { group: true as const } : {}), ...extra } as Resolved;
      }
      case "text": return { type: "text", ...kept, role: n.role ?? "body", parts: partsOf(n, item), ...(n.lines ? { lines: n.lines } : {}) };
      case "badge": return { type: "badge", ...kept, parts: partsOf(n, item) };
      case "dot": return { type: "dot", ...kept };
      case "delta": return { type: "delta", ...kept, value: value(n.value, item, "number"), better: n.better ?? "up", ...(n.than ? { than: n.than } : {}) };
      case "avatar": return { type: "avatar", ...kept, name: value(n.name, item), picture: n.picture ? valueOf(n.picture, scope, item, "picture") : null, size: n.size ?? "md" };
      case "image": return { type: "image", ...kept, ...(n.photo ? { photo: n.photo } : { picture: valueOf(n.picture, scope, item, "picture") }), fit: n.fit ?? "square" };
      case "pictures": {
        const pictures = listOf(n.items, item).map((x) => valueOf(n.picture, scope, x, "picture")).filter((v): v is Value => typeof v?.value === "string" && v.value !== "");
        return pictures.length ? { type: "pictures", ...kept, pictures: pictures.slice(0, Math.min(n.limit ?? MAX_PICTURES, MAX_PICTURES)) } : null;
      }
      case "icon": return { type: "icon", ...kept, ...(n.symbol ? { symbol: n.symbol } : { site: value(n.site, item) }) };
      case "spark": return { type: "spark", ...kept, points: items(listOf(n.items, item), n.limit, MAX_POINTS).map((x) => value(n.value, x, "number")) };
      case "bars": {
        const list = items(listOf(n.items, item), n.limit, MAX_BARS);
        const bars = list.map((x) => ({ value: value(n.value, x, "number"), label: n.label ? value(n.label, x) : null, tone: n.tone !== undefined ? toneOf(n.tone, x, when) : null }));
        const numbers = bars.map((b) => (typeof b.value?.value === "number" ? b.value.value : NaN));
        const pick = n.highlight === "last" ? numbers.length - 1 : n.highlight ? numbers.indexOf((n.highlight === "max" ? Math.max : Math.min)(...numbers.filter(Number.isFinite))) : -1;
        if (pick >= 0 && bars[pick] && bars[pick].tone === null) bars[pick].tone = "hi";
        return { type: "bars", ...kept, bars, ...(n.labels ? { labels: true as const } : {}) };
      }
      case "meter": return { type: "meter", ...kept, value: value(n.value, item, "number"), max: value(n.max, item, "number") ?? { as: "number", value: 100 }, style: n.style ?? "bar" };
      case "table": {
        const opens = keyed && scope.keyOf !== undefined && node === openList;
        const list = keptOf(listOf(n.items, item), opens);
        const rows = items(list, n.limit).map((x) => {
          const cols = n.columns as Array<{ value: Binding; tone?: unknown }>;
          return { ...(opens ? marks(x) : {}), cells: cols.map((c) => value(c.value, x)), tones: cols.map((c) => (c.tone ? toneOf(c.tone, x, when) : null)) };
        });
        const extra = Object.fromEntries(["divide", "more", "empty"].filter((k) => n[k] !== undefined).map((k) => [k, n[k]]));
        return { type: "table", ...kept, columns: n.columns.map((c: { header: string; priority?: "low" | "high" }) => ({ header: c.header, ...(c.priority ? { priority: c.priority } : {}) })), rows, total: list.length, ...extra } as Resolved;
      }
      case "check": {
        const done = n.done ? refValue(n.done, scope, item) : undefined;
        return { type: "check", ...kept, parts: partsOf(n, item), done: typeof done === "boolean" ? done : null };
      }
      case "button": return { type: "button", ...kept, text: n.text };
      case "ask": return { type: "ask", ...kept, parts: partsOf(n, item) };
      case "input": {
        const most = n.most ?? INPUT_MOST[n.for as keyof typeof INPUT_MOST];
        const lines = n.lines ?? (n.for === "ai" ? 1 : 4);
        const start = n.value === undefined ? null : value(n.value, item);
        const text = start === null ? "" : [...String(start.value)].slice(0, most).join("");
        return { type: "input", ...kept, name: n.name, label: n.label, text: lines === 1 ? text.replace(/\s*\n\s*/g, " ") : text, lines, most, for: n.for };
      }
    }
  };
  const inList = new Set<Block>();
  const mark = (node: Block, inside: boolean) => {
    const n = node as Record<string, any>;
    if (inside) inList.add(node);
    for (const c of n.children ?? []) mark(c, inside);
    if (n.item) mark(n.item, inside || ["repeat", "timeline", "table"].includes(node.type));
  };
  mark(view, scope.item !== undefined);
  const openList = scope.keyOf ? firstOpening(view) : undefined;
  return resolve(view, scope.item, true) ?? { type: "col", children: [] };
}

/** The list whose items open with a read: the first repeat, timeline or table whose item (or row) has `tap: "open"`, else the first list. */
export function firstOpening(view: Block): Block | undefined {
  const lists: Block[] = [];
  const visit = (node: Block) => {
    const n = node as Record<string, any>;
    if (["repeat", "timeline", "table"].includes(node.type)) lists.push(node);
    for (const c of n.children ?? []) visit(c);
    if (n.item && !["repeat", "timeline", "table"].includes(node.type)) visit(n.item);
  };
  visit(view);
  const tapped = lists.find((l) => {
    const n = l as Record<string, any>;
    return n.tap === "open" || n.item?.tap === "open" || JSON.stringify(n.item ?? {}).includes('"tap":"open"');
  });
  return tapped ?? lists[0];
}
