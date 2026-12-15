/** What a setting is. */
export declare const SETTING_KINDS: readonly ["text", "list", "number", "choice", "toggle", "place"];
export type SettingKind = (typeof SETTING_KINDS)[number];
/** A place as the source places gives it, and the person picked it. */
export interface Place {
    name: string;
    region: string | null;
    country: string | null;
    latitude: number;
    longitude: number;
}
/** A setting's value: a text, a list of texts, a number, a choice's value, on and off, or a place. */
export type SettingValue = string | string[] | number | boolean | Place;
/** The fields of a place a read's input takes (`{ "$setting", "field" }`), and those a tile's words take (`{<name>.name}`). */
export declare const PLACE_FIELDS: readonly ["latitude", "longitude", "name", "region", "country"];
export declare const PLACE_WORDS: readonly ["name", "region", "country"];
/** What each kind of setting is, as the guide tells an assistant; a new kind needs its line here. */
export declare const SETTING_LINES: Record<SettingKind, string>;
/** An option of a choice, or of a list that picks from fixed options: the value it gives, its label, a short line under it. */
export interface SettingOption {
    value: string;
    label: string;
    hint?: string;
}
/**
 * Where a choice's options come from when no file can hold them (widget format 14): a read of the person's own account
 * that lists them (their task lists, calendars, chats). `items` is the dotted path to the list in its output; of each
 * item `value` is what the setting keeps (an id, or the name where the source keys by name), `label` what a person picks
 * it by and `hint` a short line under it. Its input holds only values as they are.
 */
export interface OptionsRead {
    operation: string;
    input?: Record<string, unknown>;
    items: string;
    value: string;
    label: string;
    hint?: string;
}
/** A task's setting's read of its options, on one of the task's accounts. */
export interface SettingFrom extends OptionsRead {
    account: string;
}
/** What a setting is, as a task keeps it in the person's language. */
export interface SettingDefinition {
    kind: SettingKind;
    label: string;
    /** A choice's 2 to MAX_CHOICE options; a list's fixed options (then it picks from them), 2 to 20. */
    options?: SettingOption[];
    /** A choice's options, or a list's, read on the person's account; its own options, if any, come first (a default such as "My Tasks"). */
    from?: SettingFrom;
    /** A number's least and most; a list's most items (20 at most). */
    min?: number;
    max?: number;
}
/** What a setting is, a task's or a widget file's: its read of its options on an account or on a source. */
export type AnySettingDefinition = Omit<SettingDefinition, "from"> & {
    from?: OptionsRead;
};
/** A setting on a task: what it is and its value now. */
export interface TaskSetting extends SettingDefinition {
    value: SettingValue;
}
/** The most settings a task or a widget has; the most items of a list; the most characters of a text and of a list's item. */
export declare const MAX_SETTINGS = 8;
export declare const MAX_LIST = 20;
/** The most options of a choice: a country of the euro area, a time zone's region. */
export declare const MAX_CHOICE = 30;
export declare const MAX_TEXT = 200;
export declare const MAX_ITEM = 100;
/** The most parts of a `$query`, and characters of a fixed part, a prefix, a join or a suffix. */
export declare const MAX_QUERY_PARTS = 20;
export declare const MAX_PART = 200;
/** Names a setting cannot have: a repeat's own count `{n}`, and `{account.<source>}` in words. */
export declare const RESERVED_SETTING_NAMES: readonly string[];
/**
 * What is wrong with a setting's read of its options by itself, at `at` (`settings.list`); `by` is what names where it
 * reads: a task's `account`, a widget file's `source`. Undefined when nothing is.
 */
export declare function settingFromWrong(from: unknown, at: string, by: "account" | "source"): string | undefined;
/** A setting by its name, only one of its own (never an inherited property such as `constructor`). */
export declare const settingOf: <T>(settings: Readonly<Record<string, T>> | undefined, id: unknown) => T | undefined;
/** `{ "$setting": id }`: a setting's value, whole; `{ "$setting": id, "field": "latitude" }` a field of a place's. */
export declare const isSettingRef: (v: unknown) => v is {
    $setting: string;
    field?: string;
};
/** `{ "$query": [...] }`: words built from fixed parts and settings. */
export declare const isQuery: (v: unknown) => v is {
    $query: unknown[];
};
/** A piece of a `$query`: a setting's value with what goes around it, left out when the value is empty. */
export interface QueryPiece {
    setting: string;
    prefix?: string;
    join?: string;
    suffix?: string;
    quote?: boolean;
}
/** Whether a value is empty: an empty text or list. A number, a choice and a toggle never are. */
export declare const isEmptySetting: (v: unknown) => boolean;
/** What is wrong with a setting's value for what it is, as the end of a sentence about it; undefined when it fits. */
export declare function settingValueWrong(def: AnySettingDefinition, value: unknown): string | undefined;
/** What is wrong with what a setting is, its place `at` (`settings.senders`); undefined when nothing is. */
export declare function settingDefinitionWrong(def: AnySettingDefinition, at: string): string | undefined;
/** A list's item with `"`, `\`, `(`, `)`, `{`, `}` and line breaks taken out, between quotes; empty when nothing is left. */
export declare function quotedItem(item: string): string;
/** A `$query`'s words with the values given: its fixed parts and its pieces in order, side by side. */
export declare function queryText(parts: unknown[], value: (id: string) => SettingValue | undefined): string;
/**
 * A task's steps with its settings' values put in, as every check and run reads them; a condition whose setting is
 * empty is left out. A setting that is not there gives nothing: `settingRefsWrong` refuses that first.
 */
export declare function resolveSettings<S>(steps: readonly S[], settings: Readonly<Record<string, {
    value: SettingValue;
}>> | undefined): S[];
/**
 * The settings with a stand-in value for each empty one (a list of one text, a text), so a check sees every condition and
 * piece with a value of its kind, as it will run once the person fills it in: what a check resolves with, never a run.
 */
export declare function probeSettings<T extends {
    kind?: SettingKind;
    value: SettingValue;
}>(settings: Readonly<Record<string, T>> | undefined): Record<string, T> | undefined;
/**
 * What is wrong with the steps' references to settings, in words; undefined when nothing is. A `$setting` may stand in
 * a read's input, a list step's `where` and a read's `each` over a list; a `$query` only in a read's input.
 */
export declare function settingRefsWrong(steps: readonly unknown[], settings: Readonly<Record<string, AnySettingDefinition>> | undefined, at: string): string | undefined;
/**
 * A tile's words with its task's settings in: `{<name>.label}` a choice's option's label, `{<name>}` a text's or a
 * number's value or the value a choice whose options are read keeps, `{<name>.name}` (region, country) a place's. A placeholder that names no such setting stays as it is
 * (a repeat's own `{n}`).
 */
export declare function settingWords(text: string, settings: Readonly<Record<string, TaskSetting>> | undefined): string;
/** The settings a task's steps take, by their names: each once, in the order they come. */
export declare function settingsTaken(steps: readonly unknown[]): string[];
/** What is wrong with a task's settings, by themselves (`at` is where they are); undefined when nothing is. */
export declare function settingsWrong(settings: unknown, at: string): string | undefined;
