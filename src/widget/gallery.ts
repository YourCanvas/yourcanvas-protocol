import { FORMAT } from "./format.ts";

/** The most widgets of a list that are read. */
export const MAX_WIDGETS = 200;

/** A widget of the list as read: its id, its file, and where that file stands in its entry's files. */
export interface GalleryFile<F = Record<string, unknown>> {
  id: string;
  /** The index in the entry's `files` of the file chosen. */
  at: number;
  file: F;
}

const isObject = (v: unknown): v is Record<string, any> => typeof v === "object" && v !== null && !Array.isArray(v);
const formatOf = (file: unknown): number | undefined => (isObject(file) && Number.isInteger(file.format) ? (file.format as number) : undefined);

/**
 * The widgets of the list (`index.widgets`, each `{id, files}`), at most MAX_WIDGETS, each id once: of each, the first
 * file of a format this package reads, when it has its entry's id. `newer` counts those with only files of a newer
 * format; `total` the list's entries.
 */
export function filesOf<F = Record<string, unknown>>(index: unknown): { files: GalleryFile<F>[]; newer: number; total: number } {
  const widgets: unknown[] = isObject(index) && Array.isArray(index.widgets) ? index.widgets : [];
  const ids = new Set<string>();
  const files: GalleryFile<F>[] = [];
  let newer = 0;
  for (const entry of widgets.slice(0, MAX_WIDGETS)) {
    if (!isObject(entry) || typeof entry.id !== "string" || !Array.isArray(entry.files) || ids.has(entry.id)) continue;
    ids.add(entry.id);
    const formats = entry.files.map(formatOf);
    const at = formats.findIndex((f) => f !== undefined && f <= FORMAT);
    if (at === -1) {
      if (formats.some((f) => f !== undefined && f > FORMAT)) newer++;
      continue;
    }
    const file = entry.files[at];
    if (isObject(file) && file.id === entry.id) files.push({ id: entry.id, at, file: file as F });
  }
  return { files, newer, total: widgets.length };
}
