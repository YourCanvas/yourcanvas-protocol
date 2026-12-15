import { type Condition } from "./values.ts";
export { chosen, listed, MAX_GROUPS } from "./lists.ts";
import { type Gives, type Task, type TaskStep } from "./tasks.ts";
import { type OptionsRead } from "./settings.ts";
/** A reference from a step on one account into a step on another: what goes from which site to which. */
export interface Flow {
    from: {
        account: string;
        operation: string;
        path: string;
    };
    to: {
        account: string;
        operation: string;
        input: string;
    };
}
/** The task's flows, each once, in the order of its steps; none for an agent run. A list step is traced to every account it took from. */
export declare function flowsOf(task: Task): Flow[];
/** Whether two lists of flows are the same, in any order. */
export declare const sameFlows: (a: Flow[], b: Flow[]) => boolean;
/** An operation as the connection engine lists it (`GET /operations`): its effect and the schemas of its input and output. */
export interface Listed {
    /** The operation's source: `mcp:<account id>` for a tool of a person's MCP server; a gallery entry's id for its typed operations. */
    source?: string;
    title?: string;
    effect?: "read" | "action";
    input?: Record<string, any>;
    output?: Record<string, any>;
    /** A list read that reads the site page by page (the connection engine's Operation.pages). */
    pages?: {
        input: string;
        most: number;
        step: number;
        key?: string;
    };
}
/** The operations of the task's accounts, as the connection engine lists them now; the account's name for words. */
export interface Catalog {
    operation(account: string, operation: string): Listed | undefined;
    /** A step in the person's words: its title on its account's name; its ids where they are not listed. */
    words(call: {
        account: string;
        operation: string;
    }): string;
}
export declare function catalogFrom(accounts: unknown, operations: unknown): Catalog;
/** No such field in the schema: it says which fields there are, and this is not one. */
export declare const MISSING: unique symbol;
/** The schema of the value at a dotted path; undefined where the schema does not say, MISSING where it says there is none. */
export declare function schemaAt(schema: unknown, path: string[]): Record<string, any> | undefined | typeof MISSING;
/** The JSON types a schema says, a number and an integer each the other too: a test of a number takes either. */
export declare const types: (schema: Record<string, any> | undefined) => Set<string> | undefined;
/**
 * What is wrong with a condition (or a list, all of them) on the items of a list of this schema, in words that follow
 * `at`; undefined when it fits or nothing is known.
 */
export declare function conditionUnfit(item: Record<string, any> | undefined, condition: Condition | Condition[], at: string): string | undefined;
/** The schema of what an AI step gives an item, null until it has one. */
export declare function aiSchema(gives: Gives): Record<string, any>;
/** A step in words: a read's or action's title on its account, or a list step by its id. */
export declare const stepWords: (catalog: Catalog, step: TaskStep) => string;
/**
 * Checks the task's steps against the connection engine's operations, when the list is at hand, its actions within
 * `MAX_ACTIONS` a run. The words of what is wrong; undefined when nothing is, or nothing is known.
 */
export declare function stepsAgainst(given: Task, catalog: Catalog): string | undefined;
/**
 * What is wrong with a setting's read of its options (`at`, `settings.list.from`) against the read as the engine lists
 * it (`words` names it): a read, its input fits, its output gives a list at `items` whose items give `value`, `label`
 * and `hint`, the value a text or a number. Undefined when it fits or nothing is known of the read.
 */
export declare function optionsReadWrong(from: OptionsRead, listed: Listed | undefined, at: string, words: string): string | undefined;
/** The schema of a step's output, as `stepsAgainst` reads it: for a tile's check of a reference into a list step. */
export declare const outputSchemaOf: (task: Task, step: TaskStep, catalog: Catalog) => Record<string, any> | undefined;
/** Why the input does not fit the operation's input schema, in words without the input; undefined when it fits. */
export declare function unfitInput(listed: Listed | undefined, input: unknown): string | undefined;
