import { type Block, type FieldKind, type Local, type Tone } from "./blocks.ts";
/** A text value longer than this is cut: a widget is not a page. */
export declare const MAX_VALUE = 1000;
/** The most items a whole resolved view holds, its lists' together, however its lists nest. */
export declare const MAX_RESOLVED = 400;
/** The most items the list a widget opens with shows when its read pages (Scope.most): a read's most rows. */
export declare const MOST_OPENED = 500;
/**
 * A picture's id, the SHA-256 of its bytes in lower-case hex. The client draws a picture only from such an id, through
 * the connection engine (`GET /pictures/{id}`), so a widget never makes the client load an address.
 */
export declare const PICTURE_ID: RegExp;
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
export type Part = {
    text: string;
} | {
    value: Value | null;
} | {
    local: Local;
} | {
    widget: {
        placement: number;
        field: string;
    };
};
interface Kept {
    slot?: string;
    priority?: "low" | "high";
    grow?: true;
    key?: string;
    /** "open" (the widget, or this item when it has a key), "run" (the task by hand), or the address a link opens. */
    tap?: "open" | "run" | {
        link: string;
    };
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
export type Resolved = Kept & ({
    type: "col";
    children: Resolved[];
    gap?: string;
    align?: string;
} | {
    type: "row";
    children: Resolved[];
    gap?: string;
    align?: string;
    wrap?: true;
} | {
    type: "grid";
    children: Resolved[];
    gap?: string;
    columns?: number;
} | ({
    type: "repeat";
    fill?: true;
    divide?: true;
    gap?: string;
    columns?: number;
    more?: string;
    empty?: string;
} & Listed) | ({
    type: "timeline";
    fill?: true;
    more?: string;
    empty?: string;
} & Listed)
/** The newest messages, oldest first, at most its limit; `total` is how many the list had, the older ones counted. */
 | {
    type: "thread";
    messages: Message[];
    total: number;
    group?: true;
    more?: string;
    empty?: string;
} | {
    type: "text";
    role: string;
    parts: Part[];
    lines?: number;
} | {
    type: "badge";
    parts: Part[];
} | {
    type: "dot";
} | {
    type: "delta";
    value: Value | null;
    better: "up" | "down";
    than?: string;
} | {
    type: "avatar";
    name: Value | null;
    picture: Value | null;
    size: string;
} | {
    type: "image";
    picture?: Value | null;
    photo?: string;
    fit: string;
}
/** The pictures of its list that have one, at most its limit. */
 | {
    type: "pictures";
    pictures: Value[];
} | {
    type: "quote";
    children: Resolved[];
    gap?: string;
} | {
    type: "icon";
    symbol?: string;
    site?: Value | null;
} | {
    type: "spark";
    points: Array<Value | null>;
} | {
    type: "bars";
    bars: Array<{
        value: Value | null;
        label: Value | null;
        tone: Tone | null;
    }>;
    labels?: true;
} | {
    type: "meter";
    value: Value | null;
    max: Value;
    style: "bar" | "ring";
} | {
    type: "table";
    columns: Array<{
        header: string;
        priority?: "low" | "high";
    }>;
    rows: Array<{
        key?: string;
        opens?: boolean;
        aside?: "waiting";
        cells: Array<Value | null>;
        tones: Array<Tone | null>;
    }>;
    total: number;
    divide?: true;
    more?: string;
    empty?: string;
} | {
    type: "check";
    parts: Part[];
    done: boolean | null;
} | {
    type: "button";
    text: string;
} | {
    type: "ask";
    parts: Part[];
}
/** A text field: its name, its label, the text it starts with ("" for none), its lines, the most characters it takes, what its text is for. */
 | {
    type: "input";
    name: string;
    label: string;
    text: string;
    lines: number;
    most: number;
    for: "action" | "ai";
});
/** Where a view's values come from, and how its conditions are judged. */
export interface Scope {
    /** The task's last result as `{ markdown, json }`, a fixed run's step outputs under `json.steps.<id>`; none before a run. */
    result?: {
        markdown?: string;
        json?: unknown;
    };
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
/**
 * The view `view` resolved from `scope`: each binding its value, each list its items, each block whose `when` does not
 * hold left out, cases chosen, tones judged. Never throws on data that does not fit: a value it cannot take is null.
 */
export declare function resolveView(view: Block, scope?: Scope): Resolved;
/** The list whose items open with a read: the first repeat, timeline or table whose item (or row) has `tap: "open"`, else the first list. */
export declare function firstOpening(view: Block): Block | undefined;
export {};
