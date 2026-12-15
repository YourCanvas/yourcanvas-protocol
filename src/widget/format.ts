import { textsOfView, type Block } from "./blocks.ts";

const isObject = (v: unknown): v is Record<string, any> => v !== null && typeof v === "object" && !Array.isArray(v);

/**
 * The format of a widget file this version reads, the newest it knows. A file of a newer format is refused as needing a
 * newer Your Canvas, one older than READ_FLOOR as no longer read.
 */
export const FORMAT = 16;

/** The oldest widget format a widget is written in: the gallery writes none older (widgetFormatOf). */
export const WIDGET_FLOOR = 6;

/**
 * The oldest widget format this version reads. Each format from it on only adds to the one before, so a file of one of
 * them is read as it is, as one of FORMAT; except that from format 11 on a step's input takes no answer, a setting
 * does (a file of an older format that has one is refused).
 */
export const READ_FLOOR = 5;

function firstIn(v: unknown, at: string, found: (o: Record<string, any>) => string | undefined): string | undefined {
  if (Array.isArray(v)) return v.map((x, i) => firstIn(x, `${at}.${i}`, found)).find(Boolean);
  if (!isObject(v)) return undefined;
  const here = found(v);
  return here !== undefined ? `${at}${here}` : Object.entries(v).map(([k, x]) => firstIn(x, `${at}.${k}`, found)).find(Boolean);
}

const CHOICE_BEFORE_7 = 12;

/**
 * What format 7 added, where `file` has it: a read's each (over a list setting) and the text it runs for in its input,
 * a choice of more than 12 options, an address's origin; undefined when it has none.
 */
export function seventh(file: Record<string, any>): string | undefined {
  const steps: unknown[] = Array.isArray(file.steps) ? file.steps : [];
  for (const [i, step] of steps.entries()) {
    if (!isObject(step)) continue;
    if (Object.hasOwn(step, "each")) return `steps.${i}.each`;
    const added = (o: Record<string, any>) => (Object.hasOwn(o, "$item") ? ".$item" : Object.hasOwn(o, "$ask") && o.field === "origin" ? ".field" : undefined);
    const found = firstIn(step.input, `steps.${i}.input`, added) ?? firstIn(step.settings, `steps.${i}.settings`, added);
    if (found) return found;
  }
  const choice = Object.entries(isObject(file.settings) ? file.settings : {}).find(([, s]) => isObject(s) && s.kind === "choice" && Array.isArray(s.options) && s.options.length > CHOICE_BEFORE_7);
  return choice ? `settings.${choice[0]}.options` : undefined;
}

/** What format 8 added, where `file` has it: setting an item aside (`tile.aside`); undefined when it has none. */
export function eighth(file: Record<string, any>): string | undefined {
  return isObject(file.tile) && Object.hasOwn(file.tile, "aside") ? "tile.aside" : undefined;
}

/**
 * What format 9 added, where `file` has it: a list step that carries an outer field under another name ({ field, as }),
 * and a number setting as the days of a condition's before or after; undefined when it has none.
 */
export function ninth(file: Record<string, any>): string | undefined {
  const steps: unknown[] = Array.isArray(file.steps) ? file.steps : [];
  for (const [i, step] of steps.entries()) {
    if (!isObject(step) || !isObject(step.list)) continue;
    const from: unknown[] = Array.isArray(step.list.from) ? step.list.from : [];
    for (const [j, list] of from.entries()) {
      const carry: unknown[] = isObject(list) && Array.isArray(list.carry) ? list.carry : [];
      const k = carry.findIndex(isObject);
      if (k !== -1) return `steps.${i}.list.from.${j}.carry.${k}`;
    }
    const found = firstIn(step.list.where, `steps.${i}.list.where`, (o) => (isObject(o.days) ? ".days" : undefined));
    if (found) return found;
  }
  return undefined;
}

/**
 * What format 10 added, where `file` has it: an amount whose currency is where the data has it, or counted in the
 * currency's smallest unit (`minor`); undefined when it has none. Format 10 also reads a number below 10^11 as a time
 * in seconds, which an amount from the same services needs.
 */
export function tenth(file: Record<string, any>): string | undefined {
  const added = (o: Record<string, any>) => (o.minor === true ? ".minor" : isObject(o.currency) ? ".currency" : undefined);
  return isObject(file.tile) ? firstIn(file.tile, "tile", added) : undefined;
}

const CHOICE_BEFORE_11 = 20;

/**
 * What format 11 added, where `file` has it: a place setting, and a choice of more than 20 options (a task, and a
 * translation's options, held 20 before); undefined when it has none.
 */
export function eleventh(file: Record<string, any>): string | undefined {
  const settings = Object.entries(isObject(file.settings) ? file.settings : {});
  const place = settings.find(([, s]) => isObject(s) && s.kind === "place");
  if (place) return `settings.${place[0]}`;
  const choice = settings.find(([, s]) => isObject(s) && s.kind === "choice" && Array.isArray(s.options) && s.options.length > CHOICE_BEFORE_11);
  return choice ? `settings.${choice[0]}.options` : undefined;
}

/** What format 12 added, where `file` has it: a widget standing on a kind of source (`any`); undefined when it has none. */
export function twelfth(file: Record<string, any>): string | undefined {
  return Object.hasOwn(file, "any") ? "any" : undefined;
}

/** What format 13 added, where `file` has it: a chat thread (a block of type thread) in a view of its tile; undefined when it has none. */
export function thirteenth(file: Record<string, any>): string | undefined {
  return blockIn(file, (type) => type === "thread");
}

/** What format 14 added, where `file` has it: a setting whose options a read of the person's account lists (`from`); undefined when it has none. */
export function fourteenth(file: Record<string, any>): string | undefined {
  const found = Object.entries(isObject(file.settings) ? file.settings : {}).find(([, s]) => isObject(s) && Object.hasOwn(s, "from"));
  return found ? `settings.${found[0]}.from` : undefined;
}

/** What format 15 added, where `file` has it: a row of pictures or a quoted post (a block of type pictures or quote) in a view of its tile; undefined when it has none. */
export function fifteenth(file: Record<string, any>): string | undefined {
  return blockIn(file, (type) => type === "pictures" || type === "quote");
}

/** What format 16 added, where `file` has it: a chat thread with faces, several pictures, a GIF or a video, a clip or a link; undefined when it has none. */
export function sixteenth(file: Record<string, any>): string | undefined {
  return blockIn(file, (type, block) => type === "thread" && THREAD_16.some((k) => Object.hasOwn(block, k)));
}
const THREAD_16 = ["avatar", "pictures", "clip", "motion", "duration", "link"];

function blockIn(file: Record<string, any>, is: (type: unknown, block: Record<string, any>) => boolean): string | undefined {
  const walk = (v: unknown, at: string): string | undefined => {
    if (!isObject(v)) return undefined;
    if (is(v.type, v)) return at;
    const kids: unknown[] = Array.isArray(v.children) ? v.children : [];
    return kids.map((c, i) => walk(c, `${at}.children[${i}]`)).find(Boolean) ?? walk(v.item, `${at}.item`);
  };
  const tile = isObject(file.tile) ? file.tile : {};
  const detail = isObject(tile.detail) ? tile.detail : {};
  return walk(tile.view, "tile.view") ?? walk(detail.view, "tile.detail.view") ?? (isObject(detail.open) ? walk(detail.open.view, "tile.detail.open.view") : undefined);
}

/** What a file of format `stated` has that a later format added, where it is; undefined when it has nothing newer. */
export function laterThan(file: Record<string, any>, stated: number): string | undefined {
  return (stated < 16 ? sixteenth(file) : undefined) ?? (stated < 15 ? fifteenth(file) : undefined) ?? (stated < 14 ? fourteenth(file) : undefined) ?? (stated < 13 ? thirteenth(file) : undefined) ?? (stated < 12 ? twelfth(file) : undefined) ?? (stated < 11 ? eleventh(file) : undefined) ?? (stated < 10 ? tenth(file) : undefined) ?? (stated < 9 ? ninth(file) : undefined) ?? (stated < 8 ? eighth(file) : undefined) ?? (stated < 7 ? seventh(file) : undefined);
}

/**
 * The format a widget file is written in: the oldest that holds it, from WIDGET_FLOOR on, so only a widget that uses
 * something new is kept from the apps that read an older format.
 */
export function widgetFormatOf(file: unknown): number {
  if (!isObject(file)) return WIDGET_FLOOR;
  return sixteenth(file) !== undefined ? 16 : fifteenth(file) !== undefined ? 15 : fourteenth(file) !== undefined ? 14 : thirteenth(file) !== undefined ? 13 : twelfth(file) !== undefined ? 12 : eleventh(file) !== undefined ? 11 : tenth(file) !== undefined ? 10 : ninth(file) !== undefined ? 9 : eighth(file) !== undefined ? 8 : seventh(file) !== undefined ? 7 : WIDGET_FLOOR;
}

/** Every fixed text of a tile's views, by where it is in the tile: `view.children.0.value`, `detail.view.more`. */
export function textsOfTile(tile: { view?: unknown; detail?: { view?: unknown; open?: { view?: unknown } } }): Array<[string, string]> {
  const of = (view: unknown, prefix: string) => (isObject(view) ? textsOfView(view as Block).map(([at, text]) => [`${prefix}.${at}`, text] as [string, string]) : []);
  return [...of(tile.view, "view"), ...of(tile.detail?.view, "detail.view"), ...of(tile.detail?.open?.view, "detail.open.view")];
}
