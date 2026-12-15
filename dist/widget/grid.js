import face from "../../contracts/interface.json" with { type: "json" };
export const FORMS = ["wide", "medium", "narrow"];
/** The grid's numbers as the contract names them, all in one: what the constants below are each a part of. */
export const GRID = face.$defs.grid.const;
/** Each form's columns; the rows of every form; the cells of a unit in each form; the most units a widget spans either way. */
export const COLUMNS = GRID.columns;
export const ROWS = GRID.rows;
export const UNIT = GRID.unit;
export const MOST = GRID.most;
export const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** The named sizes, smallest first; each one's columns and rows in each form: its units in cells, no wider than the form. */
export const SIZES = Object.keys(GRID.sizes);
const cellsOf = (form, units) => ({ w: Math.min(units.w * UNIT[form], COLUMNS[form]), h: units.h * UNIT[form] });
export const CELLS = Object.fromEntries(SIZES.map((size) => [size, Object.fromEntries(FORMS.map((form) => [form, cellsOf(form, GRID.sizes[size])]))]));
/** The least and most columns and rows a widget spans in a form. */
export const BOUNDS = (form) => ({ least: UNIT[form], wide: Math.min(MOST * UNIT[form], COLUMNS[form]), high: MOST * UNIT[form] });
/** Where a widget comes in `form` at a named size, square when nobody chose. */
export const defaultSize = (form, size = "square") => CELLS[size][form];
/** The named size that spans `w` by `h` in `form`; undefined for a free size between them. */
export const sizeOf = (form, { w, h }) => SIZES.find((size) => CELLS[size][form].w === w && CELLS[size][form].h === h);
/** The named size nearest to `w` by `h` in `form`: the fewest columns and rows off, and of two as near the larger, so nothing it shows is cut. */
export function nearestSize(form, { w, h }) {
    const off = (size) => Math.abs(CELLS[size][form].w - w) + Math.abs(CELLS[size][form].h - h);
    const area = (size) => CELLS[size][form].w * CELLS[size][form].h;
    return [...SIZES].sort((a, b) => off(a) - off(b) || area(b) - area(a))[0];
}
/** What is wrong with `size` as a named size, in words; undefined when it is one. */
export function sizeWrong(size) {
    return SIZES.includes(size) ? undefined : `"size" is one of ${SIZES.slice(0, -1).join(", ")} or ${SIZES.at(-1)}.`;
}
/** The place `p` in `form` checked: words of what is wrong, undefined when it fits. */
export function wrongPlace(form, p) {
    const { least, wide, high } = BOUNDS(form);
    if (![p.x, p.y, p.w, p.h].every((n) => Number.isInteger(n) && n >= 0))
        return "A place is whole cells: x, y, w and h.";
    if (p.w < least || p.h < least)
        return `A widget on ${form} is at least ${least} by ${least}: one unit.`;
    if (p.w > wide)
        return `A widget on ${form} is at most ${wide} columns wide: ${MOST} units, or the form.`;
    if (p.h > high)
        return `A widget on ${form} is at most ${high} rows high: ${MOST} units.`;
    if (p.x + p.w > COLUMNS[form])
        return `A widget stands inside the ${COLUMNS[form]} columns of ${form}: x + w is at most ${COLUMNS[form]}.`;
    if (p.y + p.h > ROWS)
        return `A widget stands inside the ${ROWS} rows: y + h is at most ${ROWS}.`;
    return undefined;
}
/** The first free spot for a widget of `w` by `h` in `form`, reading from the top left, clear of `taken`; none when the rows run out. */
export function freeSpot(form, w, h, taken) {
    const all = taken;
    for (let y = 0; y + h <= ROWS; y++) {
        for (let x = 0; x + w <= COLUMNS[form]; x++) {
            const p = { x, y, w, h };
            if (!all.some((t) => hit(p, t)))
                return p;
        }
    }
    return undefined;
}
function pushDown(fixed, items) {
    const placed = [...fixed];
    const out = new Map();
    for (const [id, given] of [...items].sort(([a, p], [b, q]) => p.y - q.y || p.x - q.x || a - b)) {
        const p = { ...given };
        for (let on = placed.filter((o) => hit(p, o)); on.length; on = placed.filter((o) => hit(p, o)))
            p.y = Math.max(...on.map((o) => o.y + o.h));
        out.set(id, p);
        placed.push(p);
    }
    return out;
}
/**
 * The layout of `form` with widget `id` at `p`: what it hits moves down, and so on; the rest stays. Gives every widget's
 * place, `id`'s included; a widget pushed past the last row is the caller's to refuse (`fits`).
 */
export function resolve(form, layout, id, p) {
    const at = { ...p };
    const others = [...layout].filter(([other]) => other !== id);
    return new Map([[id, at], ...pushDown([at], others)]);
}
/** Whether every place stays inside the rows. */
export const fits = (layout) => [...layout.values()].every((p) => p.y + p.h <= ROWS);
/**
 * Tidy up: `items` put together without gaps, in reading order, each at the first free spot from the top left at its
 * size. A widget the rows cannot hold stays where it was (the caller refuses with `fits`).
 */
export function tidy(form, items) {
    const placed = [];
    const out = new Map();
    for (const [id, given] of [...items].sort(([a, p], [b, q]) => p.y - q.y || p.x - q.x || a - b)) {
        const p = freeSpot(form, given.w, given.h, placed) ?? given;
        out.set(id, p);
        placed.push(p);
    }
    return out;
}
