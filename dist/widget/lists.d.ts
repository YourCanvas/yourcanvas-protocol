import { type Each, type ListStep } from "./tasks.ts";
import { type When } from "./values.ts";
/**
 * The items an `each` runs for: those that meet its `where`, ordered by its `orderBy`, the first `limit`, each with its
 * key. Over a list setting: its first `limit` texts, each the item `{ value: <the text> }` with the text as its key.
 */
export declare function chosen(list: unknown[], each: Each): Array<{
    key: unknown;
    item: unknown;
}>;
/** The most items a list step takes from its lists, and the most groups it makes: what is past them is left out. */
export declare const MAX_LIST_ITEMS = 5000;
export declare const MAX_GROUPS = 200;
/**
 * Runs a list step on the outputs of the steps before it, with no AI and no call. A Plain naming the list when a step
 * gave none at its path; an empty list is a list.
 */
export declare function listed(step: ListStep, outputs: ReadonlyMap<string, unknown>, when: When): {
    items: unknown[];
    totals?: Record<string, unknown>;
};
