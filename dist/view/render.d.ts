import type { Part, Resolved, Value } from "../widget/resolve.ts";
/** How a view is written: the device's language and time zone, the time "now" is, and the addresses and words the client gives. */
export interface ViewOptions {
    /** A BCP 47 tag: the language values are written in and words hyphenated by (the widget's); the page's when left out. */
    lang?: string;
    timeZone?: string;
    /** What today and past are judged against: the result's time, or now. */
    now?: number;
    /**
     * The address of a picture by its id (the connection engine's `/pictures/{id}`); an image without one keeps its place,
     * empty, in a list's item, and takes no room outside one; so does one whose file fails to load before its view is fitted.
     */
    picture?: (id: string) => string | undefined;
    /** The address of one of the app's photos by its id. */
    photo?: (id: string) => string | undefined;
    /** The address of a site's icon by its address or host; none draws its first letter. */
    site?: (address: string) => string | undefined;
    /** The values the device writes: greeting, day, name, ... */
    locals?: Partial<Record<string, string>>;
    /** What another widget on the canvas shows now, by its placement and field. */
    widgetValue?: (placement: number, field: string) => string | undefined;
    /**
     * The client's own words: what a list says of the items it could not show ({n}), the ask strip's button, a text
     * field's button when its text goes into the item's action (the set-aside's verb) and when it asks the AI again, and
     * who "you" are in a chat thread, said with each message of yours.
     */
    words?: {
        more?: string;
        review?: string;
        act?: string;
        again?: string;
        you?: string;
    };
    /** What the person typed in a text field so far, by its name: shown instead of the text it starts with. */
    typed?: Record<string, string>;
    /** Who a one-to-one chat is with, used for each incoming message's accessible name when messages carry no sender. */
    peer?: string;
}
/**
 * How many decimals a number or an amount shows: its own `decimals` exactly (0 to 4, the least and the most the same, so
 * a column of them does not jump), else up to `most`.
 */
export declare const fractionDigits: (v: Pick<Value, "decimals">, most: number) => Intl.NumberFormatOptions;
/**
 * A value written in the device's language: a number with its unit, an amount with its currency; a time as "09:30"
 * today, "Tue 2" within a week, "2 Dec" further, relative as "4h ago"; text as it is; a picture as nothing.
 */
export declare function formatValue(v: Value | null | undefined, options?: ViewOptions): string;
/**
 * The words of a list of parts: fixed words, values, local values and another widget's. A value that is empty takes the
 * separator beside it along (the one before it, or after it when it comes first); fixed words stay otherwise.
 */
export declare function partsText(parts: Part[], options?: ViewOptions): string;
/**
 * The view drawn into `el` (its content replaced), with the elements a list's fit needs marked; the view's root element.
 * An item with a key that is drawn as it was keeps its element, so a list that grows or comes back keeps what it shows.
 */
export declare function renderView(view: Resolved, into: HTMLElement, options?: ViewOptions): HTMLElement;
/**
 * Puts each picture `picture` has an address for into the place a view drawn into `into` keeps for it, and leaves
 * those already in: a client calls it as its pictures arrive, so nothing else of the view is drawn again.
 */
export declare function showPictures(into: HTMLElement, picture: ViewOptions["picture"]): void;
/**
 * Where bars stand, in percent of the chart's height from its foot: the scale spans the smallest value or zero to the
 * largest or zero, and each bar grows from the zero line, up for a value above zero and down for one below it; `from`
 * is where its foot is. With no value below zero the zero line is the foot and a bar is at least 3% tall, so a zero
 * still shows; with one below zero every bar is in proportion, so none crosses the line.
 */
export declare function barScale(nums: number[]): {
    zero: number;
    bars: Array<{
        from: number;
        size: number;
        neg: boolean;
    }>;
};
/** What a tile's header shows beside its view: its words, how fresh it is, its source's mark. */
export interface Header {
    label?: string;
    sub?: string;
    foot?: string;
    /** How fresh it is, in the client's words ("6 min"). */
    fresh?: string;
    /** The source's mark, made by the client. */
    mark?: Element;
}
/**
 * A widget's shell with its view: `.yc-w` (a card in the look, or bare for a text widget), its header (mark, label, sub,
 * a count for what its lists could not show, fresh), its body with the view, its foot; fitted to its box. `into` gets it.
 */
export declare function renderWidget(view: Resolved, into: HTMLElement, header?: Header & {
    bare?: boolean;
}, options?: ViewOptions): HTMLElement;
/**
 * Whether a text runs past its lines: by more than its glyphs may, since big type set tighter than its height (a figure,
 * a display line) reaches a little past its line box without a line more.
 */
export declare function textCut(t: HTMLElement): boolean;
/**
 * Makes a drawn widget (`.yc-w`, or a view's root in a host of a fixed size) fit its box. Fit once the fonts have
 * loaded, and draw again before fitting again: it only takes away. Gives what it could not make right (fitFindings).
 */
export declare function fit(w: HTMLElement, options?: ViewOptions): string[];
/** What a fitted widget still shows wrong, in plain sentences, empty when nothing. */
export declare function fitFindings(w: HTMLElement): string[];
