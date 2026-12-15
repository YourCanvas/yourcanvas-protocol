import { meets, type Condition, type When } from "./values.ts";

/** The most cases one field has. */
export const MAX_CASES = 10;

/** Where the value a case tests is: a fixed run's step and a path in its output, a path in the result, or in a row's item. */
export type CaseOn = { $from: string; path: string } | { $result: string } | { $item: string } | { $open: string };

/** A field's cases, each value of type `V`: fixed words or a value in the result, as any field of the slot. */
export interface Cases<V> {
  on: CaseOn;
  when: Array<{ is: Condition | Condition[]; value: V }>;
  otherwise: V;
}

/** The value of the first case whose condition `subject` (the value at `on`) meets, in order; `otherwise`'s when none does. */
export function caseOf<V>(cases: Cases<V>, subject: unknown, when: Partial<When> = {}): V {
  return cases.when.find((c) => meets(subject, c.is, when))?.value ?? cases.otherwise;
}
