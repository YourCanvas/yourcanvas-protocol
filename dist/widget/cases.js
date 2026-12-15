import { meets } from "./values.js";
/** The most cases one field has. */
export const MAX_CASES = 10;
/** The value of the first case whose condition `subject` (the value at `on`) meets, in order; `otherwise`'s when none does. */
export function caseOf(cases, subject, when = {}) {
    return cases.when.find((c) => meets(subject, c.is, when))?.value ?? cases.otherwise;
}
