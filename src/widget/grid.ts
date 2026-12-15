import face from "../../contracts/interface.json" with { type: "json" };

export type Form = "wide" | "medium" | "narrow";
export const FORMS: Form[] = ["wide", "medium", "narrow"];

export interface Place {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Places = Record<Form, Place>;

/** The grid's numbers as the contract names them, all in one: what the constants below are each a part of. */
export const GRID = (face as unknown as { $defs: { grid: { const: Grid } } }).$defs.grid.const;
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
export const COLUMNS = GRID.columns;
export const ROWS = GRID.rows;
export const UNIT = GRID.unit;
export const MOST = GRID.most;

export const hit = (a: Place, b: Place) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** The named sizes, smallest first; each one's columns and rows in each form: its units in cells, no wider than the form. */
export const SIZES = Object.keys(GRID.sizes) as Size[];
const cellsOf = (form: Form, units: Cells): Cells => ({ w: Math.min(units.w * UNIT[form], COLUMNS[form]), h: units.h * UNIT[form] });
export const CELLS: Record<Size, Record<Form, Cells>> = Object.fromEntries(SIZES.map((size) => [size, Object.fromEntries(FORMS.map((form) => [form, cellsOf(form, GRID.sizes[size])]))])) as Record<Size, Record<Form, Cells>>;
/** The least and most columns and rows a widget spans in a form. */
export const BOUNDS = (form: Form) => ({ least: UNIT[form], wide: Math.min(MOST * UNIT[form], COLUMNS[form]), high: MOST * UNIT[form] });

/** Where a widget comes in `form` at a named size, square when nobody chose. */
export const defaultSize = (form: Form, size: Size = "square"): Cells => CELLS[size][form];

/** The named size that spans `w` by `h` in `form`; undefined for a free size between them. */
export const sizeOf = (form: Form, { w, h }: Cells): Size | undefined => SIZES.find((size) => CELLS[size][form].w === w && CELLS[size][form].h === h);

/** The named size nearest to `w` by `h` in `form`: the fewest columns and rows off, and of two as near the larger, so nothing it shows is cut. */
export function nearestSize(form: Form, { w, h }: Cells): Size {
  const off = (size: Size) => Math.abs(CELLS[size][form].w - w) + Math.abs(CELLS[size][form].h - h);
  const area = (size: Size) => CELLS[size][form].w * CELLS[size][form].h;
  return [...SIZES].sort((a, b) => off(a) - off(b) || area(b) - area(a))[0]!;
}

/** What is wrong with `size` as a named size, in words; undefined when it is one. */
export function sizeWrong(size: unknown): string | undefined {
  return SIZES.includes(size as Size) ? undefined : `"size" is one of ${SIZES.slice(0, -1).join(", ")} or ${SIZES.at(-1)}.`;
}

/** The place `p` in `form` checked: words of what is wrong, undefined when it fits. */
export function wrongPlace(form: Form, p: Place): string | undefined {
  const { least, wide, high } = BOUNDS(form);
  if (![p.x, p.y, p.w, p.h].every((n) => Number.isInteger(n) && n >= 0)) return "A place is whole cells: x, y, w and h.";
  if (p.w < least || p.h < least) return `A widget on ${form} is at least ${least} by ${least}: one unit.`;
  if (p.w > wide) return `A widget on ${form} is at most ${wide} columns wide: ${MOST} units, or the form.`;
  if (p.h > high) return `A widget on ${form} is at most ${high} rows high: ${MOST} units.`;
  if (p.x + p.w > COLUMNS[form]) return `A widget stands inside the ${COLUMNS[form]} columns of ${form}: x + w is at most ${COLUMNS[form]}.`;
  if (p.y + p.h > ROWS) return `A widget stands inside the ${ROWS} rows: y + h is at most ${ROWS}.`;
  return undefined;
}

/** The first free spot for a widget of `w` by `h` in `form`, reading from the top left, clear of `taken`; none when the rows run out. */
export function freeSpot(form: Form, w: number, h: number, taken: Place[]): Place | undefined {
  const all = taken;
  for (let y = 0; y + h <= ROWS; y++) {
    for (let x = 0; x + w <= COLUMNS[form]; x++) {
      const p = { x, y, w, h };
      if (!all.some((t) => hit(p, t))) return p;
    }
  }
  return undefined;
}

function pushDown(fixed: Place[], items: Array<[number, Place]>): Map<number, Place> {
  const placed = [...fixed];
  const out = new Map<number, Place>();
  for (const [id, given] of [...items].sort(([a, p], [b, q]) => p.y - q.y || p.x - q.x || a - b)) {
    const p = { ...given };
    for (let on = placed.filter((o) => hit(p, o)); on.length; on = placed.filter((o) => hit(p, o))) p.y = Math.max(...on.map((o) => o.y + o.h));
    out.set(id, p);
    placed.push(p);
  }
  return out;
}

/**
 * The layout of `form` with widget `id` at `p`: what it hits moves down, and so on; the rest stays. Gives every widget's
 * place, `id`'s included; a widget pushed past the last row is the caller's to refuse (`fits`).
 */
export function resolve(form: Form, layout: Map<number, Place>, id: number, p: Place): Map<number, Place> {
  const at = { ...p };
  const others = [...layout].filter(([other]) => other !== id);
  return new Map([[id, at], ...pushDown([at], others)]);
}

/** Whether every place stays inside the rows. */
export const fits = (layout: Map<number, Place>) => [...layout.values()].every((p) => p.y + p.h <= ROWS);

/**
 * Tidy up: `items` put together without gaps, in reading order, each at the first free spot from the top left at its
 * size. A widget the rows cannot hold stays where it was (the caller refuses with `fits`).
 */
export function tidy(form: Form, items: Array<[number, Place]>): Map<number, Place> {
  const placed: Place[] = [];
  const out = new Map<number, Place>();
  for (const [id, given] of [...items].sort(([a, p], [b, q]) => p.y - q.y || p.x - q.x || a - b)) {
    const p = freeSpot(form, given.w, given.h, placed) ?? given;
    out.set(id, p);
    placed.push(p);
  }
  return out;
}
