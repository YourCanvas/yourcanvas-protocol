export declare const MARKS: {
    readonly key: "[key]";
    readonly name: "[name]";
    readonly address: "[address]";
};
export type Mark = keyof typeof MARKS;
/** The marks as they stand in scrubbed text, for a reader that wants to show them apart. */
export declare const MARK_PATTERN: RegExp;
/** The lines of each log a diagnosis holds: its last 200. */
export declare const DIAGNOSIS_LINES = 200;
/** A longer line is cut, so that no line makes the scrub slow. */
export declare const LINE_CHARS = 2000;
/** What feedback may hold: its text in characters, its diagnosis in characters, and the whole request in bytes. */
export declare const FEEDBACK: {
    readonly textChars: 5000;
    readonly diagnosisChars: 60000;
    readonly bodyBytes: number;
};
/**
 * `text` with every key, name and address replaced by `[key]`, `[name]` or `[address]`: what the patterns find, and
 * each of `names` (a device's, a home's, a host's own) wherever it stands. Scrubbing again changes nothing.
 */
export declare function scrub(text: string, { names }?: {
    names?: readonly string[];
}): string;
/** `lines` scrubbed together, so a key across lines goes whole, and the last `count` of them. */
export declare function scrubLines(lines: readonly string[], options?: {
    names?: readonly string[];
}, count?: number): string[];
