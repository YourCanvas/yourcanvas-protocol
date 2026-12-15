export type Form = "wide" | "medium" | "narrow";
export declare const FORMS: Form[];
export interface Place {
    x: number;
    y: number;
    w: number;
    h: number;
}
export type Places = Record<Form, Place>;
/** The grid's numbers as the contract names them, all in one: what the constants below are each a part of. */
export declare const GRID: Grid;
export interface Grid {
    columns: Record<Form, number>;
    rows: number;
    unit: Record<Form, number>;
    most: number;
    sizes: Record<Size, Cells>;
}
/** A widget's named size, smallest first: small (one unit), wide, tall, square (two by two), large. */
export type Size = "small" | "wide" | "tall" | "square" | "large";
/** How many columns and rows a widget spans, or units a named size is. */
export interface Cells {
    w: number;
    h: number;
}
/** Each form's columns; the rows of every form; the cells of a unit in each form; the most units a widget spans either way. */
export declare const COLUMNS: Record<Form, number>;
export declare const ROWS: number;
export declare const UNIT: Record<Form, number>;
export declare const MOST: number;
export declare const hit: (a: Place, b: Place) => boolean;
/** The named sizes, smallest first; each one's columns and rows in each form: its units in cells, no wider than the form. */
export declare const SIZES: Size[];
export declare const CELLS: Record<Size, Record<Form, Cells>>;
/** The least and most columns and rows a widget spans in a form. */
export declare const BOUNDS: (form: Form) => {
    least: number;
    wide: number;
    high: number;
};
/** Where a widget comes in `form` at a named size, square when nobody chose. */
export declare const defaultSize: (form: Form, size?: Size) => Cells;
/** The named size that spans `w` by `h` in `form`; undefined for a free size between them. */
export declare const sizeOf: (form: Form, { w, h }: Cells) => Size | undefined;
/** The named size nearest to `w` by `h` in `form`: the fewest columns and rows off, and of two as near the larger, so nothing it shows is cut. */
export declare function nearestSize(form: Form, { w, h }: Cells): Size;
/** What is wrong with `size` as a named size, in words; undefined when it is one. */
export declare function sizeWrong(size: unknown): string | undefined;
/** The place `p` in `form` checked: words of what is wrong, undefined when it fits. */
export declare function wrongPlace(form: Form, p: Place): string | undefined;
/** The first free spot for a widget of `w` by `h` in `form`, reading from the top left, clear of `taken`; none when the rows run out. */
export declare function freeSpot(form: Form, w: number, h: number, taken: Place[]): Place | undefined;
/**
 * The layout of `form` with widget `id` at `p`: what it hits moves down, and so on; the rest stays. Gives every widget's
 * place, `id`'s included; a widget pushed past the last row is the caller's to refuse (`fits`).
 */
export declare function resolve(form: Form, layout: Map<number, Place>, id: number, p: Place): Map<number, Place>;
/** Whether every place stays inside the rows. */
export declare const fits: (layout: Map<number, Place>) => boolean;
/**
 * Tidy up: `items` put together without gaps, in reading order, each at the first free spot from the top left at its
 * size. A widget the rows cannot hold stays where it was (the caller refuses with `fits`).
 */
export declare function tidy(form: Form, items: Array<[number, Place]>): Map<number, Place>;
