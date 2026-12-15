import type { Coded } from "../contracts/codes.ts";
/**
 * What a refusal is, for a program that reads the answer: `bad request` (no command, or input that does not match its
 * schema), `invalid` (a task, sign-in or settings that cannot be taken), `not found`, `refused` (the engine's state
 * does not allow it now), `unavailable` (the connection engine cannot be reached), `internal`.
 */
export type ErrorKind = "bad request" | "invalid" | "not found" | "refused" | "unavailable" | "internal";
/** A refusal or failure: its kind, its English message, and its code with its values when a client words it. */
export declare class Plain extends Error {
    readonly kind: ErrorKind;
    readonly coded?: Coded;
    constructor(message: string, kind?: ErrorKind, coded?: Coded);
}
/** What the person gave cannot be taken: a task against its schema, a sign-in or settings of the wrong shape. */
export declare class Invalid extends Plain {
    constructor(message: string, coded?: Coded);
}
/** A refusal as an answer gives it: `{kind, code, ...values}` with a code, else `{kind, message}`. */
export declare const answerOf: (error: Plain) => {
    kind: ErrorKind;
} & (Coded | {
    message: string;
});
/** "This task cannot be saved. <why>", coded `task invalid` with the why as its detail. */
export declare const taskInvalid: (why: string) => Invalid;
/** "This tile cannot be saved. <why>", coded `tile invalid` with the why as its detail. */
export declare const tileInvalid: (why: string) => Invalid;
/** "This widget file cannot be used. <why>", coded `widget invalid` with the why as its detail. */
export declare const widgetInvalid: (why: string) => Invalid;
