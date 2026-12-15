/**
 * The one thing a person saves: what must happen, with which accounts, when, and within which limits.
 */
export type ATask = {
    /**
     * How the person names the task on the command line.
     */
    name: string;
    /**
     * "fixed run": the engine runs the steps and hands over what they gave, with no AI but a list step's ai. "one question": the engine runs the steps, then the person's assistant answers the prompt over what they gave in one turn, with no tools. "agent run": the person's assistant works on the prompt with the tools, step by step, within the limits.
     */
    kind: "fixed run" | "one question" | "agent run";
    /**
     * A fixed run: its steps. One question: its steps and the prompt over what they gave. An agent run: the prompt and its role. A task names no harness: it runs on the person's default assistant.
     */
    what: {
        [k: string]: unknown;
    };
    /**
     * The ids of the connection engine's accounts a run may use; its token is scoped to these.
     *
     * @minItems 1
     */
    accounts: [string, ...string[]];
    /**
     * "by hand", or a schedule: { "rrule": "<RRULE>", "timeZone": "<IANA time zone>" }
     */
    when: "by hand" | {
        rrule: string;
        timeZone: string;
    };
    check?: Check;
    limits?: {
        turns?: number;
        /**
         * 24 hours at most: the connection engine issues a run's token for no longer
         */
        seconds?: number;
        /**
         * a whole number of at least 1, or "off"
         */
        harnessRunsPerDay?: number | "off";
    };
    on?: boolean;
    /**
     * Whether its runs read the person's instructions and memory; one left out follows the default in Settings. Not on a fixed run.
     */
    personal?: {
        instructions?: boolean;
        memory?: boolean;
    };
    /**
     * Its settings, by a short name its steps take them by: what each is and its value, which the person changes (Customise) and the assistant proposes to change. Its steps keep { "$setting": "<name>" } as a read's input value (a place's with "field": latitude, longitude, name, region or country), { "$query": [<fixed words>, { "setting", "prefix"?, "join"?, "suffix"?, "quote"? }...] } for words built from them (a piece left out when its setting is empty; quote takes " \ ( ) { } and line breaks out of each item and puts it between quotes), and in a list step's where a condition's equals, contains or in (whole, or a value of it), in the list or under its not; a condition whose setting is empty is left out, and where with it when none is left. Put in before every check and run (resolveSettings); never in the task's name. A tile's words may hold {<name>.label} (a choice's label), {<name>} (a text or a number) or {<name>.name} (a place's name, region or country), filled in each time the tile is drawn (withSettings), so they follow a change.
     */
    settings?: {
        [k: string]: Setting;
    };
};
/**
 * The check beforehand: which read gives the list, where the list is, which field is the id, and what wakes the run.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "check".
 */
export type Check = {
    /**
     * A read that gives a list; a step with the same read, input and no reference or each reuses the check's.
     */
    read: Operation;
    /**
     * Where the list is in the read's output, as a dotted path: items, data.messages.
     */
    items: string;
    /**
     * The field of an item that is its id, as a dotted path.
     */
    id: string;
    /**
     * @minItems 1
     */
    wake: ["new" | "changed" | "matches", ...("new" | "changed" | "matches")[]];
    /**
     * The fields of an item that count for "changed".
     *
     * @minItems 1
     */
    watch?: [string, ...string[]];
    where?: Where;
};
/**
 * A read or action of the connection engine, or a list step: { "id", "list" }.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "step".
 */
export type Step = ListStep | CallStep;
/**
 * { "$from": "<an earlier step's id>", "items": "<dotted path to a list in its output>", "limit": <1 to 10>, "where"?, "orderBy"? }, or { "$setting": "<a list setting's name>", "limit": <1 to 10> } with { "$item": "value" } in the input. Runs the step once per item: of the list, those that meet where, ordered by orderBy, the first limit; of the setting, its first limit texts (its max at most limit). Its output is a list of { item, output }, item the item's id (else its place) or the text; one that cannot run is skipped and named. Only a list step takes it: items "output.<path>", or "output" for each whole, carry ["item"].
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "each".
 */
export type Each = EachFrom | EachSetting;
/**
 * @minItems 1
 * @maxItems 10
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "steps".
 */
export type Steps = [Step] | [Step, Step] | [Step, Step, Step] | [Step, Step, Step, Step] | [Step, Step, Step, Step, Step] | [Step, Step, Step, Step, Step, Step] | [Step, Step, Step, Step, Step, Step, Step] | [Step, Step, Step, Step, Step, Step, Step, Step] | [Step, Step, Step, Step, Step, Step, Step, Step, Step] | [Step, Step, Step, Step, Step, Step, Step, Step, Step, Step];
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "prompt".
 */
export type Prompt = string;
/**
 * One read of the connection engine, with its input.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "operation".
 */
export interface Operation {
    account: string;
    operation: string;
    input?: {
        [k: string]: unknown;
    };
}
/**
 * { "field": "<field>", and one of "equals", "contains", "above" or "below" with its value }
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "where".
 */
export interface Where {
    field: string;
    equals?: unknown;
    contains?: string;
    above?: number;
    below?: number;
}
/**
 * A setting: a text, a list of texts (of fixed options when it has them), a number (from min to max), a choice of one option, a toggle, or a place; its label and its options' words in the person's language.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "setting".
 */
export interface Setting {
    kind: "text" | "list" | "number" | "choice" | "toggle" | "place";
    label: string;
    /**
     * @minItems 1
     * @maxItems 30
     */
    options?: [
        {
            value: string;
            label: string;
            hint?: string;
        },
        ...{
            value: string;
            label: string;
            hint?: string;
        }[]
    ];
    /**
     * A choice's or a list's options read on one of its accounts, not written in it: items the dotted path to the list in the read's output; of each item value what it keeps, label what a person picks it by, hint a line under it.
     */
    from?: {
        account: string;
        operation: string;
        input?: {
            [k: string]: unknown;
        };
        items: string;
        value: string;
        label: string;
        hint?: string;
    };
    min?: number;
    max?: number;
    /**
     * Its value: a text, a list of texts, a number, an option's value, true or false, or a place as the source places gives it ({ name, region, country, latitude, longitude }).
     */
    value: {
        [k: string]: unknown;
    };
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "settingRef".
 */
export interface SettingRef {
    $setting: string;
}
/**
 * A step that works on lists earlier steps gave, with no AI and no call, always in this order: their items in one list, each tagged with where it came from; those that meet every condition of where; grouped by group, with its totals; ordered by orderBy; the first limit. Its output is { "items": [...] }, and { "totals" } beside them when it has totals and no group.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "listStep".
 */
export interface ListStep {
    /**
     * A short word, unique in the task, that later steps and the tile refer to: news, next.
     */
    id: string;
    list: {
        /**
         * @minItems 1
         * @maxItems 10
         */
        from: [ListFrom] | [ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom] | [ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom, ListFrom];
        /**
         * Conditions that all hold for an item it keeps.
         *
         * @minItems 1
         * @maxItems 4
         */
        where?: [Condition] | [Condition, Condition] | [Condition, Condition, Condition] | [Condition, Condition, Condition, Condition];
        /**
         * { "by": "<field>", "per"?: "day" }: one item per value of the field (per day of a time, in the task's time zone, as YYYY-MM-DD), { "key", <each total> }, in the order they first come.
         */
        group?: {
            by: string;
            per?: "day";
        };
        /**
         * { "<name>": { "sum" | "average" | "min" | "max": "<field>" } or { "count": true } }: per group, or without group over all the items it keeps, as { "items", "totals" }.
         */
        totals?: {
            [k: string]: Total;
        };
        orderBy?: OrderBy;
        limit: number;
        ai?: Ai;
    };
}
/**
 * { "$from": "<an earlier step's id>", "items": "<dotted path to its list>", "tag"?: { "<field>": "<words>" }, "carry"?: ["<field of an outer item>"] }
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "listFrom".
 */
export interface ListFrom {
    /**
     * The earlier step whose output holds the list.
     */
    $from: string;
    /**
     * Where the list is, as a dotted path; a part that is a list goes into each of its items: years.holidays.regions is every region of every holiday of every year.
     */
    items: string;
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
 * A test: "field", a dotted path in the item, and exactly one of equals, in, above, below, contains, matches, after or before "now" (days moves it), day or weekday; or exactly one of all, any or not, of conditions. At most 3 levels and 12 tests in one rule. A time is judged when the task runs, a day in the task's time zone.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "condition".
 */
export interface Condition {
    field?: string;
    equals?: unknown;
    in?: unknown[] | SettingRef;
    above?: number;
    below?: number;
    /**
     * A text (any case), or a list of them: any of them.
     */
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
 * one of { "sum": "<field>" }, { "average": "<field>" }, { "min": "<field>" }, { "max": "<field>" } (of numbers; min and max of times too) or { "count": true }
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "total".
 */
export interface Total {
    sum?: string;
    average?: string;
    min?: string;
    max?: string;
    count?: true;
}
/**
 * { "field": "<dotted path in the item>", "dir": "asc" or "desc" }
 */
export interface OrderBy {
    field: string;
    dir: "asc" | "desc";
}
/**
 * The one AI step of a fixed run, on a list step without group: the assistant gives each item it has not seen (by id, or a watch field changed) a value, kept, as "ai". Nothing new uses no AI.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "ai".
 */
export interface Ai {
    id: string;
    /**
     * @maxItems 5
     */
    watch?: [] | [string] | [string, string] | [string, string, string] | [string, string, string, string] | [string, string, string, string, string];
    prompt: string;
    /**
     * { "text": <most characters, 1 to 1000> }, { "label": [2 to 12 words] }, both at once { "label": [...], "text": <most characters> } (each item's ai is then { "label", "text" }), or { "number": [least, most] }
     */
    gives: {
        [k: string]: unknown;
    };
    most?: number;
}
/**
 * One read or action of the connection engine, with its input. An action waits for the person's approval each time it runs, unless it is on Without asking.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "callStep".
 */
export interface CallStep {
    /**
     * A short word, unique in the task, that later steps refer to: inbox, posts.
     */
    id: string;
    account: string;
    operation: string;
    /**
     * The operation's input. A value anywhere in it may be, whole, a reference: { "$from": "<an earlier step's id>", "path": "<dotted path in its output>" }, or inside each { "$item": "<dotted path in the item>" }. Dotted paths only: no index, no expression.
     */
    input?: {
        [k: string]: unknown;
    };
    each?: Each;
}
/**
 * Once per item of an earlier step's list.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "eachFrom".
 */
export interface EachFrom {
    /**
     * The earlier step whose output holds the list.
     */
    $from: string;
    /**
     * Where the list is in that step's output, as a dotted path: items, data.posts.
     */
    items: string;
    limit: number;
    where?: Where;
    orderBy?: OrderBy;
    minItems?: 0;
}
/**
 * Once per text of a list setting.
 *
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "eachSetting".
 */
export interface EachSetting {
    $setting: string;
    limit: number;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "fixedRun".
 */
export interface FixedRun {
    steps: Steps;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "oneQuestion".
 */
export interface OneQuestion {
    steps: Steps;
    prompt: Prompt;
}
/**
 * This interface was referenced by `undefined`'s JSON-Schema
 * via the `definition` "agentRun".
 */
export interface AgentRun {
    prompt: Prompt;
}
