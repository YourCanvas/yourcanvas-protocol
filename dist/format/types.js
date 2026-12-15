/** Whether a test input's value is taken from another read: an object with `$from`. */
export const isTestFrom = (value) => value !== null && typeof value === "object" && !Array.isArray(value) && Object.hasOwn(value, "$from");
/**
 * Whether an operation is a read without an account: an open source's, or one a source with an account reads through
 * the fetcher. Its first step is a `fetch`.
 */
export const isOpenRead = (op) => op !== null && typeof op === "object" && Array.isArray(op.steps) && op.steps[0] !== null && typeof op.steps[0] === "object" && "fetch" in op.steps[0];
/** Every kind of step: a step has exactly one of these keys. */
export const STEP_KINDS = ["goto", "wait", "fill", "click", "reveal", "extract"];
export const kindOf = (step) => STEP_KINDS.find((k) => k in step);
/** Built-in IMAP/SMTP operation commands a `kind: "imap"` package's operations map onto (source format 21; `mail.draft` and `mail.forward` in 24). */
export const IMAP_COMMANDS = [
    "inbox.list",
    "sent.list",
    "drafts.list",
    "folders.list",
    "search.list",
    "mail.open",
    "mail.send",
    "mail.reply",
    "mail.archive",
    "mail.flag",
    "mail.move",
    "mail.draft",
    "mail.forward",
];
