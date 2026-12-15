/** The most widgets of a list that are read. */
export declare const MAX_WIDGETS = 200;
/** A widget of the list as read: its id, its file, and where that file stands in its entry's files. */
export interface GalleryFile<F = Record<string, unknown>> {
    id: string;
    /** The index in the entry's `files` of the file chosen. */
    at: number;
    file: F;
}
/**
 * The widgets of the list (`index.widgets`, each `{id, files}`), at most MAX_WIDGETS, each id once: of each, the first
 * file of a format this package reads, when it has its entry's id. `newer` counts those with only files of a newer
 * format; `total` the list's entries.
 */
export declare function filesOf<F = Record<string, unknown>>(index: unknown): {
    files: GalleryFile<F>[];
    newer: number;
    total: number;
};
