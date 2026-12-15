import { type Form } from "./grid.ts";
import { type Catalog, type Listed } from "./steps.ts";
import { type OptionsRead, type SettingDefinition, type SettingValue, type TaskSetting } from "./settings.ts";
import { type ListStep, type TaskStep } from "./tasks.ts";
import { type Block } from "./blocks.ts";
import { FORMAT, READ_FLOOR, WIDGET_FLOOR, widgetFormatOf } from "./format.ts";
import { type InterfaceName } from "../format/interfaces.ts";
export { FORMAT, READ_FLOOR, WIDGET_FLOOR, widgetFormatOf };
/** A source in the connection engine's catalogue (`GET /catalogue`), as a widget's check reads it. */
export interface CatalogueEntry {
    id: string;
    name: string;
    kind: "signed-in" | "open" | "imap";
    implements?: string[];
    countries?: string[];
    operations: Array<{
        id: string;
        title: string;
        effect: "read" | "action";
        sends?: string;
    }>;
    added: boolean;
}
export declare const WIDGET_SCHEMA: any;
/** A question asked once when the widget is added: a source's setting (which feed, which page), never a step's input. */
export type AskKind = "address" | "text";
export interface Ask {
    kind: AskKind;
    label: string;
    sample: Record<string, string>;
}
/**
 * A setting of a widget file: its `default` (one without is given when the widget is added), the value its example and
 * its check read with (`sample`, else the default), and `pick`, the few words a card says while it waits for it.
 */
export interface WidgetSetting extends Omit<SettingDefinition, "from"> {
    /** Format 14: its options read on the person's account of a source its steps read (./settings.ts, OptionsRead). */
    from?: OptionsRead & {
        source: string;
    };
    default?: SettingValue;
    sample?: SettingValue;
    pick?: string;
}
export interface ReadStep {
    id: string;
    source: string;
    operation: string;
    /** Values as they are, settings (`$setting`, `$query`), an earlier step's output, or each's `$item`; never an answer. */
    input?: Record<string, unknown>;
    /** Each an answer: a file never holds a source's setting itself. */
    settings?: Record<string, {
        $ask: string;
        field?: string;
    }>;
    /** Once per text of a list setting, the first `limit`: `{ "$item": "value" }` in its input is the text. */
    each?: {
        $setting: string;
        limit: number;
    };
}
/** A step of a widget file: a read of a source, or a list step on the lists of reads before it (as a task's). */
export type WidgetStep = ReadStep | ListStep;
type Size = {
    w: number;
    h: number;
};
interface Translation {
    name?: string;
    line?: string;
    taskName?: string;
    asks?: Record<string, {
        label: string;
    }>;
    settings?: Record<string, {
        label?: string;
        pick?: string;
        options?: Record<string, {
            label: string;
            hint?: string;
        }>;
    }>;
    tile?: {
        texts?: Record<string, string>;
        label?: string;
        sub?: string;
        foot?: string;
        aside?: string;
    };
    /** The sample in this language's words, the same shape as the English. */
    sample?: Record<string, unknown>;
}
/** A widget file's tile: its header, its view, and what opening it shows; the read that opens an item names a source of its steps. */
export interface FileTile {
    label?: string;
    sub?: string;
    foot?: string;
    view: Block;
    detail?: {
        view?: Block;
        open?: {
            read: {
                source: string;
                operation: string;
                input?: Record<string, unknown>;
            };
            view: Block;
        };
    };
    /** The parts turned off, by their slots' names, as the person shared it; the sample is checked with every part. */
    hidden?: string[];
    /** Setting an item aside: an action of a source its steps read, on the item, as a tile's (./tiles.ts). */
    aside?: {
        verb: string;
        act: {
            source: string;
            operation: string;
            input?: Record<string, unknown>;
        };
        back: string[];
    };
}
export interface WidgetFile {
    /** FORMAT once read; written in the oldest format that holds it (widgetFormatOf). */
    format: number;
    id: string;
    version: number;
    group: string;
    wall: string;
    name: string;
    line: string;
    taskName: string;
    when: {
        rrule: string;
    };
    /** Format 12: slots standing on any source implementing a named interface (e.g. `{ mail: "mail" }`). */
    any?: Record<string, InterfaceName>;
    asks?: Record<string, Ask>;
    settings?: Record<string, WidgetSetting>;
    steps: WidgetStep[];
    tile: FileTile;
    look?: string;
    size?: Partial<Record<Form, Size>>;
    sample: Record<string, unknown>;
    i18n?: Record<string, Translation>;
}
export type { Place } from "./settings.ts";
/** An answer: an address or a short text. */
export type Answer = string;
/** The value of each setting its example and its check read with: its sample, else its default. */
export declare const exampleSettings: (file: Pick<WidgetFile, "settings">) => Record<string, SettingValue>;
/** An address's origin, `https://<host>` without its path, query or a slash at the end: a site's own address, whatever page of it was pasted. */
export declare const originOf: (address: string) => string;
export declare const hostOf: (address: string) => string;
/**
 * The file `given`, checked by itself: its format and schema, its steps as a task's, its tile against those steps, its
 * answers, placeholders, translations and sample. A refusal in words of the first thing wrong.
 */
export declare function parseWidget(original: unknown, now: number): WidgetFile;
/** The operations as the connection engine lists them (`GET /operations`), as a catalog whose accounts are sources. */
export declare function catalogBySource(operations: unknown): Catalog & {
    listed(source: string, id: string): Listed | undefined;
};
/** What a client shows of a widget and the engine derives, never the file: what it reads, how often, and that it uses no AI. */
export interface Derived {
    id: string;
    version: number;
    /**
     * The sources it needs, `places` too when it has a place setting. Each whether it is added and needs a sign-in
     * (`signIn` null where the catalogue does not hold it), and whether its steps were checked `in full` or by name only.
     */
    sources: Array<{
        id: string;
        added: boolean;
        signIn: boolean | null;
        checked: "in full" | "when added";
        any?: InterfaceName;
        matching?: string[];
    }>;
    reads: Array<{
        source: string;
        operation: string;
        title: string | null;
    }>;
    /** Every value a step's input holds as it is (not a setting, not an earlier step's output): what it always sends to that read. */
    fixedInputs: Array<{
        source: string;
        operation: string;
        field: string;
        value: unknown;
    }>;
    often: {
        freq: string;
        interval: number;
    };
    ai: false;
}
/**
 * The rules every widget keeps, wherever it comes from: at most `mostReads` reads, and a refresh gap of at least
 * `leastMinutes` for the kind of each source it reads. `widgetAgainst` refuses a widget that breaks one.
 */
export declare const WIDGET_RULES: {
    readonly mostReads: 5;
    readonly leastMinutes: {
        readonly "signed-in": 15;
        readonly open: 30;
    };
};
/** The shortest gap between two of the next thousand refreshes of `rrule` within ten years, in minutes; Infinity when it runs once. */
export declare function shortestGap(rrule: string, now: number): number;
/**
 * The file against the operations the connection engine lists now, and with the `catalogue` a source not added yet by
 * its reads' names and effects; then WIDGET_RULES. What a client shows of it, derived; a refusal in words otherwise.
 */
export declare function widgetAgainst(file: WidgetFile, operations: unknown, now: number, catalogue?: CatalogueEntry[]): Derived;
/** What the person gives to make a widget from a file. */
export interface Making {
    answers: Record<string, unknown>;
    /** Per setting of the file, its value; one with a default may be left out (its default), one without may not. */
    settings?: Record<string, unknown>;
    /** The person's language, a BCP 47 tag; English when left out. */
    lang?: string;
    /** Per source the steps read, the account (or an open source's connection) to read it with. */
    accounts: Record<string, string>;
    timeZone: string;
}
/**
 * The task and tile a checked file makes with the person's answers, language and accounts, as the engine then saves
 * them. `accounts` and `operations` as the connection engine lists them now; `taken` the tasks' names.
 */
export declare function widgetTask(file: WidgetFile, making: Making, accounts: unknown, operations: unknown, taken: string[], catalogue?: ReadonlyArray<Pick<CatalogueEntry, "id" | "kind" | "implements">>): {
    task: {
        name: string;
        kind: string;
        accounts: string[];
        when: {
            rrule: string;
            timeZone: string;
        };
        what: {
            steps: TaskStep[];
        };
        settings?: Record<string, TaskSetting> | undefined;
    };
    tile: any;
    look: string | undefined;
    size: Partial<Record<Form, Size>> | undefined;
};
/** Every literal text a file holds that a person wrote or a site gave, by where it is: what leaves the machine. */
export declare function literalTexts(file: WidgetFile): Array<{
    at: string;
    text: string;
}>;
