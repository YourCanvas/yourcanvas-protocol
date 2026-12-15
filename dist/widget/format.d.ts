/**
 * The format of a widget file this version reads, the newest it knows. A file of a newer format is refused as needing a
 * newer Your Canvas, one older than READ_FLOOR as no longer read.
 */
export declare const FORMAT = 16;
/** The oldest widget format a widget is written in: the gallery writes none older (widgetFormatOf). */
export declare const WIDGET_FLOOR = 6;
/**
 * The oldest widget format this version reads. Each format from it on only adds to the one before, so a file of one of
 * them is read as it is, as one of FORMAT; except that from format 11 on a step's input takes no answer, a setting
 * does (a file of an older format that has one is refused).
 */
export declare const READ_FLOOR = 5;
/**
 * What format 7 added, where `file` has it: a read's each (over a list setting) and the text it runs for in its input,
 * a choice of more than 12 options, an address's origin; undefined when it has none.
 */
export declare function seventh(file: Record<string, any>): string | undefined;
/** What format 8 added, where `file` has it: setting an item aside (`tile.aside`); undefined when it has none. */
export declare function eighth(file: Record<string, any>): string | undefined;
/**
 * What format 9 added, where `file` has it: a list step that carries an outer field under another name ({ field, as }),
 * and a number setting as the days of a condition's before or after; undefined when it has none.
 */
export declare function ninth(file: Record<string, any>): string | undefined;
/**
 * What format 10 added, where `file` has it: an amount whose currency is where the data has it, or counted in the
 * currency's smallest unit (`minor`); undefined when it has none. Format 10 also reads a number below 10^11 as a time
 * in seconds, which an amount from the same services needs.
 */
export declare function tenth(file: Record<string, any>): string | undefined;
/**
 * What format 11 added, where `file` has it: a place setting, and a choice of more than 20 options (a task, and a
 * translation's options, held 20 before); undefined when it has none.
 */
export declare function eleventh(file: Record<string, any>): string | undefined;
/** What format 12 added, where `file` has it: a widget standing on a kind of source (`any`); undefined when it has none. */
export declare function twelfth(file: Record<string, any>): string | undefined;
/** What format 13 added, where `file` has it: a chat thread (a block of type thread) in a view of its tile; undefined when it has none. */
export declare function thirteenth(file: Record<string, any>): string | undefined;
/** What format 14 added, where `file` has it: a setting whose options a read of the person's account lists (`from`); undefined when it has none. */
export declare function fourteenth(file: Record<string, any>): string | undefined;
/** What format 15 added, where `file` has it: a row of pictures or a quoted post (a block of type pictures or quote) in a view of its tile; undefined when it has none. */
export declare function fifteenth(file: Record<string, any>): string | undefined;
/** What format 16 added, where `file` has it: a chat thread with faces, several pictures, a GIF or a video, a clip or a link; undefined when it has none. */
export declare function sixteenth(file: Record<string, any>): string | undefined;
/** What a file of format `stated` has that a later format added, where it is; undefined when it has nothing newer. */
export declare function laterThan(file: Record<string, any>, stated: number): string | undefined;
/**
 * The format a widget file is written in: the oldest that holds it, from WIDGET_FLOOR on, so only a widget that uses
 * something new is kept from the apps that read an older format.
 */
export declare function widgetFormatOf(file: unknown): number;
/** Every fixed text of a tile's views, by where it is in the tile: `view.children.0.value`, `detail.view.more`. */
export declare function textsOfTile(tile: {
    view?: unknown;
    detail?: {
        view?: unknown;
        open?: {
            view?: unknown;
        };
    };
}): Array<[string, string]>;
