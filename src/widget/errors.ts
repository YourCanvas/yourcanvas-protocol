import type { Coded } from "../contracts/codes.ts";

/**
 * What a refusal is, for a program that reads the answer: `bad request` (no command, or input that does not match its
 * schema), `invalid` (a task, sign-in or settings that cannot be taken), `not found`, `refused` (the engine's state
 * does not allow it now), `unavailable` (the connection engine cannot be reached), `internal`.
 */
export type ErrorKind = "bad request" | "invalid" | "not found" | "refused" | "unavailable" | "internal";

/** A refusal or failure: its kind, its English message, and its code with its values when a client words it. */
export class Plain extends Error {
  readonly kind: ErrorKind;
  readonly coded?: Coded;
  constructor(message: string, kind: ErrorKind = "refused", coded?: Coded) {
    super(message);
    this.kind = kind;
    this.coded = coded;
  }
}

/** What the person gave cannot be taken: a task against its schema, a sign-in or settings of the wrong shape. */
export class Invalid extends Plain {
  constructor(message: string, coded?: Coded) {
    super(message, "invalid", coded);
  }
}

/** A refusal as an answer gives it: `{kind, code, ...values}` with a code, else `{kind, message}`. */
export const answerOf = (error: Plain): { kind: ErrorKind } & (Coded | { message: string }) =>
  error.coded ? { kind: error.kind, ...error.coded } : { kind: error.kind, message: error.message };

/** "This task cannot be saved. <why>", coded `task invalid` with the why as its detail. */
export const taskInvalid = (why: string) => new Invalid(`This task cannot be saved. ${why}`, { code: "task invalid", detail: why });

/** "This tile cannot be saved. <why>", coded `tile invalid` with the why as its detail. */
export const tileInvalid = (why: string) => new Invalid(`This tile cannot be saved. ${why}`, { code: "tile invalid", detail: why });

/** "This widget file cannot be used. <why>", coded `widget invalid` with the why as its detail. */
export const widgetInvalid = (why: string) => new Invalid(`This widget file cannot be used. ${why}`, { code: "widget invalid", detail: why });
