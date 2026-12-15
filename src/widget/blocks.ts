import { MAX_CASES } from "./cases.ts";
import { conditionWrong, type Condition } from "./values.ts";
import { CURRENCY } from "./money.ts";

/** The most blocks one view has, counted in its tree (a repeat's item once), and how deep it nests (the root is 1). */
export const MAX_BLOCKS = 60;
export const MAX_DEPTH = 6;
/** The most items a repeat, a timeline, a table or a thread shows; a chart's points and bars. */
export const MAX_ITEMS = 50;
export const MAX_POINTS = 60;
export const MAX_BARS = 24;
/** The most pictures a row of pictures shows: a post's photos. */
export const MAX_PICTURES = 4;
/** The most decimals a number or an amount shows (an energy price per kWh has three). */
export const MAX_DECIMALS = 4;
/** The most parts a text has, and the most characters of fixed words in it (all its parts). */
export const MAX_PARTS = 24;
export const MAX_WORDS = 200;
/** A repeat's own words: what it says under the items it could not show ("{n} more"), and when it has none. */
export const MORE_WORDS = 60;
/** A table's columns, a button's verb, an ask strip's words, a slot's name. */
export const TABLE_COLUMNS = { least: 2, most: 6 } as const;
export const BUTTON = 20;
export const ASK_TEXT = 60;
export const SLOT = 30;
/** A text's lines at most, before the client cuts at a whole word with an ellipsis; a text without lines takes what it needs. */
export const MAX_LINES = 8;
/** A text field's name, label and the most characters it takes; what it takes when it says none, by what its text is for. */
export const INPUT = { name: 20, label: 30, most: 2000 } as const;
export const INPUT_MOST = { action: 1000, ai: 200 } as const;
/** What a text field's text is for: a value in the item's action (the tile's aside), or the person's ask to the task's AI step about the item. */
export const INPUT_FOR = ["action", "ai"] as const;
export type InputFor = (typeof INPUT_FOR)[number];

/** The tones a block takes, the first whose condition holds in this order. Nothing in a widget names a colour. */
export const TONES = ["bad", "hi", "good", "off"] as const;
export type Tone = (typeof TONES)[number];
/** A text's role: how big and how loud the client draws it. */
export const ROLES = ["display", "figure", "head", "title", "body", "meta", "kicker"] as const;
export type Role = (typeof ROLES)[number];
export const GAPS = ["none", "xs", "sm", "md", "lg"] as const;
/** What a value is, so the client writes it in the device's language: a time as a moment ("09:30", "Tue") or relative ("4 h"). */
export const KINDS = ["text", "number", "amount", "time", "relative", "picture"] as const;
export type FieldKind = (typeof KINDS)[number];
/** The values a client writes from the device that draws it, never from a result. */
export const LOCALS = ["greeting", "day", "date", "time", "week", "name", "canvas", "widgets"] as const;
export type Local = (typeof LOCALS)[number];
/** The photos that come with the app, by id: a canvas's wall or an image block shows one of them. */
export const PHOTOS = ["lake-mcdonald", "sea-of-cloud", "city-blue-hour", "misty-forest", "valley-cloud", "denali"];
/** The fixed symbols an icon draws: the client's own drawings. */
export const SYMBOLS = ["mail", "chat", "bell", "star", "heart", "alert", "check", "clock", "calendar", "pin", "sun", "cloud", "rain", "snow",
  "wind", "train", "car", "bike", "home", "money", "cart", "chart", "code", "link", "person", "people", "doc", "photo", "music", "play"] as const;
/**
 * The units a number may have, ECMA-402's names (`Intl.NumberFormat`'s `unit`), so the client writes "11 °C" or "42 %"
 * in the device's language; `percent` takes the value as it is, 42 for 42 %. As contracts/interface.json's `$defs.unit`.
 */
export const UNITS = ["celsius", "fahrenheit", "percent", "degree", "millimeter", "centimeter", "meter", "kilometer", "mile", "meter-per-second",
  "kilometer-per-hour", "mile-per-hour", "liter", "gram", "kilogram", "second", "minute", "hour", "day", "kilobyte", "megabyte", "gigabyte"];

/** What each kind of value is, as the guide tells an assistant; a new kind needs its line here. */
export const KIND_LINES: Record<FieldKind, string> = {
  text: "when left out",
  number: `with "unit": ${UNITS.slice(0, 6).join(", ")}, ...`,
  amount: 'with "currency"',
  time: '"09:30", "Tue", "2 Dec"',
  relative: '"4 h ago"',
  picture: "a picture the read gives",
};

/** Where a value is: a fixed run's step and a path in its output, the result (`{ markdown, json }`), the item of a repeat, or what opening an item read. */
export type Ref = { $from: string; path: string } | { $result: string } | { $item: string } | { $open: string };
/**
 * A value bound to the data, and what it is (`as`, text when left out). With `first` or `last` the reference is a list,
 * and the value is that field of its first or last item; `limit` beside `last`, of the last of its first so many.
 */
export type ValueRef = Ref & { as?: FieldKind; currency?: string | Picked; minor?: true; unit?: string; decimals?: number; first?: string; last?: string; limit?: number };
/** A value to test: a reference, or with `first` or `last` that field of the list's first or last item. */
export type Picked = Ref & { first?: string; last?: string; limit?: number };
/** How many items a list has, only those that meet `where` when given (`{ field }` alone is equals true). */
export type Count = { count: ListRef & { where?: Condition } };
/** Where a list is: as a value's reference, the path to the list. */
export type ListRef = { $from: string; path: string } | { $result: string } | { $item: string } | { $open: string };
/** A value chosen by condition: the first case whose `is` the value at `on` meets, else `otherwise`. */
export interface Cases {
  cases: { on: Picked; when: Array<{ is: Condition | Condition[]; value: string | ValueRef }>; otherwise: string | ValueRef };
}
/** A value another widget on the same canvas shows now: its placement, and the `key` of a block of it, `<n>.<key>` in its nth item. */
export interface WidgetValue {
  widget: { placement: number; field: string };
}
/**
 * A value: fixed words (a text, which a widget file may give placeholders), a number as it is, a value from the data, a
 * count, cases, a local value, or another widget's value (a text's parts only, never in a gallery widget).
 */
export type Binding = string | number | ValueRef | Count | Cases | { local: Local } | WidgetValue;

/** When a block shows: when the value at `on` meets `is`. */
export interface Shown {
  on: Picked | Count;
  is: Condition | Condition[];
}
/** Whether a message of a thread is yours: a field of it that is true for yours, or a condition on a field of it. */
export type Mine = Ref | { on: Ref; is: Condition | Condition[] };
/** A message's several pictures: the list in the message, and the picture of each of its entries. */
export type Album = { items: ListRef; picture: ValueRef };
/** What a tap on a block does: open the widget (or the tapped item, with the detail's read), run its task, or open an address from the data. */
export type Tap = "open" | "run" | { link: ValueRef };

/** The props every block may have. */
export interface Common {
  /** A name for the part this block is, which Customise turns into a switch: "Faces", "Days waiting". */
  slot?: string;
  /** Low drops first when the widget is narrow; high stays longest. */
  priority?: "low" | "high";
  tap?: Tap;
  when?: Shown;
  /** It takes the room left in its row or column. */
  grow?: true;
  /** A short name another widget's text refers to it by: value, label, text. */
  key?: string;
}
type Kids = { children: Block[]; gap?: (typeof GAPS)[number] };
type Toned = { tone?: Tone | Partial<Record<Tone, Condition>> };
type Listing = { items: ListRef; limit?: number };
export type Block = Common & (
  | ({ type: "col"; align?: "start" | "center" | "end" } & Kids)
  | ({ type: "row"; align?: "start" | "center" | "end" | "base"; wrap?: true } & Kids)
  | ({ type: "grid"; columns?: 2 | 3 | 4 } & Kids)
  | ({ type: "repeat"; item: Block; fill?: true; divide?: true; gap?: (typeof GAPS)[number]; columns?: 2 | 3 | 4; more?: string; empty?: string } & Listing)
  | ({ type: "timeline"; item: Block; time: ValueRef; fill?: true; more?: string; empty?: string } & Listing)
  | ({ type: "thread"; text: Binding; media?: Binding; at?: ValueRef; sender?: Binding; mine?: Mine; picture?: ValueRef; avatar?: ValueRef; pictures?: Album; clip?: ValueRef; motion?: Binding; duration?: Binding; link?: ValueRef; more?: string; empty?: string } & Listing)
  | ({ type: "text"; role?: Role; value?: Binding; parts?: Binding[]; lines?: number } & Toned)
  | ({ type: "badge"; value: Binding } & Toned)
  | ({ type: "dot" } & Toned)
  | { type: "delta"; value: Binding; better?: "up" | "down"; than?: string }
  | ({ type: "avatar"; name?: Binding; picture?: ValueRef; size?: "sm" | "md" | "lg" } & Toned)
  | { type: "image"; picture?: ValueRef; photo?: string; fit?: "square" | "wide" | "fill" }
  | ({ type: "pictures"; picture: ValueRef } & Listing)
  | ({ type: "quote" } & Kids)
  | { type: "icon"; symbol?: (typeof SYMBOLS)[number]; site?: Binding }
  | ({ type: "spark"; value: Binding } & Listing)
  | ({ type: "bars"; value: Binding; label?: Binding; labels?: true; highlight?: "max" | "min" | "last" } & Toned & Listing)
  | ({ type: "meter"; value: Binding; max?: Binding; style?: "bar" | "ring" } & Toned)
  | ({ type: "table"; columns: Array<{ header: string; value: Binding; tone?: Partial<Record<Tone, Condition>>; priority?: "low" | "high" }>; divide?: true; more?: string; empty?: string } & Listing)
  | { type: "check"; value: Binding; done?: ValueRef }
  | { type: "button"; text: string }
  | { type: "ask"; value?: Binding; parts?: Binding[] }
  | { type: "input"; name: string; label: string; for: InputFor; value?: Binding; lines?: number; most?: number }
);
export type BlockType = Block["type"];

const APPROVAL_WORDS = new Set(["approve", "approved", "approval", "decline", "declined", "deny", "allow", "allowed", "confirm", "accept", "reject", "authorize", "authorise",
  "goedkeuren", "goedgekeurd", "afkeuren", "toestaan", "bevestigen", "weigeren", "akkoord", "accepteren"]);
/** Whether words say what the approval says, word by word, whatever their case and spacing. */
export const readsAsApproval = (words: string) => words.toLowerCase().split(/[^\p{L}]+/u).some((w) => APPROVAL_WORDS.has(w));

type Prop =
  | { is: "value"; numeric?: true; one?: true; item?: true }
  | { is: "ref"; kinds?: readonly FieldKind[]; item?: true }
  | { is: "list" }
  | { is: "words"; most: number }
  | { is: "enum"; of: readonly (string | number | boolean)[] }
  | { is: "int"; least: number; most: number }
  | { is: "parts" }
  | { is: "tone" }
  | { is: "block" }
  | { is: "blocks" }
  | { is: "columns" }
  | { is: "mine" }
  | { is: "album" };

const GAP: Prop = { is: "enum", of: GAPS };
const LIMIT = (most: number): Prop => ({ is: "int", least: 1, most });
const MORE: Prop = { is: "words", most: MORE_WORDS };
const EMPTY: Prop = { is: "words", most: MORE_WORDS };
const NUMBERS = ["number", "amount"] as const;

/**
 * Each block's props and the ones it needs, and its line: what it is for, for the guide (./guide.ts). A block in a list
 * (repeat, timeline, table) binds its item with `$item`; a chart binds each point's value with `$item` of its list's items.
 */
export const BLOCKS: Record<BlockType, { line: string; props: Record<string, Prop>; needs: string[] }> = {
  col: { line: "Blocks one under the other.", props: { children: { is: "blocks" }, gap: GAP, align: { is: "enum", of: ["start", "center", "end"] } }, needs: ["children"] },
  row: { line: "Blocks side by side; with wrap they go on the next line when there is no room.", props: { children: { is: "blocks" }, gap: GAP, align: { is: "enum", of: ["start", "center", "end", "base"] }, wrap: { is: "enum", of: [true] } }, needs: ["children"] },
  grid: { line: "Blocks in two to four columns, which fold into one when the widget is narrow.", props: { children: { is: "blocks" }, gap: GAP, columns: { is: "enum", of: [2, 3, 4] } }, needs: ["children"] },
  repeat: {
    line: "Its item once per item of a list: as many as fit, the rest counted (\"3 more\"); its empty words when the list has none.",
    props: { items: { is: "list" }, item: { is: "block" }, limit: LIMIT(MAX_ITEMS), fill: { is: "enum", of: [true] }, divide: { is: "enum", of: [true] }, gap: GAP, columns: { is: "enum", of: [2, 3, 4] }, more: MORE, empty: EMPTY },
    needs: ["items", "item"],
  },
  timeline: {
    line: "Moments in order on a rail with each one's time in front: what is past greyed, the next in the accent.",
    props: { items: { is: "list" }, item: { is: "block" }, time: { is: "ref", kinds: ["time"], item: true }, limit: LIMIT(MAX_ITEMS), fill: { is: "enum", of: [true] }, more: MORE, empty: EMPTY },
    needs: ["items", "item", "time"],
  },
  thread: {
    line: "A chat's messages as bubbles, the newest at the bottom: yours on the right, the others' on the left with who sent them (in a group their avatar), a line for each day; media the words for a message with no text or picture (Photo). Its picture or pictures; a GIF or video (motion) plays its clip in place, else shows its still and duration and opens its link. Only in an opened item's view.",
    props: {
      items: { is: "list" }, text: { is: "value", one: true, item: true }, media: { is: "value", one: true, item: true }, at: { is: "ref", kinds: ["time"], item: true }, sender: { is: "value", one: true, item: true }, mine: { is: "mine" },
      picture: { is: "ref", kinds: ["picture"], item: true }, avatar: { is: "ref", kinds: ["picture"], item: true }, pictures: { is: "album" }, clip: { is: "ref", kinds: ["picture"], item: true },
      motion: { is: "value", one: true, item: true }, duration: { is: "value", one: true, item: true }, link: { is: "ref", kinds: ["text"], item: true }, limit: LIMIT(MAX_ITEMS), more: MORE, empty: EMPTY,
    },
    needs: ["items", "text"],
  },
  text: {
    line: "Words in a role (display, figure, head, title, body, meta, kicker): a value, or parts of fixed words and values; lines it may take before it is cut at a word.",
    props: { role: { is: "enum", of: ROLES }, value: { is: "value", one: true }, parts: { is: "parts" }, lines: { is: "int", least: 1, most: MAX_LINES }, tone: { is: "tone" } },
    needs: [],
  },
  badge: { line: "A short value in a quiet chip: a count of days, a version's kind.", props: { value: { is: "value", one: true }, tone: { is: "tone" } }, needs: ["value"] },
  dot: { line: "A dot in its tone: up or down, new.", props: { tone: { is: "tone" } }, needs: [] },
  delta: { line: "How much a number changed, its sign the way it went, with an arrow; good or bad by which way is better.", props: { value: { is: "value", numeric: true, one: true }, better: { is: "enum", of: ["up", "down"] }, than: { is: "words", most: 60 } }, needs: ["value"] },
  avatar: { line: "A face: a picture, or the initials of a name.", props: { name: { is: "value", one: true }, picture: { is: "ref", kinds: ["picture"] }, size: { is: "enum", of: ["sm", "md", "lg"] }, tone: { is: "tone" } }, needs: [] },
  image: { line: "A picture from the data, or one of the app's photos.", props: { picture: { is: "ref", kinds: ["picture"] }, photo: { is: "enum", of: PHOTOS }, fit: { is: "enum", of: ["square", "wide", "fill"] } }, needs: [] },
  pictures: {
    line: "The pictures of a list, up to four: one wide, two side by side, three or four two by two. A post's photos and a video's still.",
    props: { items: { is: "list" }, picture: { is: "ref", kinds: ["picture"], item: true }, limit: LIMIT(MAX_PICTURES) },
    needs: ["items", "picture"],
  },
  quote: { line: "Blocks one under the other in a quiet frame: the post another post quotes.", props: { children: { is: "blocks" }, gap: GAP }, needs: ["children"] },
  icon: { line: "A site's icon by its address, or one of the app's symbols.", props: { symbol: { is: "enum", of: SYMBOLS }, site: { is: "value", one: true } }, needs: [] },
  spark: { line: "A number's line over time, a point per item, scaled by the app.", props: { items: { is: "list" }, value: { is: "value", numeric: true, one: true, item: true }, limit: LIMIT(MAX_POINTS) }, needs: ["items", "value"] },
  bars: {
    line: "Bars to compare, one per item, scaled by the app; with labels under them; the highest, lowest or last one in the accent.",
    props: { items: { is: "list" }, value: { is: "value", numeric: true, one: true, item: true }, label: { is: "value", one: true, item: true }, labels: { is: "enum", of: [true] }, highlight: { is: "enum", of: ["max", "min", "last"] }, tone: { is: "tone" }, limit: LIMIT(MAX_BARS) },
    needs: ["items", "value"],
  },
  meter: { line: "How far along a number is of its most (100 when left out): a bar or a ring.", props: { value: { is: "value", numeric: true, one: true }, max: { is: "value", numeric: true, one: true }, style: { is: "enum", of: ["bar", "ring"] }, tone: { is: "tone" } }, needs: ["value"] },
  table: {
    line: "Rows of two to six columns, each with its header; the last columns fall away when there is no room, low ones first.",
    props: { items: { is: "list" }, columns: { is: "columns" }, limit: LIMIT(MAX_ITEMS), divide: { is: "enum", of: [true] }, more: MORE, empty: EMPTY },
    needs: ["items", "columns"],
  },
  check: { line: "A line to tick off, kept on the device: a shopping list, a to-do.", props: { value: { is: "value", one: true }, done: { is: "ref" } }, needs: ["value"] },
  button: { line: "One button that runs the task by hand; the action it asks for waits for your approval.", props: { text: { is: "words", most: BUTTON } }, needs: ["text"] },
  ask: { line: "The strip shown while the task waits for your approval, its words beside the app's own Review.", props: { value: { is: "value", one: true }, parts: { is: "parts" } }, needs: [] },
  input: {
    line: "A text field in an opened item: for action its text goes into the item's aside action; for ai it asks the AI step again.",
    props: { name: { is: "words", most: INPUT.name }, label: { is: "words", most: INPUT.label }, for: { is: "enum", of: INPUT_FOR }, value: { is: "value", one: true }, lines: { is: "int", least: 1, most: MAX_LINES }, most: { is: "int", least: 1, most: INPUT.most } },
    needs: ["name", "label", "for"],
  },
};
const COMMON = ["type", "slot", "priority", "tap", "when", "grow", "key"];
/** The blocks that hold a list's items, whose props other than `items` bind a value of each item. */
export const LISTS: BlockType[] = ["repeat", "timeline", "table", "spark", "bars", "thread", "pictures"];
const ITEMS_OF: BlockType[] = ["repeat", "timeline", "table"];

const isObject = (v: unknown): v is Record<string, any> => v !== null && typeof v === "object" && !Array.isArray(v);
const list = (words: readonly unknown[]) => words.map((w) => JSON.stringify(w)).join(", ");
const keysAre = (v: Record<string, unknown>, keys: string[]) => Object.keys(v).sort().join(",") === [...keys].sort().join(",");
const DOTTED = /^[^.\s\[\]]+(\.[^.\s\[\]]+)*$/;
export const dotted = (path: unknown) => typeof path === "string" && DOTTED.test(path) && !path.split(".").some((part) => /^\d+$/.test(part));
const KEY = /^[a-z]{1,20}$/;
const WIDGET_FIELD = /^(?:[0-9]\.)?[a-z]{1,20}$/;

/** Where a tree is checked: in a widget file of the gallery (no acting, no other widget's value), with `$open` (an opened item's view) or `$item` at its top. */
export interface ViewContext {
  gallery?: boolean;
  /** `$item` holds at the top: the view of an opened item. */
  item?: boolean;
  /** `$open` holds: the view of what opening an item read. */
  open?: boolean;
  /** Fixed words may hold placeholders, `{place.name}` (a widget file); a repeat's `{n}` is its own. */
  where?: string;
}

const refWords = (item: boolean, open: boolean) =>
  `{ "$from": "<step id>", "path": "<dotted path>" } or { "$result": "<dotted path>" }${item ? ` or { "$item": "<dotted path in the item>" }` : ""}${open ? ` or { "$open": "<dotted path in what opening read>" }` : ""}`;
const VALUE_WORDS = `fixed words, a number, a value { <where it is>, "as"?, "unit"?, "currency"?, "minor"?, "decimals"? }, a count { "count": { <where the list is>, "where"? } }, cases { "cases": { "on", "when", "otherwise" } } or a local value { "local": one of ${list(LOCALS)} }`;

/**
 * What is wrong with `view`, a tree of blocks, by itself, in words that start with where it is (`view`,
 * `view.children[1].item`); undefined when nothing is.
 */
export function viewWrong(view: unknown, context: ViewContext = {}): string | undefined {
  const root = context.where ?? "view";
  let blocks = 0;
  const names = new Set<string>();
  const no = (why: string) => why;
  const words = (v: unknown, most: number, at: string, empty = false): string | undefined =>
    typeof v !== "string" || (!empty && v.trim() === "") || v.length > most || /[\n\r\t]/.test(v) ? `${at} is fixed words on one line, ${empty ? "" : "not empty, "}at most ${most} characters.` : undefined;

  const refWrong = (v: unknown, at: string, inItem: boolean, kinds?: readonly FieldKind[], itemOnly = false): string | undefined => {
    if (!isObject(v)) return `${at} is a value from the data: ${refWords(inItem || !!context.item, !!context.open)}, with "as".`;
    const { as, unit, currency, minor, decimals, first, last, limit, ...ref } = v;
    const item = inItem || !!context.item;
    if (first !== undefined && last !== undefined) return `${at} has "first" and "last": one of them, the field of the list's first or last item.`;
    if (limit !== undefined && (last === undefined || !Number.isInteger(limit) || limit < 1 || limit > MAX_POINTS)) return `${at}.limit goes beside "last", a whole number of 1 to ${MAX_POINTS}: the last of the list's first so many, as a chart with that limit draws them.`;
    if ((first !== undefined && !dotted(first)) || (last !== undefined && !dotted(last))) return `${at}.${first !== undefined ? "first" : "last"} is a dotted path in the list's ${first !== undefined ? "first" : "last"} item, such as price.`;
    if (keysAre(ref, ["$from", "path"])) {
      if (typeof ref.$from !== "string" || !/^[a-z][a-z0-9-]{0,29}$/.test(ref.$from) || !dotted(ref.path)) return `${at} needs a step's id and a dotted path, such as items or data.total.`;
    } else if (keysAre(ref, ["$result"])) {
      if (!dotted(ref.$result)) return `${at} needs a dotted path in the result, such as markdown or json.total.`;
    } else if (keysAre(ref, ["$item"])) {
      if (!item) return `${at} takes "$item", which holds only inside a list's item (a repeat's, a timeline's, a table's, a chart's): ${refWords(false, !!context.open)}.`;
      if (!dotted(ref.$item)) return `${at} needs a dotted path in the item, such as title or from.name.`;
    } else if (keysAre(ref, ["$open"])) {
      if (!context.open) return `${at} takes "$open", which holds only in the view of an opened item (detail.open.view).`;
      if (!dotted(ref.$open)) return `${at} needs a dotted path in what opening read, such as body or comments.`;
    } else return `${at} is ${refWords(item, !!context.open)}, with "as"; nothing else beside it.`;
    if (itemOnly && !keysAre(ref, ["$item"])) return `${at} is a value of each item: { "$item": "<dotted path in the item>", "as"? }.`;
    if (as !== undefined && !(KINDS as readonly unknown[]).includes(as)) return `${at} says what its value is: "as" is one of ${list(KINDS)}.`;
    const kind = (as ?? (kinds?.length === 1 ? kinds[0] : kinds?.[0] ?? "text")) as FieldKind;
    if (kinds && !kinds.includes(kind)) return `${at} is ${kinds.length === 1 ? `a ${kinds[0]}` : `${kinds.slice(0, -1).map((k) => `a ${k}`).join(", ")} or ${kinds.at(-1) === "amount" ? "an amount" : `a ${kinds.at(-1)}`}`}: "as" is ${list(kinds)}.`;
    if (kind === "amount" && isObject(currency)) {
      const wrong = Object.hasOwn(currency, "as") ? `${at}.currency is where the code is, without "as".` : refWrong(currency, `${at}.currency`, inItem, ["text"]);
      if (wrong) return wrong;
    } else if (kind === "amount" && (typeof currency !== "string" || !CURRENCY.test(currency))) return `${at} is an amount: "currency" is its currency's code, such as EUR or USD, or where the data has it, such as { "$item": "currency" }.`;
    if (kind !== "amount" && currency !== undefined) return `${at} has "currency", which only an amount has.`;
    if (minor !== undefined && (minor !== true || kind !== "amount")) return `${at} has "minor", which only an amount has, as true: the data counts the currency's smallest unit (cents).`;
    if (unit !== undefined && kind !== "number") return `${at} has "unit", which only a number has.`;
    if (unit !== undefined && !UNITS.includes(unit)) return `${at} is a number whose "unit" is one of ${list(UNITS)}.`;
    if (decimals !== undefined && kind !== "number" && kind !== "amount") return `${at} has "decimals", which only a number or an amount has.`;
    if (decimals !== undefined && (!Number.isInteger(decimals) || decimals < 0 || decimals > MAX_DECIMALS)) return `${at}.decimals is a whole number of 0 to ${MAX_DECIMALS}: how many decimals it always shows.`;
    return undefined;
  };
  const listWrong = (v: unknown, at: string, inItem: boolean): string | undefined => {
    const item = inItem || !!context.item;
    if (!isObject(v) || !(keysAre(v, ["$from", "path"]) || keysAre(v, ["$result"]) || keysAre(v, ["$item"]) || keysAre(v, ["$open"]))) {
      return `${at} is where the list is: ${refWords(item, !!context.open)}, without "as".`;
    }
    return refWrong(v, at, inItem);
  };
  const countWrong = (v: Record<string, unknown>, at: string, inItem: boolean): string | undefined => {
    if (!keysAre(v, ["count"]) || !isObject(v.count)) return `${at} is a count, always a number: { "count": { <where the list is>, "where"? } }, nothing beside it.`;
    const { where, ...ref } = v.count;
    const wrong = listWrong(ref, `${at}.count`, inItem);
    if (wrong) return wrong;
    if (where === undefined) return undefined;
    if (isObject(where) && keysAre(where, ["field"])) return dotted(where.field) ? undefined : `${at}.count.where has a field that is no dotted path, such as unread.`;
    return conditionWrong(where, `${at}.count.where`);
  };
  const casesWrong = (v: Record<string, unknown>, at: string, inItem: boolean, numeric: boolean): string | undefined => {
    const value = numeric ? `<a number or an amount from the data, or "" for nothing>` : `<fixed words, or a value from the data>`;
    const shape = `{ "cases": { "on": <the value to test: ${refWords(inItem || !!context.item, !!context.open)}>, "when": [{ "is": <a condition on that value>, "value": ${value} }, at most ${MAX_CASES}], "otherwise": ${value} } }`;
    if (!keysAre(v, ["cases"]) || !isObject(v.cases) || !keysAre(v.cases, ["on", "when", "otherwise"])) return `${at} is ${shape}${isObject(v.cases) && !Object.hasOwn(v.cases, "otherwise") ? `; "otherwise" is needed, "" to show nothing` : ""}.`;
    const { on, when, otherwise } = v.cases;
    const onWrong = isObject(on) && Object.hasOwn(on, "as") ? `${at}.cases.on is the value to test, without "as".` : refWrong(on, `${at}.cases.on`, inItem);
    if (onWrong) return onWrong;
    if (!Array.isArray(when) || when.length === 0 || when.length > MAX_CASES) return `${at}.cases.when is a list of 1 to ${MAX_CASES} cases, the first that holds chosen: [{ "is": <a condition>, "value": ${value} }].`;
    const caseValue = (c: unknown, here: string): string | undefined => {
      if (typeof c === "string") {
        if (c.length > MAX_WORDS) return `${here} is fixed words of at most ${MAX_WORDS} characters.`;
        if (numeric && c !== "") return `${here} is ${value}: never words.`;
        return undefined;
      }
      if (isObject(c) && (Object.hasOwn(c, "cases") || Object.hasOwn(c, "count") || Object.hasOwn(c, "local"))) return `${here} is fixed words or a value from the data: no ${Object.keys(c)[0]} inside cases.`;
      return refWrong(c, here, inItem, numeric ? NUMBERS : undefined);
    };
    for (const [i, c] of when.entries()) {
      const here = `${at}.cases.when[${i}]`;
      if (!isObject(c) || !keysAre(c, ["is", "value"])) return `${here} is { "is": <a condition on the value at "on">, "value": ${value} }.`;
      const wrong = conditionWrong(c.is, `${here}.is`, "none") ?? caseValue(c.value, `${here}.value`);
      if (wrong) return wrong;
    }
    return caseValue(otherwise, `${at}.cases.otherwise`);
  };
  const valueWrong = (v: unknown, at: string, inItem: boolean, opts: { numeric?: boolean; part?: boolean } = {}): string | undefined => {
    if (typeof v === "string") return opts.numeric ? `${at} is a number, never words: a number as it is, or one from the data with "as": "number" or "amount".` : v.length > MAX_WORDS || /[\n\r\t]/.test(v) ? `${at} is fixed words on one line, at most ${MAX_WORDS} characters.` : undefined;
    if (typeof v === "number") return Number.isFinite(v) ? undefined : `${at} is a number.`;
    if (!isObject(v)) return `${at} is ${VALUE_WORDS}.`;
    if (Object.hasOwn(v, "count")) return countWrong(v, at, inItem);
    if (Object.hasOwn(v, "cases")) return casesWrong(v, at, inItem, !!opts.numeric);
    if (Object.hasOwn(v, "local")) {
      if (opts.numeric) return `${at} is a number: a local value is words.`;
      return keysAre(v, ["local"]) && (LOCALS as readonly unknown[]).includes(v.local) ? undefined : `${at} is a local value, { "local": one of ${list(LOCALS)} }.`;
    }
    if (Object.hasOwn(v, "widget")) {
      if (!opts.part) return `${at} is another widget's value, which only a text's parts take.`;
      if (context.gallery) return `${at} is another widget's value on your canvas, which a gallery widget cannot know.`;
      const w = v.widget;
      return keysAre(v, ["widget"]) && isObject(w) && keysAre(w, ["placement", "field"]) && Number.isInteger(w.placement) && w.placement >= 1 && typeof w.field === "string" && WIDGET_FIELD.test(w.field)
        ? undefined : `${at} is another widget's value on this canvas, { "widget": { "placement": <its placement's id>, "field": <the key of a block it shows, or <n>.<key> of its nth item> } }.`;
    }
    const wrong = refWrong(v, at, inItem, opts.numeric ? NUMBERS : undefined);
    if (wrong) return wrong;
    if (v.as === "picture") return `${at} is "as": "picture", which only an image's or an avatar's picture is.`;
    return undefined;
  };
  const partsWrong = (v: unknown, at: string, inItem: boolean, most = MAX_WORDS): string | undefined => {
    if (!Array.isArray(v) || v.length === 0 || v.length > MAX_PARTS) return `${at} is a list of 1 to ${MAX_PARTS} parts, each ${VALUE_WORDS}, or another widget's value.`;
    let fixed = 0;
    for (const [i, part] of v.entries()) {
      if (typeof part === "string") {
        if (part === "" || /[\n\r\t]/.test(part)) return `${at}[${i}] is fixed words on one line, not empty.`;
        fixed += part.length;
        continue;
      }
      const wrong = valueWrong(part, `${at}[${i}]`, inItem, { part: true });
      if (wrong) return wrong;
    }
    return fixed > most ? `${at} holds ${fixed} characters of fixed words: at most ${most}.` : undefined;
  };
  const toneWrong = (v: unknown, at: string, inItem: boolean, hasValue: boolean): string | undefined => {
    if (typeof v === "string") return (TONES as readonly string[]).includes(v) ? undefined : `${at} is one of ${list(TONES)}, or { <tone>: <when> }.`;
    const when = inItem ? "a condition on a field of the item" : "a condition on the block's own value, without field";
    if (!isObject(v) || Object.keys(v).length === 0) return `${at} is a tone, one of ${list(TONES)}, or { <tone>: ${when} }.`;
    if (!inItem && !hasValue) return `${at} holds by a condition only inside a list's item (on the item) or on a block with a value of its own: here give a tone as it is, or use "when".`;
    for (const [name, c] of Object.entries(v)) {
      if (!(TONES as readonly string[]).includes(name)) return `${at} has "${name}": a tone is one of ${list(TONES)}.`;
      const wrong = conditionWrong(c, `${at}.${name}`, inItem ? "required" : "none");
      if (wrong) return wrong;
    }
    return undefined;
  };
  const columnsWrong = (v: unknown, at: string): string | undefined => {
    const shape = `{ "header": <its fixed words>, "value": <a value of the item>, "tone"?: { <tone>: <when> }, "priority"? }`;
    if (!Array.isArray(v) || v.length < TABLE_COLUMNS.least || v.length > TABLE_COLUMNS.most) return `${at} is a list of ${TABLE_COLUMNS.least} to ${TABLE_COLUMNS.most} columns, each ${shape}.`;
    for (const [i, c] of v.entries()) {
      const here = `${at}[${i}]`;
      if (!isObject(c) || !Object.hasOwn(c, "header") || !Object.hasOwn(c, "value") || Object.keys(c).some((k) => !["header", "value", "tone", "priority"].includes(k))) return `${here} is ${shape}.`;
      const wrong = words(c.header, SLOT, `${here}.header`) ?? valueWrong(c.value, `${here}.value`, true)
        ?? (c.tone !== undefined ? toneWrong(c.tone, `${here}.tone`, true, true) : undefined)
        ?? (c.priority !== undefined && c.priority !== "low" && c.priority !== "high" ? `${here}.priority is "low" or "high".` : undefined);
      if (wrong) return wrong;
    }
    return undefined;
  };

  const mineWrong = (v: unknown, at: string): string | undefined => {
    const shape = `${at} is whether a message is yours: { "$item": <a field that is true for yours> }, or { "on": { "$item": <a field> }, "is": <a condition on it> }.`;
    if (isObject(v) && keysAre(v, ["$item"])) return dotted(v.$item) ? undefined : shape;
    if (!isObject(v) || !keysAre(v, ["on", "is"]) || !isObject(v.on) || !keysAre(v.on, ["$item"]) || !dotted(v.on.$item)) return shape;
    return conditionWrong(v.is, `${at}.is`, "none");
  };

  const albumWrong = (v: unknown, at: string): string | undefined => {
    if (!isObject(v) || !keysAre(v, ["items", "picture"])) return `${at} is a message's pictures: { "items": { "$item": <the list in the message> }, "picture": { "$item": <the picture in each of its entries> } }.`;
    if (!isObject(v.items) || !keysAre(v.items, ["$item"])) return `${at}.items is the list in the message, { "$item": "<dotted path in the message>" }.`;
    return listWrong(v.items, `${at}.items`, true) ?? refWrong(v.picture, `${at}.picture`, true, ["picture"], true);
  };

  const walk = (node: unknown, at: string, depth: number, inItem: boolean): string | undefined => {
    if (depth > MAX_DEPTH) return no(`${at} nests deeper than ${MAX_DEPTH} blocks: a widget's tree is at most ${MAX_DEPTH} deep.`);
    if (++blocks > MAX_BLOCKS) return no(`${root} has more than ${MAX_BLOCKS} blocks: keep a widget to ${MAX_BLOCKS}.`);
    if (!isObject(node)) return no(`${at} is a block: { "type": one of ${list(Object.keys(BLOCKS))}, ... }.`);
    const type = node.type as BlockType;
    if (!Object.hasOwn(BLOCKS, type)) {
      const html = ["html", "markup", "free", "code", "script", "style"].includes(String(type));
      return no(`${at} is a block of type ${JSON.stringify(type)}, which there is not${html ? ": a widget is data only, never HTML or code" : ""}: "type" is one of ${list(Object.keys(BLOCKS))}.`);
    }
    const spec = BLOCKS[type];
    for (const key of Object.keys(node)) {
      if (COMMON.includes(key) || Object.hasOwn(spec.props, key)) continue;
      const style = ["color", "colour", "background", "size", "font", "width", "height", "style", "class", "css", "html", "px"].includes(key);
      return no(`${at} is a ${type}, which has no "${key}"${style ? ": a widget names roles and tones, never a colour, a size, a font or markup" : `: its props are ${list([...Object.keys(spec.props), ...COMMON.slice(1)])}`}.`);
    }
    for (const need of spec.needs) if (!Object.hasOwn(node, need)) return no(`${at} is a ${type}, which needs "${need}".`);
    if (node.slot !== undefined) {
      const wrong = words(node.slot, SLOT, `${at}.slot`);
      if (wrong) return wrong;
    }
    if (node.priority !== undefined && node.priority !== "low" && node.priority !== "high") return `${at}.priority is "low" (drops first when narrow) or "high" (stays longest).`;
    if (node.grow !== undefined && node.grow !== true) return `${at}.grow is true, or left out.`;
    if (node.key !== undefined && (typeof node.key !== "string" || !KEY.test(node.key))) return `${at}.key is a short name in small letters, such as value or label.`;
    if (node.tap !== undefined) {
      const tap = node.tap;
      if (tap === "run") {
        if (context.gallery) return `${at}.tap runs the task, and a gallery widget only reads.`;
      } else if (tap !== "open") {
        if (!isObject(tap) || !keysAre(tap, ["link"])) return `${at}.tap is "open" (the widget, or the tapped item), "run" (the task, by hand) or { "link": <an address from the data> }.`;
        const wrong = refWrong(tap.link, `${at}.tap.link`, inItem, ["text"]);
        if (wrong) return wrong;
      }
    }
    if (node.when !== undefined) {
      const w = node.when;
      if (!isObject(w) || !keysAre(w, ["on", "is"])) return `${at}.when is { "on": <the value to test: ${refWords(inItem || !!context.item, !!context.open)}, or a count>, "is": <a condition on it> }.`;
      const wrong = (isObject(w.on) && Object.hasOwn(w.on, "count") ? countWrong(w.on, `${at}.when.on`, inItem) : isObject(w.on) && Object.hasOwn(w.on, "as") ? `${at}.when.on is the value to test, without "as".` : refWrong(w.on, `${at}.when.on`, inItem))
        ?? conditionWrong(w.is, `${at}.when.is`, "none");
      if (wrong) return wrong;
    }
    if (type === "input") {
      if (context.gallery) return `${at} is a text field, and a gallery widget only reads: it has none.`;
      if (!context.open) return `${at} is a text field, which goes only in the view of an opened item (detail.open.view): its text is for that one item.`;
      if (typeof node.name !== "string" || !KEY.test(node.name)) return `${at}.name is a short name in small letters, such as reply: the action's input takes the text as { "$input": <name> }.`;
      if (names.has(node.name)) return `${at}.name ${JSON.stringify(node.name)} is the name of another text field too: each has its own.`;
      names.add(node.name);
      if (node.for === "ai" && node.value !== undefined) return `${at} asks the AI step again, and starts empty: "value" is only for a field whose text goes into the action.`;
      const start = node.value;
      if (start !== undefined && typeof start !== "string" && !(isObject(start) && (keysAre(start, ["$item"]) || keysAre(start, ["$open"])))) {
        return `${at}.value is the text it starts with: fixed words, the item's { "$item": <path> } or what opening read, { "$open": <path> }.`;
      }
      if (readsAsApproval(node.label)) return `${at}.label names what to type, never approves: it may not say what the approval says (approve, decline, allow, confirm and the like).`;
    }
    if (type === "thread" && !context.open) return `${at} is a chat thread, which goes only in the view of an opened item (detail.open.view): there it scrolls, the newest message at the bottom.`;
    if (context.gallery && (type === "button" || type === "ask")) return `${at} is a${type === "ask" ? "n ask strip" : " button"}, and a gallery widget only reads: it has no button and no approval strip.`;
    const childItem = inItem || ITEMS_OF.includes(type);
    for (const [key, prop] of Object.entries(spec.props)) {
      if (!Object.hasOwn(node, key)) continue;
      const v = node[key];
      const here = `${at}.${key}`;
      let wrong: string | undefined;
      switch (prop.is) {
        case "value": wrong = valueWrong(v, here, inItem || !!prop.item, { numeric: prop.numeric }); break;
        case "ref": wrong = refWrong(v, here, inItem || !!prop.item, prop.kinds, prop.item && !inItem); break;
        case "list": wrong = listWrong(v, here, inItem); break;
        case "words": wrong = words(v, prop.most, here); break;
        case "enum": wrong = prop.of.includes(v) ? undefined : `${here} is one of ${list(prop.of)}.`; break;
        case "int": wrong = Number.isInteger(v) && v >= prop.least && v <= prop.most ? undefined : `${here} is a whole number from ${prop.least} to ${prop.most}.`; break;
        case "parts": wrong = partsWrong(v, here, inItem, type === "ask" ? ASK_TEXT : MAX_WORDS); break;
        case "tone": wrong = toneWrong(v, here, inItem || type === "bars", Object.hasOwn(node, "value")); break;
        case "columns": wrong = columnsWrong(v, here); break;
        case "mine": wrong = mineWrong(v, here); break;
        case "album": wrong = albumWrong(v, here); break;
        case "block": wrong = walk(v, here, depth + 1, childItem); break;
        case "blocks":
          if (!Array.isArray(v) || v.length === 0) wrong = `${here} is a list of at least one block.`;
          else for (const [i, child] of v.entries()) if ((wrong = walk(child, `${here}[${i}]`, depth + 1, inItem))) break;
          break;
      }
      if (wrong) return wrong;
    }
    if ((type === "text" || type === "ask") && Object.hasOwn(node, "value") && Object.hasOwn(node, "parts")) return `${at} has "value" and "parts": one value, or parts of fixed words and values.`;
    if (type === "text" && !Object.hasOwn(node, "value") && !Object.hasOwn(node, "parts")) return `${at} is a text, which needs "value" or "parts".`;
    if (type === "ask" && typeof node.value === "string" && node.value.length > ASK_TEXT) return `${at}.value is the strip's words, at most ${ASK_TEXT} characters.`;
    if (type === "avatar" && !Object.hasOwn(node, "name") && !Object.hasOwn(node, "picture")) return `${at} is an avatar, which needs "name" (for its initials) or "picture".`;
    if (type === "image" && Object.hasOwn(node, "picture") === Object.hasOwn(node, "photo")) return `${at} is an image: "picture" from the data, or "photo", one of ${list(PHOTOS)}; one of them.`;
    if (type === "icon" && Object.hasOwn(node, "symbol") === Object.hasOwn(node, "site")) return `${at} is an icon: "site", an address or host from the data, or "symbol", one of ${list(SYMBOLS)}; one of them.`;
    if (type === "button") {
      if (context.gallery) return `${at} is a button, and a gallery widget only reads.`;
      if (readsAsApproval(node.text)) return `${at}.text starts the task, never approves: it may not say what the approval says (approve, decline, allow, confirm and the like); you approve on the approval itself.`;
    }
    if (type === "check" && node.done !== undefined && !(isObject(node.done) && Object.hasOwn(node.done, "$item"))) return `${at}.done is whether the item is done, { "$item": "<dotted path>" }; left out, the device keeps it.`;
    if ((type === "spark" || type === "bars") && isObject(node.value) && (Object.hasOwn(node.value, "$from") || Object.hasOwn(node.value, "$result"))) return `${at}.value is each point's value, { "$item": "<dotted path in the item>", "as": "number" }.`;
    if (type === "repeat" && node.columns !== undefined && node.divide) return `${at} has "columns" and "divide": items in columns have no lines between them.`;
    return undefined;
  };
  return walk(view, root, 1, !!context.item);
}

/** Every block of a tree with where it is (`view.children[0].item`) and whether it is inside a list's item, the root first. */
export function blocksIn(view: Block, at = "view", inItem = false): Array<{ block: Block; at: string; inItem: boolean }> {
  const out = [{ block: view, at, inItem }];
  const v = view as Record<string, any>;
  if (Array.isArray(v.children)) v.children.forEach((c: Block, i: number) => out.push(...blocksIn(c, `${at}.children[${i}]`, inItem)));
  if (isObject(v.item)) out.push(...blocksIn(v.item as Block, `${at}.item`, inItem || ITEMS_OF.includes(view.type)));
  return out;
}

/**
 * Every fixed text of a tree that a person reads, by where it is (`children.0.parts.2`, `item.more`), each a text a
 * translation gives by the same path. Not empty words, nor a slot's name.
 */
export function textsOfView(view: Block): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const value = (v: unknown, here: string) => {
    if (typeof v === "string") {
      if (v.trim() !== "") out.push([here, v]);
    } else if (isObject(v) && isObject(v.cases)) {
      (v.cases.when as Array<{ value: unknown }>).forEach((c, i) => value(c.value, `${here}.cases.when.${i}.value`));
      value(v.cases.otherwise, `${here}.cases.otherwise`);
    }
  };
  for (const { block, at } of blocksIn(view, "")) {
    const b = block as Record<string, any>;
    const here = (key: string) => (at ? `${at.replace(/^\./, "").replace(/\[(\d+)\]/g, ".$1")}.${key}` : key);
    for (const [key, prop] of Object.entries(BLOCKS[block.type].props)) {
      if (!Object.hasOwn(b, key) || (block.type === "input" && key === "name")) continue;
      if (prop.is === "value" || prop.is === "words") value(b[key], here(key));
      else if (prop.is === "parts") (b[key] as unknown[]).forEach((p, i) => value(p, `${here(key)}.${i}`));
      else if (prop.is === "columns") (b[key] as Array<{ header: string; value: unknown }>).forEach((c, i) => {
        value(c.header, `${here(key)}.${i}.header`);
        value(c.value, `${here(key)}.${i}.value`);
      });
    }
  }
  return out;
}

/** The named parts of trees (a block's `slot`), in the order they come, each once: what Customise makes switches of. */
export function slotsIn(...views: Array<Block | undefined>): string[] {
  const out: string[] = [];
  for (const view of views) if (view) for (const { block } of blocksIn(view)) if (typeof block.slot === "string" && !out.includes(block.slot)) out.push(block.slot);
  return out;
}

/**
 * The blocks a tile's parts turned off take away (its `hidden`, by their slots' names), each with every block in it.
 * The tree itself keeps them, so a part turned off comes back when it is turned on.
 */
export function partsOff(view: Block, hidden: readonly string[]): Set<Block> {
  const off = new Set<Block>();
  const walk = (node: Block): boolean => {
    const n = node as Record<string, any>;
    let gone = typeof n.slot === "string" && hidden.includes(n.slot);
    if (Array.isArray(n.children)) {
      const kids = (n.children as Block[]).map(walk);
      if (kids.length && kids.every(Boolean)) gone = true;
    }
    if (isObject(n.item) && walk(n.item as Block)) gone = true;
    if (gone) for (const { block } of blocksIn(node)) off.add(block);
    return gone;
  };
  walk(view);
  return off;
}

/** The text fields of a tree, in order. */
export const inputsIn = (view: Block | undefined): Array<Extract<Block, { type: "input" }>> =>
  view ? blocksIn(view).flatMap(({ block }) => (block.type === "input" ? [block] : [])) : [];

/** Whether a tree acts: a button, an ask strip, or a tap that runs the task. */
export const actsIn = (view: Block): string | undefined =>
  blocksIn(view).find(({ block }) => block.type === "button" || block.type === "ask" || block.tap === "run")?.at;
