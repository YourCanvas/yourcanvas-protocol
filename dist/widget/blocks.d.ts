import { type Condition } from "./values.ts";
/** The most blocks one view has, counted in its tree (a repeat's item once), and how deep it nests (the root is 1). */
export declare const MAX_BLOCKS = 60;
export declare const MAX_DEPTH = 6;
/** The most items a repeat, a timeline, a table or a thread shows; a chart's points and bars. */
export declare const MAX_ITEMS = 50;
export declare const MAX_POINTS = 60;
export declare const MAX_BARS = 24;
/** The most pictures a row of pictures shows: a post's photos. */
export declare const MAX_PICTURES = 4;
/** The most decimals a number or an amount shows (an energy price per kWh has three). */
export declare const MAX_DECIMALS = 4;
/** The most parts a text has, and the most characters of fixed words in it (all its parts). */
export declare const MAX_PARTS = 24;
export declare const MAX_WORDS = 200;
/** A repeat's own words: what it says under the items it could not show ("{n} more"), and when it has none. */
export declare const MORE_WORDS = 60;
/** A table's columns, a button's verb, an ask strip's words, a slot's name. */
export declare const TABLE_COLUMNS: {
    readonly least: 2;
    readonly most: 6;
};
export declare const BUTTON = 20;
export declare const ASK_TEXT = 60;
export declare const SLOT = 30;
/** A text's lines at most, before the client cuts at a whole word with an ellipsis; a text without lines takes what it needs. */
export declare const MAX_LINES = 8;
/** A text field's name, label and the most characters it takes; what it takes when it says none, by what its text is for. */
export declare const INPUT: {
    readonly name: 20;
    readonly label: 30;
    readonly most: 2000;
};
export declare const INPUT_MOST: {
    readonly action: 1000;
    readonly ai: 200;
};
/** What a text field's text is for: a value in the item's action (the tile's aside), or the person's ask to the task's AI step about the item. */
export declare const INPUT_FOR: readonly ["action", "ai"];
export type InputFor = (typeof INPUT_FOR)[number];
/** The tones a block takes, the first whose condition holds in this order. Nothing in a widget names a colour. */
export declare const TONES: readonly ["bad", "hi", "good", "off"];
export type Tone = (typeof TONES)[number];
/** A text's role: how big and how loud the client draws it. */
export declare const ROLES: readonly ["display", "figure", "head", "title", "body", "meta", "kicker"];
export type Role = (typeof ROLES)[number];
export declare const GAPS: readonly ["none", "xs", "sm", "md", "lg"];
/** What a value is, so the client writes it in the device's language: a time as a moment ("09:30", "Tue") or relative ("4 h"). */
export declare const KINDS: readonly ["text", "number", "amount", "time", "relative", "picture"];
export type FieldKind = (typeof KINDS)[number];
/** The values a client writes from the device that draws it, never from a result. */
export declare const LOCALS: readonly ["greeting", "day", "date", "time", "week", "name", "canvas", "widgets"];
export type Local = (typeof LOCALS)[number];
/** The photos that come with the app, by id: a canvas's wall or an image block shows one of them. */
export declare const PHOTOS: string[];
/** The fixed symbols an icon draws: the client's own drawings. */
export declare const SYMBOLS: readonly ["mail", "chat", "bell", "star", "heart", "alert", "check", "clock", "calendar", "pin", "sun", "cloud", "rain", "snow", "wind", "train", "car", "bike", "home", "money", "cart", "chart", "code", "link", "person", "people", "doc", "photo", "music", "play"];
/**
 * The units a number may have, ECMA-402's names (`Intl.NumberFormat`'s `unit`), so the client writes "11 °C" or "42 %"
 * in the device's language; `percent` takes the value as it is, 42 for 42 %. As contracts/interface.json's `$defs.unit`.
 */
export declare const UNITS: string[];
/** What each kind of value is, as the guide tells an assistant; a new kind needs its line here. */
export declare const KIND_LINES: Record<FieldKind, string>;
/** Where a value is: a fixed run's step and a path in its output, the result (`{ markdown, json }`), the item of a repeat, or what opening an item read. */
export type Ref = {
    $from: string;
    path: string;
} | {
    $result: string;
} | {
    $item: string;
} | {
    $open: string;
};
/**
 * A value bound to the data, and what it is (`as`, text when left out). With `first` or `last` the reference is a list,
 * and the value is that field of its first or last item; `limit` beside `last`, of the last of its first so many.
 */
export type ValueRef = Ref & {
    as?: FieldKind;
    currency?: string | Picked;
    minor?: true;
    unit?: string;
    decimals?: number;
    first?: string;
    last?: string;
    limit?: number;
};
/** A value to test: a reference, or with `first` or `last` that field of the list's first or last item. */
export type Picked = Ref & {
    first?: string;
    last?: string;
    limit?: number;
};
/** How many items a list has, only those that meet `where` when given (`{ field }` alone is equals true). */
export type Count = {
    count: ListRef & {
        where?: Condition;
    };
};
/** Where a list is: as a value's reference, the path to the list. */
export type ListRef = {
    $from: string;
    path: string;
} | {
    $result: string;
} | {
    $item: string;
} | {
    $open: string;
};
/** A value chosen by condition: the first case whose `is` the value at `on` meets, else `otherwise`. */
export interface Cases {
    cases: {
        on: Picked;
        when: Array<{
            is: Condition | Condition[];
            value: string | ValueRef;
        }>;
        otherwise: string | ValueRef;
    };
}
/** A value another widget on the same canvas shows now: its placement, and the `key` of a block of it, `<n>.<key>` in its nth item. */
export interface WidgetValue {
    widget: {
        placement: number;
        field: string;
    };
}
/**
 * A value: fixed words (a text, which a widget file may give placeholders), a number as it is, a value from the data, a
 * count, cases, a local value, or another widget's value (a text's parts only, never in a gallery widget).
 */
export type Binding = string | number | ValueRef | Count | Cases | {
    local: Local;
} | WidgetValue;
/** When a block shows: when the value at `on` meets `is`. */
export interface Shown {
    on: Picked | Count;
    is: Condition | Condition[];
}
/** Whether a message of a thread is yours: a field of it that is true for yours, or a condition on a field of it. */
export type Mine = Ref | {
    on: Ref;
    is: Condition | Condition[];
};
/** A message's several pictures: the list in the message, and the picture of each of its entries. */
export type Album = {
    items: ListRef;
    picture: ValueRef;
};
/** What a tap on a block does: open the widget (or the tapped item, with the detail's read), run its task, or open an address from the data. */
export type Tap = "open" | "run" | {
    link: ValueRef;
};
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
type Kids = {
    children: Block[];
    gap?: (typeof GAPS)[number];
};
type Toned = {
    tone?: Tone | Partial<Record<Tone, Condition>>;
};
type Listing = {
    items: ListRef;
    limit?: number;
};
export type Block = Common & (({
    type: "col";
    align?: "start" | "center" | "end";
} & Kids) | ({
    type: "row";
    align?: "start" | "center" | "end" | "base";
    wrap?: true;
} & Kids) | ({
    type: "grid";
    columns?: 2 | 3 | 4;
} & Kids) | ({
    type: "repeat";
    item: Block;
    fill?: true;
    divide?: true;
    gap?: (typeof GAPS)[number];
    columns?: 2 | 3 | 4;
    more?: string;
    empty?: string;
} & Listing) | ({
    type: "timeline";
    item: Block;
    time: ValueRef;
    fill?: true;
    more?: string;
    empty?: string;
} & Listing) | ({
    type: "thread";
    text: Binding;
    media?: Binding;
    at?: ValueRef;
    sender?: Binding;
    mine?: Mine;
    picture?: ValueRef;
    avatar?: ValueRef;
    pictures?: Album;
    clip?: ValueRef;
    motion?: Binding;
    duration?: Binding;
    link?: ValueRef;
    more?: string;
    empty?: string;
} & Listing) | ({
    type: "text";
    role?: Role;
    value?: Binding;
    parts?: Binding[];
    lines?: number;
} & Toned) | ({
    type: "badge";
    value: Binding;
} & Toned) | ({
    type: "dot";
} & Toned) | {
    type: "delta";
    value: Binding;
    better?: "up" | "down";
    than?: string;
} | ({
    type: "avatar";
    name?: Binding;
    picture?: ValueRef;
    size?: "sm" | "md" | "lg";
} & Toned) | {
    type: "image";
    picture?: ValueRef;
    photo?: string;
    fit?: "square" | "wide" | "fill";
} | ({
    type: "pictures";
    picture: ValueRef;
} & Listing) | ({
    type: "quote";
} & Kids) | {
    type: "icon";
    symbol?: (typeof SYMBOLS)[number];
    site?: Binding;
} | ({
    type: "spark";
    value: Binding;
} & Listing) | ({
    type: "bars";
    value: Binding;
    label?: Binding;
    labels?: true;
    highlight?: "max" | "min" | "last";
} & Toned & Listing) | ({
    type: "meter";
    value: Binding;
    max?: Binding;
    style?: "bar" | "ring";
} & Toned) | ({
    type: "table";
    columns: Array<{
        header: string;
        value: Binding;
        tone?: Partial<Record<Tone, Condition>>;
        priority?: "low" | "high";
    }>;
    divide?: true;
    more?: string;
    empty?: string;
} & Listing) | {
    type: "check";
    value: Binding;
    done?: ValueRef;
} | {
    type: "button";
    text: string;
} | {
    type: "ask";
    value?: Binding;
    parts?: Binding[];
} | {
    type: "input";
    name: string;
    label: string;
    for: InputFor;
    value?: Binding;
    lines?: number;
    most?: number;
});
export type BlockType = Block["type"];
/** Whether words say what the approval says, word by word, whatever their case and spacing. */
export declare const readsAsApproval: (words: string) => boolean;
type Prop = {
    is: "value";
    numeric?: true;
    one?: true;
    item?: true;
} | {
    is: "ref";
    kinds?: readonly FieldKind[];
    item?: true;
} | {
    is: "list";
} | {
    is: "words";
    most: number;
} | {
    is: "enum";
    of: readonly (string | number | boolean)[];
} | {
    is: "int";
    least: number;
    most: number;
} | {
    is: "parts";
} | {
    is: "tone";
} | {
    is: "block";
} | {
    is: "blocks";
} | {
    is: "columns";
} | {
    is: "mine";
} | {
    is: "album";
};
/**
 * Each block's props and the ones it needs, and its line: what it is for, for the guide (./guide.ts). A block in a list
 * (repeat, timeline, table) binds its item with `$item`; a chart binds each point's value with `$item` of its list's items.
 */
export declare const BLOCKS: Record<BlockType, {
    line: string;
    props: Record<string, Prop>;
    needs: string[];
}>;
/** The blocks that hold a list's items, whose props other than `items` bind a value of each item. */
export declare const LISTS: BlockType[];
export declare const dotted: (path: unknown) => boolean;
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
/**
 * What is wrong with `view`, a tree of blocks, by itself, in words that start with where it is (`view`,
 * `view.children[1].item`); undefined when nothing is.
 */
export declare function viewWrong(view: unknown, context?: ViewContext): string | undefined;
/** Every block of a tree with where it is (`view.children[0].item`) and whether it is inside a list's item, the root first. */
export declare function blocksIn(view: Block, at?: string, inItem?: boolean): Array<{
    block: Block;
    at: string;
    inItem: boolean;
}>;
/**
 * Every fixed text of a tree that a person reads, by where it is (`children.0.parts.2`, `item.more`), each a text a
 * translation gives by the same path. Not empty words, nor a slot's name.
 */
export declare function textsOfView(view: Block): Array<[string, string]>;
/** The named parts of trees (a block's `slot`), in the order they come, each once: what Customise makes switches of. */
export declare function slotsIn(...views: Array<Block | undefined>): string[];
/**
 * The blocks a tile's parts turned off take away (its `hidden`, by their slots' names), each with every block in it.
 * The tree itself keeps them, so a part turned off comes back when it is turned on.
 */
export declare function partsOff(view: Block, hidden: readonly string[]): Set<Block>;
/** The text fields of a tree, in order. */
export declare const inputsIn: (view: Block | undefined) => Array<Extract<Block, {
    type: "input";
}>>;
/** Whether a tree acts: a button, an ask strip, or a tap that runs the task. */
export declare const actsIn: (view: Block) => string | undefined;
export {};
