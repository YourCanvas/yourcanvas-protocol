import { type Condition } from "./values.ts";
import { type TaskSetting } from "./settings.ts";
import type { Personal } from "../memory.ts";
export declare const TASK_SCHEMA: any;
/** One read of the connection engine, with its input. */
export interface OperationCall {
    account: string;
    operation: string;
    input: Record<string, unknown>;
}
/** The condition of a check's `matches`, a step's `each` and a list step's `where`: one on a field of the item. */
export type Where = Condition & {
    field: string;
};
/** Runs a step once per item of an earlier step's list: those that meet `where`, ordered by `orderBy`, the first `limit`. */
export interface EachFrom {
    $from: string;
    items: string;
    limit: number;
    where?: Where;
    orderBy?: {
        field: string;
        dir: "asc" | "desc";
    };
}
/**
 * Runs a step once per text of a list setting, the first `limit`: the item `{ value: <the text> }`. `values` is the
 * setting's value, put in with the settings' values before every check and run (resolveSettings), never saved.
 */
export interface EachSetting {
    $setting: string;
    limit: number;
    values?: string[];
}
/** A step's `each`: over an earlier step's list, or over a list setting's texts. */
export type Each = EachFrom | EachSetting;
export declare const isEachSetting: (each: Each) => each is EachSetting;
/** One read or action of a fixed run or one question; values in its input may refer to earlier steps' output. */
export interface Step extends OperationCall {
    id: string;
    each?: Each;
}
/** A list of an earlier step that a list step takes: where it is, the field and words its items are tagged with, the outer fields they keep. */
export interface ListFrom {
    $from: string;
    items: string;
    tag?: Record<string, string>;
    /** An outer field by its name, or { field, as } to keep it under another name, which no item has of its own. */
    carry?: Array<string | Carry>;
}
/** An outer field a list step's items keep, under the name `as`. */
export interface Carry {
    field: string;
    as: string;
}
/** A name a list step gives a field: a tag's, or a carry's as. */
export declare const FIELD_NAME: RegExp;
/** A carry as { field, as }: a name alone keeps its own name. */
export declare const carryOf: (carry: string | Carry) => Carry;
/** A total of a list step: the sum, average, least or most of a field's numbers (least and most also of times), or how many. */
export type Total = {
    sum: string;
} | {
    average: string;
} | {
    min: string;
} | {
    max: string;
} | {
    count: true;
};
/**
 * What a list step's AI gives each item: words of at most so many characters, one of the labels, a number in a range, or
 * a label and words at once (`{ label, text }`: "skip", "a newsletter, no question in it").
 */
export type Gives = {
    text: number;
} | {
    label: string[];
} | {
    number: [number, number];
} | {
    label: string[];
    text: number;
};
/** The most characters the AI's words for one item have, and its words for all the items of one run (`most` times them). */
export declare const MOST_TEXT = 1000;
export declare const MOST_TEXTS = 12000;
/**
 * A fixed run's one AI step, on a list step: the person's assistant gives each item it has not seen (by `id`; again
 * when a `watch` field changed) a value, in one turn without tools, at most `most` items a run, as `ai`.
 */
export interface Ai {
    id: string;
    watch?: string[];
    prompt: string;
    gives: Gives;
    most: number;
}
/**
 * A step that works on lists earlier steps gave, without AI (but its `ai`) and without a call, in this order: their
 * items in one list, `where`, `group`, `orderBy`, `limit`. Its output is `{ items }`, with `totals` beside them when it
 * has totals and no group.
 */
export interface ListStep {
    id: string;
    list: {
        from: ListFrom[];
        where?: Where[];
        group?: {
            by: string;
            per?: "day";
        };
        totals?: Record<string, Total>;
        orderBy?: {
            field: string;
            dir: "asc" | "desc";
        };
        limit: number;
        ai?: Ai;
    };
}
/** A step of a fixed run or one question: a read or action, or a list step. */
export type TaskStep = Step | ListStep;
export declare const isListStep: (step: TaskStep) => step is ListStep;
/** The task's list step with AI, if it has one. */
export declare const aiStepOf: (task: Pick<Task, "what">) => ListStep | undefined;
/** Whether a run of the task may use the person's assistant: one question, an agent run, or a fixed run with an AI step. */
export declare const usesAI: (task: Pick<Task, "kind" | "what">) => boolean;
/** A value in a step's input taken, whole, from an earlier step's output, or from the item of its `each`. */
export type Reference = {
    $from: string;
    path: string;
} | {
    $item: string;
};
/** The most steps a task has, and items an `each` runs for: the task schema's numbers. */
export declare const MAX_STEPS: number;
export declare const MAX_EACH: number;
/** The most reads and actions a run asks the connection engine for, its steps' items counted; of them the most actions. */
export declare const MAX_CALLS = 30;
export declare const MAX_ACTIONS = 5;
export interface Check {
    read: OperationCall;
    items: string;
    id: string;
    wake: Array<"new" | "changed" | "matches">;
    watch?: string[];
    where?: Where;
}
interface TaskBase {
    name: string;
    accounts: string[];
    when: "by hand" | {
        rrule: string;
        timeZone: string;
    };
    check?: Check;
    limits: {
        turns: number;
        seconds: number;
        harnessRunsPerDay: number | "off";
    };
    on: boolean;
    /** Its settings, by name: what each is and its value; its steps take them (./settings.ts). */
    settings?: Record<string, TaskSetting>;
}
/** A task as saved, with the schema's defaults filled in. */
export type Task = TaskBase & ({
    kind: "fixed run";
    what: {
        steps: TaskStep[];
    };
} | {
    kind: "one question";
    what: {
        steps: TaskStep[];
        prompt: string;
    };
    personal?: Personal;
} | {
    kind: "agent run";
    what: {
        prompt: string;
    };
    personal?: Personal;
});
/** Names a task cannot have: they are the names of task proposals' runs by hand. */
export declare const PROPOSAL_NAME: RegExp;
/** Nor these: the names of conversations' runs. */
export declare const CONVERSATION_NAME: RegExp;
/** Nor these: the names of tries of a task's settings (task.try), `try of` and the task's name as JSON. */
export declare const TRY_NAME: RegExp;
/** The task `given` as a copy with its defaults filled in, or a refusal saying what is wrong; `now` for its schedule. */
export declare function parseTask(given: unknown, now: number): Task;
export declare const dotted: (path: unknown) => boolean;
/** Whether a value of a step's input is meant as a reference: an object with `$from` or `$item`. */
export declare const meantAsReference: (value: unknown) => value is Record<string, unknown>;
/** Every reference in a step's input, with where it sits in the input (`to`, `reply.body`, `ids[0]`). */
export declare function referencesIn(input: unknown, at?: string): Array<{
    at: string;
    ref: Reference;
}>;
/**
 * How many times a run asks the connection engine for the step: once, or once per item of its `each` at most (of a list
 * setting's, as many as its texts now, up to its limit); a list step never.
 */
export declare const timesOf: (step: TaskStep) => number;
/** What is wrong with the steps' ids, references and items against the caps; undefined when nothing is. */
export declare function stepsWrong(steps: TaskStep[], counted?: TaskStep[]): string | undefined;
export {};
