import { type Catalog } from "./steps.ts";
import { type Task } from "./tasks.ts";
import { type Block, type Ref } from "./blocks.ts";
import { type TaskSetting } from "./settings.ts";
import { type Resolved, type Scope } from "./resolve.ts";
export { PHOTOS, TONES, UNITS, type Block, type Tone } from "./blocks.ts";
export type { Resolved } from "./resolve.ts";
/** A task's last result, as the assistant engine keeps it: what a tile shows. */
export interface Result {
    task: string;
    run: number;
    at: number;
    markdown: string;
    json?: unknown;
}
/** The header's fixed words and the longest each may be: a label, its context after a dot, a line at the foot. */
export declare const HEADER: {
    readonly label: 30;
    readonly sub: 30;
    readonly foot: 80;
};
export type HeaderPart = keyof typeof HEADER;
/**
 * The read run when an item is opened: an operation of one of the task's accounts, its input fixed values or the item's
 * (`{ "$item": <path> }`); a set-aside's input may take what the person typed in a text field (`{ "$input": <its name> }`).
 */
export interface OpenRead {
    account: string;
    operation: string;
    input?: Record<string, unknown>;
}
/** What opening the widget shows: a view of its own (else its view, with all its list's items), and an item's view after its read. */
export interface Detail {
    view?: Block;
    open?: {
        read: OpenRead;
        view: Block;
    };
}
/**
 * Setting an item aside: the source's action run on one item of the list the tile opens with; the item leaves the list
 * once the action is done, until the values at `back` change. `verb` is the control's words.
 */
export interface Aside {
    verb: string;
    act: OpenRead;
    back: string[];
}
/** The longest a set-aside's verb is, and the most fields that bring an item back. */
export declare const VERB = 24;
export declare const MOST_BACK = 5;
/** A tile as the person or a client gives it. */
export interface Tile {
    /** The task whose last result it shows; null for one that shows fixed words and local values only. */
    task: string | null;
    label?: string;
    sub?: string;
    foot?: string;
    view: Block;
    detail?: Detail;
    /** Setting one of its items aside: an action on the source, from the item. */
    aside?: Aside;
    /** A text widget: the person's own words, drawn without a card, changed with Edit text, never shared. */
    kind?: "text";
    /**
     * The parts turned off (Customise), by their slots' names: resolved out of its trees before they are drawn, kept in
     * them, so each comes back when it is turned on. Left out when none is.
     */
    hidden?: string[];
}
/**
 * What is wrong with a detail by itself, `{ view?, open? }`, in words from `detail` on; undefined when nothing is. `read`
 * names its account (a tile) or its source (a widget file), and the main view has a list whose items it opens.
 */
export declare function detailWrong(detail: unknown, view: Block, context: {
    gallery?: boolean;
    by: "account" | "source";
}): string | undefined;
/**
 * What is wrong with a set-aside by itself, `{ "verb", "act", "back" }`, in words from `aside` on; undefined when nothing
 * is. `act` names its account (a tile) or its source (a widget file), and the view has a list whose items it sets aside.
 */
export declare function asideWrong(aside: unknown, view: Block, detailView: unknown, by: "account" | "source"): string | undefined;
/**
 * What is wrong with a tile's parts turned off (`hidden`), in words from `"hidden"` on; undefined when nothing is: an
 * array of names, each once, each a slot of its view or detail, never every part of its view.
 */
export declare function hiddenWrong(hidden: unknown, view: Block, detail: {
    view?: Block;
    open?: {
        view?: Block;
    };
} | undefined): string | undefined;
/** The text fields whose text the tile's set-aside takes, by name: the most characters each holds and whether it is one line. */
export declare function typedFields(tile: Pick<Tile, "detail" | "aside">): Map<string, {
    most: number;
    oneLine: boolean;
}>;
/** Whether a field's text is plain: no control character, but a line break where the field has more than one line. */
export declare const plainText: (text: string, oneLine: boolean) => boolean;
/**
 * What is wrong with the texts a person typed for a tile's set-aside (`{ <field's name>: <text> }`), in words; undefined
 * when they fit: one text per field the action takes, plain, not empty, within the field's most.
 */
export declare function typedWrong(tile: Pick<Tile, "detail" | "aside">, typed: unknown): string | undefined;
/** The tile `given`, checked by itself: its header, its view and its detail; a refusal in words of what is wrong. */
export declare function parseTile(given: unknown): Tile;
/**
 * What is wrong with the tile against its task, in plain words; undefined when nothing is. With the connection engine's
 * operations at hand, each path is in its step's output and its type fits how it is drawn.
 */
export declare function tileAgainst(tile: Tile, task: Task | undefined, catalog: Catalog | undefined): string | undefined;
/**
 * What a client draws of a tile: its view resolved, and whether opening it shows more: a detail (a view of its own, or a
 * read per item, whose items carry keys), or a list, which opened shows all its items.
 */
export interface Drawn {
    view: Resolved;
    hasDetail: boolean;
}
/** How a tile is resolved: conditions judged at the result's time, a day in the task's time zone; whether an approval waits; the device's values. */
export interface Drawing {
    timeZone?: string;
    approval?: boolean;
    locals?: Scope["locals"];
    now?: number;
    /** The task's settings as they are now: the tile's words take them (`withSettings`). */
    settings?: Record<string, TaskSetting>;
    /** Where an item of the list it opens with stands, by its key: set aside and done (left out), or waiting for its action. */
    aside?: Scope["aside"];
    /**
     * The field that tells the rows of the list it opens with apart (its read's `pages.key`): an item that neither opens
     * nor is set aside is keyed by it, so a client keeps the rows it shows when the list grows.
     */
    key?: string;
}
/**
 * The tile with its task's settings in its words (`settingWords`): its header and every fixed text of its views, each
 * cut to what its place holds. The tile as kept keeps its placeholders.
 */
export declare function withSettings<T extends Pick<Tile, "view" | "detail" | HeaderPart>>(tile: T, settings: Record<string, TaskSetting> | undefined): T;
/**
 * A call's input for one item: its fixed values, the item's at each `$item` (null where the item has none), and the
 * person's typed text at each `$input` (null where none is given).
 */
export declare function inputFor(call: Pick<OpenRead, "input">, item: unknown, typed?: Record<string, string>): Record<string, unknown>;
/** The input of the action that sets `item` aside in `tile`, with what the person typed; undefined for a tile that sets none aside. */
export declare function asideInput(tile: Tile, item: unknown, typed?: Record<string, string>): Record<string, unknown> | undefined;
/** The item's values at its set-aside's `back` fields, in order (null where it has none): what brings it back when they change. */
export declare function asideBack(tile: Tile, item: unknown): unknown[] | undefined;
/** The input of the read that opens `item` in `tile`: its fixed values, and the item's at each `$item`; undefined for a tile that opens no item with a read. */
export declare function openInput(tile: Tile, item: unknown): Record<string, unknown> | undefined;
/**
 * An item's key, for `tile.open` and `tile.aside`: a short hash (FNV-1a, two rounds) of the input that opens it, else of
 * the input that sets it aside, so the same item has the same key from one run to the next.
 */
export declare function itemKey(tile: Tile, item: unknown): string | undefined;
/** The tile as a client draws it from its task's latest result: its view resolved without its parts turned off, its items keyed when an item opens with a read. */
export declare function resolveTile(tile: Tile, result: Result | undefined, drawing?: Drawing): Drawn;
/**
 * The widget opened: its detail's own view, else its view with every item of its lists, resolved as `resolveTile` resolves
 * it; with `most`, the list it opens with shows up to that many items (a read that pages, read further).
 */
export declare function openedView(tile: Tile, result: Result | undefined, drawing?: Drawing, most?: number): Resolved;
/**
 * Where the list a widget opened opens with takes its items (`{ $from, path }` or `{ $result }`): the first list of its
 * detail's view, else of its view, as firstOpening finds it. Undefined without a list.
 */
export declare function openingList(tile: Tile): Ref | undefined;
/**
 * The items of the list the tile opens with, by their keys, in `result`: those keyed on the canvas, then those keyed in
 * the widget opened; empty for a tile whose items have no key.
 */
export declare function keyedItems(tile: Tile, result: Result | undefined): Map<string, unknown>;
/** The item of the opening list whose key is `key`, in the latest result; undefined when it is no longer there. */
export declare function itemOf(tile: Tile, result: Result | undefined, key: string): unknown;
/** An opened item's view: the detail's open view with the item (`$item`) and what its read gave (`$open`). */
export declare function openedItem(tile: Tile, result: Result | undefined, item: unknown, read: unknown, drawing?: Drawing): Resolved | undefined;
