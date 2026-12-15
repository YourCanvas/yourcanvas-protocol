/**
 * Its name, shown where widgets are listed.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "name".
 */
export type Name = string;
/**
 * What it shows, in one sentence.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "line".
 */
export type Line = string;
/**
 * The name of the task it makes; may hold an answer's placeholders such as {feed.host}, filled in once when it is made, never a setting's.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "taskName".
 */
export type TaskName = string;
/**
 * { "kind": "address", "label", "sample": { "value": <an https address> } }: giving its value, its host and its origin (https://<host>, without a path); { "kind": "text", "label", "sample": { "value" } }: a short text.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "ask".
 */
export type Ask = {
    kind: "address";
    label: Label;
    sample: {
        value: string;
    };
} | {
    kind: "text";
    label: Label;
    sample: {
        value: string;
    };
};
/**
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "label".
 */
export type Label = string;
/**
 * The few words a card says while it waits for this setting: Pick your region.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "pick".
 */
export type Pick = string;
/**
 * What the option gives a step: the same in every language.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "optionValue".
 */
export type OptionValue = string;
/**
 * A short line under an option's label.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "hint".
 */
export type Hint = string;
/**
 * A dotted path to a field: items, data.lists.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "fieldPath".
 */
export type FieldPath = string;
/**
 * A setting's value: a text, a list of texts, a number, an option's value, true or false, or a place.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "settingValue".
 */
export type SettingValue = string | [] | [string] | [string, string] | [string, string, string] | [string, string, string, string] | [string, string, string, string, string] | [string, string, string, string, string, string] | [string, string, string, string, string, string, string] | [string, string, string, string, string, string, string, string] | [string, string, string, string, string, string, string, string, string] | [string, string, string, string, string, string, string, string, string, string] | [string, string, string, string, string, string, string, string, string, string, string] | [string, string, string, string, string, string, string, string, string, string, string, string] | [string, string, string, string, string, string, string, string, string, string, string, string, string] | [string, string, string, string, string, string, string, string, string, string, string, string, string, string] | [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string
] | [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string
] | [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string
] | [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string
] | [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string
] | [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string,
    string
] | number | boolean | {
    name: string;
    region: string | null;
    country: string | null;
    latitude: number;
    longitude: number;
};
/**
 * A read of a source, or a list step on the lists of reads before it: { "id", "list" }.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "step".
 */
export type Step = ListStep | ReadStep;
/**
 * The header's label: what the widget is, in a word or two; may hold placeholders.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "headerLabel".
 */
export type HeaderLabel = string;
/**
 * The label's context, after a dot: a place, a list; may hold placeholders.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "headerSub".
 */
export type HeaderSub = string;
/**
 * A line at the tile's foot; may hold placeholders.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "headerFoot".
 */
export type HeaderFoot = string;
/**
 * A value in the data: a step's output { "$from", "path" }, the item of the list it is in { "$item" }, or what opening an item read { "$open" }; with as, currency (an amount: its code, or where the data has it) and minor (true: in the smallest unit), unit (a number), decimals (a number or an amount: how many it always shows, 0 to 4), and first or last: the field of the first or last item of the list there (with limit beside last, of its first so many).
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "valueRef".
 */
export type ValueRef = {
    $from: StepId;
    path: Path;
    as?: Kind;
    currency?: Currency;
    /**
     * An amount the data counts in its currency's smallest unit (Stripe's 1099 for 10.99 EUR); the app writes it in whole units.
     */
    minor?: true;
    unit?: Unit;
    decimals?: number;
    first?: Path;
    last?: Path;
    limit?: number;
} | {
    $item: Path;
    as?: Kind;
    currency?: Currency;
    /**
     * An amount the data counts in its currency's smallest unit (Stripe's 1099 for 10.99 EUR); the app writes it in whole units.
     */
    minor?: true;
    unit?: Unit;
    decimals?: number;
    first?: Path;
    last?: Path;
    limit?: number;
} | {
    $open: Path;
    as?: Kind;
    currency?: Currency;
    /**
     * An amount the data counts in its currency's smallest unit (Stripe's 1099 for 10.99 EUR); the app writes it in whole units.
     */
    minor?: true;
    unit?: Unit;
    decimals?: number;
    first?: Path;
    last?: Path;
    limit?: number;
};
/**
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "stepId".
 */
export type StepId = string;
/**
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "path".
 */
export type Path = string;
/**
 * What a value is, so the app writes it in the person's language: text when left out.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "kind".
 */
export type Kind = "text" | "number" | "amount" | "time" | "relative" | "picture";
/**
 * An amount's currency: its code, such as EUR, or where the data has it ({ "$item": "currency" }, a step's output, what opening read), in any case.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "currency".
 */
export type Currency = string | {
    $from: StepId;
    path: Path;
    first?: Path;
    last?: Path;
    limit?: number;
} | {
    $item: Path;
    first?: Path;
    last?: Path;
    limit?: number;
} | {
    $open: Path;
    first?: Path;
    last?: Path;
    limit?: number;
};
/**
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "unit".
 */
export type Unit = "celsius" | "fahrenheit" | "percent" | "degree" | "millimeter" | "centimeter" | "meter" | "kilometer" | "mile" | "meter-per-second" | "kilometer-per-hour" | "mile-per-hour" | "liter" | "gram" | "kilogram" | "second" | "minute" | "hour" | "day" | "kilobyte" | "megabyte" | "gigabyte";
/**
 * A short name; not account, which a placeholder uses for an account's name.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "askId".
 */
export type AskId = string;
/**
 * A condition on the value at on, without field; a list means all of them.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "caseIs".
 */
export type CaseIs = Condition | [Condition, ...Condition[]];
/**
 * A value: fixed words (which may hold placeholders), a number as it is, a value from the run's output with what it is, a count, cases, or a local value the app writes from the device.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "binding".
 */
export type Binding = string | number | ValueRef | Count | Cases | {
    local: "greeting" | "day" | "date" | "time" | "week" | "name" | "canvas" | "widgets";
};
/**
 * fixed words ("" shows nothing), or a value in the data
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "caseValue".
 */
export type CaseValue = string | ValueRef;
/**
 * When a tone holds: on a list's item a condition on a field of the item, elsewhere on the block's own value (without field).
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "toneWhen".
 */
export type ToneWhen = Condition;
/**
 * Where a list is: a step's output { "$from", "path" }, a list in the item { "$item" }, or in what opening read { "$open" }.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "listRef".
 */
export type ListRef = {
    $from: StepId;
    path: Path;
} | {
    $item: Path;
} | {
    $open: Path;
};
/**
 * A tone as it is, or { <tone>: <when> }: on a list's item a condition on a field of the item, elsewhere on the block's own value. bad (really wrong), hi (what matters now, in the canvas's accent), good, off (no longer counts); the first that holds. The only colour a widget asks for.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "toneSet".
 */
export type ToneSet = ("bad" | "hi" | "good" | "off") | Tone;
/**
 * A value as it is: a text of at most 500 characters, a number, true, false, null, a list of at most 20 or an object of at most 20 keys of these; no key starts with $.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "literal".
 */
export type Literal = string | (number | boolean | null) | [] | [Literal] | [Literal, Literal] | [Literal, Literal, Literal] | [Literal, Literal, Literal, Literal] | [Literal, Literal, Literal, Literal, Literal] | [Literal, Literal, Literal, Literal, Literal, Literal] | [Literal, Literal, Literal, Literal, Literal, Literal, Literal] | [Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal] | [Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal] | [Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal] | [Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal] | [Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal, Literal] | [
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal
] | [
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal
] | [
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal
] | [
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal
] | [
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal
] | [
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal
] | [
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal
] | [
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal,
    Literal
] | {
    [k: string]: Literal;
};
/**
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "fixedText".
 */
export type FixedText = string;
/**
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "literalKey".
 */
export type LiteralKey = string;
/**
 * One widget as data only, from which an engine makes it again on the sources the connection engine has: the fixed run that reads, its tile (a header and a view, a tree of building blocks bound to the run's output), the questions asked before it starts, a made-up result for the example, and its words in English with other languages under i18n. Never an account, a person's answer, an outcome, a time zone, code, markup or a model's instruction. The engine derives which sources it reads, how often, and that it uses no AI.
 */
export interface AWidgetFileFormat13 {
    /**
     * The format of this file: 16. Format 16 added to the thread block a sender's face (avatar), a message's several pictures, a GIF or a video (motion, duration), the clip that plays in place and the link that opens it. Format 15 added the pictures block (a list's pictures, up to four) and the quote block (blocks in a quiet frame, a quoted post). Format 14 added a setting's options read on the person's own account (`from`): their task lists, calendars or chats, picked by name. Format 13 added the thread block: a chat's messages as bubbles in an opened item's view. Format 12 added `any`: a slot standing on any source implementing a named interface (such as mail). Files of format 5 to 12 are read as they are.
     */
    format: 16;
    /**
     * A fixed name in small letters, the same in every version: weather.
     */
    id: string;
    /**
     * 1, 2, ...: one more with each change.
     */
    version: number;
    /**
     * Where it stands among the others.
     */
    group: "day" | "work" | "follow" | "money" | "travel" | "health";
    /**
     * The photo behind its example, one of those that come with the app.
     */
    wall: "lake-mcdonald" | "sea-of-cloud" | "city-blue-hour" | "misty-forest" | "valley-cloud" | "denali";
    name: Name;
    line: Line;
    taskName: TaskName;
    /**
     * How often it reads: { "rrule": <an RRULE> }, in the person's time zone, which the file never holds.
     */
    when: {
        rrule: string;
    };
    /**
     * Format 12: slots that stand on any source implementing a named interface (such as mail) instead of one named source. Steps, detail.open.read, tile.aside.act and {account.<slot>} name the slot.
     */
    any?: {
        [k: string]: "mail";
    };
    /**
     * The questions asked before it starts, by a short name a step's settings or a text refers to: a source's setting (a feed's address, a status page), which picks the connection it reads and stays as it is once added. A value the person may change later is a setting.
     */
    asks?: {
        [k: string]: Ask;
    };
    /**
     * Its settings, by a short name its steps take them by ({ "$setting" } as a read's input value, a place's with "field", or a read's each over a list, { "$query" } in one, a condition's equals, contains or in in a list step's where): they go onto the task with their values, which the person and the assistant change later. A choice's label, a text, a number, or a place's name, region or country may go into the tile's words ({region.label}, {place.name}), filled in each time the tile is drawn, so they follow a change; never into the task's name.
     */
    settings?: {
        [k: string]: Setting;
    };
    /**
     * @minItems 1
     * @maxItems 10
     */
    steps: [Step] | [Step, Step] | [Step, Step, Step] | [Step, Step, Step, Step] | [Step, Step, Step, Step, Step] | [Step, Step, Step, Step, Step, Step] | [Step, Step, Step, Step, Step, Step, Step] | [Step, Step, Step, Step, Step, Step, Step, Step] | [Step, Step, Step, Step, Step, Step, Step, Step, Step] | [Step, Step, Step, Step, Step, Step, Step, Step, Step, Step];
    tile: Tile;
    /**
     * Its look on a canvas, a short word the client draws: standard when left out.
     */
    look?: string;
    /**
     * Its size per form of the canvas's grid, in columns and rows: from one unit to four in that form, no wider than the form (the grid of contracts/interface.json, $defs.grid); a form left out takes square.
     */
    size?: {
        wide?: Size;
        medium?: Size;
        narrow?: Size;
    };
    sample: Sample;
    /**
     * Per language, by its BCP 47 tag (nl, pt-BR), the words for a person under the same keys as the English: name, line, taskName, asks' labels, settings' labels, picks and options (by their values), the tile's header (label, sub, foot), its views' fixed texts under tile.texts by where they are (view.children.0.value), and the sample in that language's words. A missing one falls back to a shorter tag, then to the English.
     */
    i18n?: {
        [k: string]: Translation;
    };
}
/**
 * A setting the person changes after adding it (Customise) and the assistant proposes to change: text, a list of texts (of fixed options when it has them: picks among them), a number (min to max), a choice of one of 2 to 30 options (or of the items a read lists, from), a toggle, or a place (looked up through the source places: name, region, country, latitude, longitude). default is its value when added (one without is given when the widget is added); sample the value its example is drawn and checked with, else the default (one of them there); pick the few words a card says while it waits for it ("Pick your region").
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "setting".
 */
export interface Setting {
    kind: "text" | "list" | "number" | "choice" | "toggle" | "place";
    label: Label;
    pick?: Pick;
    /**
     * A choice's 2 to 30, a list's 2 to 20; with from, 1 or more, shown before those its read lists.
     *
     * @minItems 1
     * @maxItems 30
     */
    options?: [Option, ...Option[]];
    from?: SettingFrom;
    min?: number;
    max?: number;
    default?: SettingValue;
    sample?: SettingValue;
}
/**
 * An option of a setting: the value it gives, the label a person picks it by, a short line under it.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "option".
 */
export interface Option {
    value: OptionValue;
    label: Label;
    hint?: Hint;
}
/**
 * Format 14: a choice's or a list's options read on the person's own account when the file cannot hold them (their task lists, calendars, chats), instead of options. source and operation a read of a source the steps read; input values as they are; items the dotted path to the list in its output; of each item value what the setting keeps (an id, or the name where the source keys by name), label what a person picks it by, hint a short line under it.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "settingFrom".
 */
export interface SettingFrom {
    source: string;
    operation: string;
    input?: {
        [k: string]: unknown;
    };
    items: FieldPath;
    value: FieldPath;
    label: FieldPath;
    hint?: FieldPath;
}
/**
 * Its tile: a header of fixed words (label, sub, foot) and its view, a tree of building blocks bound to the run's output (the check in src/widget/blocks.ts says each block's props in words); a detail, what opening it shows: a view of its own, and a read run when an item is opened, whose view shows the item ($item) and what the read gave ($open). Never a button, an approval strip or a tap that runs: a gallery widget only reads; it may let the person set an item aside (aside), an action they start and approve as its source's switch says.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "tile".
 */
export interface Tile {
    label?: HeaderLabel;
    sub?: HeaderSub;
    foot?: HeaderFoot;
    view: Block;
    /**
     * The parts turned off, by their slots' names (each a slot of its view or detail; never every part of its view): drawn without them, each a switch to turn on again. Left out when none is.
     *
     * @minItems 1
     * @maxItems 180
     */
    hidden?: [string, ...string[]];
    /**
     * Setting an item aside (format 8): an action of a source the steps read, run on one item of the list the view opens with when the person asks; the item leaves the list once it is done, until the values at back change. Its input values as they are or the item's ({ "$item" }).
     */
    aside?: {
        /**
         * The control's words, such as Archive.
         */
        verb: string;
        act: {
            source: string;
            operation: string;
            input?: {
                [k: string]: {
                    $item: Path;
                } | Literal;
            };
        };
        /**
         * The item's fields whose values, when the source shows others, bring a done item back.
         *
         * @minItems 1
         * @maxItems 5
         */
        back: [Path] | [Path, Path] | [Path, Path, Path] | [Path, Path, Path, Path] | [Path, Path, Path, Path, Path];
    };
    detail?: {
        view?: Block;
        open?: {
            /**
             * The read run when an item is opened: a read of a source the steps read, its input values as they are or the opened item's ({ "$item" }).
             */
            read: {
                source: string;
                operation: string;
                input?: {
                    [k: string]: {
                        $item: Path;
                    } | Literal;
                };
            };
            view: Block;
        };
    };
}
/**
 * A building block: its type and its props, roles and tones, never a colour, a size, a font or markup. Which props each type takes is checked in words (src/widget/blocks.ts, BLOCKS).
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "block".
 */
export interface Block {
    type: "col" | "row" | "grid" | "repeat" | "timeline" | "thread" | "text" | "badge" | "dot" | "delta" | "avatar" | "image" | "pictures" | "quote" | "icon" | "spark" | "bars" | "meter" | "table" | "check";
    slot?: string;
    priority?: "low" | "high";
    tap?: "open" | {
        link: ValueRef;
    };
    when?: {
        on: ValueRef | Count;
        is: CaseIs;
    };
    grow?: true;
    key?: string;
    /**
     * @minItems 1
     * @maxItems 60
     */
    children?: [Block, ...Block[]];
    item?: Block;
    gap?: "none" | "xs" | "sm" | "md" | "lg";
    align?: "start" | "center" | "end" | "base";
    wrap?: true;
    columns?: (2 | 3 | 4) | [
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        }
    ] | [
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        }
    ] | [
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        }
    ] | [
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        }
    ] | [
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        },
        {
            header: string;
            value: Binding;
            tone?: Tone;
            priority?: "low" | "high";
        }
    ];
    items?: ListRef;
    limit?: number;
    fill?: true;
    divide?: true;
    more?: string;
    empty?: string;
    time?: ValueRef;
    role?: "display" | "figure" | "head" | "title" | "body" | "meta" | "kicker";
    value?: Binding;
    /**
     * @minItems 1
     * @maxItems 24
     */
    parts?: [Binding, ...Binding[]];
    lines?: number;
    tone?: ToneSet;
    better?: "up" | "down";
    than?: string;
    name?: Binding;
    picture?: ValueRef;
    size?: "sm" | "md" | "lg";
    photo?: "lake-mcdonald" | "sea-of-cloud" | "city-blue-hour" | "misty-forest" | "valley-cloud" | "denali";
    fit?: "square" | "wide" | "fill";
    symbol?: "mail" | "chat" | "bell" | "star" | "heart" | "alert" | "check" | "clock" | "calendar" | "pin" | "sun" | "cloud" | "rain" | "snow" | "wind" | "train" | "car" | "bike" | "home" | "money" | "cart" | "chart" | "code" | "link" | "person" | "people" | "doc" | "photo" | "music" | "play";
    site?: Binding;
    label?: Binding;
    labels?: true;
    highlight?: "max" | "min" | "last";
    max?: Binding;
    style?: "bar" | "ring";
    done?: ValueRef;
    /**
     * A thread's text of each message; a button's verb, fixed words of at most 20 characters.
     */
    text?: Binding;
    at?: ValueRef;
    sender?: Binding;
    media?: Binding;
    avatar?: ValueRef;
    clip?: ValueRef;
    link?: ValueRef;
    motion?: Binding;
    duration?: Binding;
    /**
     * A thread's message's pictures: the list in the message, and the picture of each of its entries.
     */
    pictures?: {
        items: ListRef;
        picture: ValueRef;
    };
    /**
     * Whether a thread's message is yours: a field of it that is true for yours, or a condition on a field of it.
     */
    mine?: ValueRef | {
        on: ValueRef;
        is: CaseIs;
    };
}
/**
 * How many items a list has, only those that meet where ({ "field" } alone for true); always a number.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "count".
 */
export interface Count {
    count: {
        $from: StepId;
        path: Path;
        where?: Condition;
    } | {
        $item: Path;
        where?: Condition;
    } | {
        $open: Path;
        where?: Condition;
    };
}
/**
 * A test, { "field": "<dotted path in the item>", and exactly one of "equals": <value>, "in": [<values>], "above" or "below": <number>, "contains": "<text>" or [<texts>] (any case; any of them), "matches": "<pattern>" (with "flags"?: "i"), "after" or "before": "now" (with "days"?: <number>), "day": "today" or "tomorrow", "weekday": ["mon" ... "sun"] }; or exactly one of { "all": [<conditions>] }, { "any": [<conditions>] }, { "not": <condition> }. At most 3 levels and 12 tests in one rule. A time is judged when the task runs, a day in the task's time zone.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "condition".
 */
export interface Condition {
    field?: Path;
    equals?: unknown;
    in?: unknown[] | SettingRef;
    above?: number;
    below?: number;
    contains?: string | [string | SettingRef] | [string | SettingRef, string | SettingRef] | [string | SettingRef, string | SettingRef, string | SettingRef] | [string | SettingRef, string | SettingRef, string | SettingRef, string | SettingRef] | [string | SettingRef, string | SettingRef, string | SettingRef, string | SettingRef, string | SettingRef] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | [
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef,
        string | SettingRef
    ] | SettingRef;
    /**
     * A pattern: characters, ., classes [a-z], \d \w \s \b, ^ $, groups, |, * + ? {n,m}; no backreference or lookaround. Case counts unless flags is "i".
     */
    matches?: string;
    flags?: "i";
    after?: "now";
    before?: "now";
    /**
     * Moves now by this many days for after or before; negative for the past. Or a number setting.
     */
    days?: number | SettingRef;
    day?: "today" | "tomorrow";
    /**
     * @minItems 1
     * @maxItems 7
     */
    weekday?: Array<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun">;
    /**
     * @minItems 1
     */
    all?: [Condition, ...Condition[]];
    /**
     * @minItems 1
     */
    any?: [Condition, ...Condition[]];
    not?: Condition;
}
/**
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "settingRef".
 */
export interface SettingRef {
    $setting: AskId;
    /**
     * Of a place's setting, the field the input takes.
     */
    field?: "latitude" | "longitude" | "name" | "region" | "country";
}
/**
 * A value chosen by condition: the first case whose condition the value at on meets, otherwise's when none does.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "cases".
 */
export interface Cases {
    cases: {
        on: ValueRef;
        /**
         * @minItems 1
         * @maxItems 10
         */
        when: [
            {
                is: CaseIs;
                value: CaseValue;
            }
        ] | [
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            }
        ] | [
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            }
        ] | [
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            }
        ] | [
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            }
        ] | [
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            }
        ] | [
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            }
        ] | [
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            }
        ] | [
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            }
        ] | [
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            },
            {
                is: CaseIs;
                value: CaseValue;
            }
        ];
        otherwise: CaseValue;
    };
}
/**
 * Tones by condition, the first that holds: bad (really wrong), hi (what matters now, in the canvas's accent), good, off (no longer counts).
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "tone".
 */
export interface Tone {
    bad?: ToneWhen;
    hi?: ToneWhen;
    good?: ToneWhen;
    off?: ToneWhen;
}
/**
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "size".
 */
export interface Size {
    w: number;
    h: number;
}
/**
 * Made-up output per step, for the example: only the paths the tile's view shows are needed. In English on top; a language's own under i18n.<tag>.sample, the same shape.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "sample".
 */
export interface Sample {
    [k: string]: Literal;
}
/**
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "translation".
 */
export interface Translation {
    name?: Name;
    line?: Line;
    taskName?: TaskName;
    asks?: {
        [k: string]: {
            label: Label;
        };
    };
    settings?: {
        [k: string]: {
            label?: Label;
            pick?: Pick;
            /**
             * Its options translated, by their values.
             */
            options?: {
                [k: string]: {
                    label: Label;
                    hint?: Hint;
                };
            };
        };
    };
    sample?: Sample;
    tile?: {
        label?: HeaderLabel;
        sub?: HeaderSub;
        foot?: HeaderFoot;
        /**
         * The set-aside's verb translated.
         */
        aside?: string;
        /**
         * The views' fixed texts translated, each by where it is in the English (view.children.0.value): a fixed text the English has there.
         */
        texts?: {
            [k: string]: FixedText;
        };
    };
}
/**
 * Words built from fixed words and settings, side by side: a piece { setting, prefix?, join?, suffix?, quote? } is its setting's items joined between its prefix and suffix, left out when the setting is empty; quote takes " \ ( ) { } and line breaks out of each item and puts it between quotes.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "queryRef".
 */
export interface QueryRef {
    /**
     * @minItems 1
     * @maxItems 20
     */
    $query: [
        string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ] | [
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        }),
        (string | {
            setting: AskId;
            prefix?: string;
            join?: string;
            suffix?: string;
            quote?: boolean;
        })
    ];
}
/**
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "askRef".
 */
export interface AskRef {
    $ask: AskId;
    field?: "host" | "origin";
}
/**
 * In a read with each: the text of the list setting it runs for.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "itemRef".
 */
export interface ItemRef {
    $item: "value";
}
/**
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "fromRef".
 */
export interface FromRef {
    $from: StepId;
    path: Path;
}
/**
 * A step that works on lists earlier steps gave, with no AI and no call, always in this order: their items in one list, each tagged with where it came from; those that meet every condition of where; grouped by group, with its totals; ordered by orderBy; the first limit. Its output is { "items": [...] }, and { "totals" } beside them when it has totals and no group.
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "listStep".
 */
export interface ListStep {
    id: StepId;
    list: {
        /**
         * @minItems 1
         * @maxItems 10
         */
        from: [ListFrom] | [ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom];
        /**
         * Conditions that all hold for an item it keeps. A condition's equals, contains or in (whole, or a value of it), in the list or under its not, may be a setting { "$setting" }: put in before every run, the condition left out while the setting is empty.
         *
         * @minItems 1
         * @maxItems 4
         */
        where?: [Condition] | [Condition, Condition] | [Condition, Condition, Condition] | [Condition, Condition, Condition, Condition];
        /**
         * { "by": "<field>", "per"?: "day" }: one item per value of the field (per day of a time, in the task's time zone, as YYYY-MM-DD), { "key", <each total> }, in the order they first come.
         */
        group?: {
            by: Path;
            per?: "day";
        };
        /**
         * { "<name>": { "sum" | "average" | "min" | "max": "<field>" } or { "count": true } }: per group, or without group over all the items it keeps, as { "items", "totals" }.
         */
        totals?: {
            [k: string]: Total;
        };
        orderBy?: {
            field: Path;
            dir: "asc" | "desc";
        };
        limit: number;
    };
}
/**
 * { "$from": "<an earlier step's id>", "items": "<dotted path to its list>", "tag"?: { "<field>": "<words>" }, "carry"?: ["<field of an outer item>"] }
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "listFrom".
 */
export interface ListFrom {
    $from: StepId;
    /**
     * Where the list is, as a dotted path; a part that is a list goes into each of its items: years.holidays.regions is every region of every holiday of every year.
     */
    items: Path;
    /**
     * { "<field>": "<words>" }: each item of this list gets this field with these words, to say where it came from, such as { "source": "FD" }.
     */
    tag?: {
        [k: string]: string;
    };
    /**
     * Fields of the outer items that each item takes, the nearest first; an item's own field wins. { "field", "as" } keeps it under a new name.
     *
     * @minItems 1
     * @maxItems 5
     */
    carry?: [
        string | {
            field: string;
            as: string;
        }
    ] | [
        (string | {
            field: string;
            as: string;
        }),
        (string | {
            field: string;
            as: string;
        })
    ] | [
        (string | {
            field: string;
            as: string;
        }),
        (string | {
            field: string;
            as: string;
        }),
        (string | {
            field: string;
            as: string;
        })
    ] | [
        (string | {
            field: string;
            as: string;
        }),
        (string | {
            field: string;
            as: string;
        }),
        (string | {
            field: string;
            as: string;
        }),
        (string | {
            field: string;
            as: string;
        })
    ] | [
        (string | {
            field: string;
            as: string;
        }),
        (string | {
            field: string;
            as: string;
        }),
        (string | {
            field: string;
            as: string;
        }),
        (string | {
            field: string;
            as: string;
        }),
        (string | {
            field: string;
            as: string;
        })
    ];
}
/**
 * one of { "sum": "<field>" }, { "average": "<field>" }, { "min": "<field>" }, { "max": "<field>" } (of numbers; min and max of times too) or { "count": true }
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "total".
 */
export interface Total {
    sum?: Path;
    average?: Path;
    min?: Path;
    max?: Path;
    count?: true;
}
/**
 * One read: the source and its read by their ids, never a digest or an account. A value of its input is as it is, a setting ({ "$setting" }, { "$query" }) or an earlier step's output ({ "$from", "path" }); a source with settings (a feed's address) takes them here, each an answer, so a file never brings a setting the person did not give. With each it reads once per text of a list setting, { "$item": "value" } in its input that text; its output is a list of { item, output }, which a list step takes (items "output.<path>" for the lists in the outputs, "output" for each output whole, carry ["item"] for the text).
 *
 * This interface was referenced by `AWidgetFileFormat13`'s JSON-Schema
 * via the `definition` "readStep".
 */
export interface ReadStep {
    id: StepId;
    source: string;
    operation: string;
    input?: {
        /**
         * an earlier step's output { "$from", "path" }, a setting { "$setting", "field"? }, words built from settings { "$query": [...] }, the text each runs for { "$item": "value" }, or a value as it is: a text of at most 500 characters, a number, true, false, null, or a list or object of at most 20 of these, no key starting with $
         */
        [k: string]: FromRef | SettingRef | QueryRef | ItemRef | Literal;
    };
    /**
     * { "$setting": "<a list setting's name>", "limit": <1 to 10> }: the read once per text of the list, the first limit of them.
     */
    each?: {
        $setting: AskId;
        limit: number;
    };
    settings?: {
        /**
         * an answer { "$ask", "field"? }: a source's setting is always asked, never in the file
         */
        [k: string]: AskRef;
    };
}
