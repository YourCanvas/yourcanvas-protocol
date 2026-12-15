/** A refusal or failure: its kind, its English message, and its code with its values when a client words it. */
export class Plain extends Error {
    kind;
    coded;
    constructor(message, kind = "refused", coded) {
        super(message);
        this.kind = kind;
        this.coded = coded;
    }
}
/** What the person gave cannot be taken: a task against its schema, a sign-in or settings of the wrong shape. */
export class Invalid extends Plain {
    constructor(message, coded) {
        super(message, "invalid", coded);
    }
}
/** A refusal as an answer gives it: `{kind, code, ...values}` with a code, else `{kind, message}`. */
export const answerOf = (error) => error.coded ? { kind: error.kind, ...error.coded } : { kind: error.kind, message: error.message };
/** "This task cannot be saved. <why>", coded `task invalid` with the why as its detail. */
export const taskInvalid = (why) => new Invalid(`This task cannot be saved. ${why}`, { code: "task invalid", detail: why });
/** "This tile cannot be saved. <why>", coded `tile invalid` with the why as its detail. */
export const tileInvalid = (why) => new Invalid(`This tile cannot be saved. ${why}`, { code: "tile invalid", detail: why });
/** "This widget file cannot be used. <why>", coded `widget invalid` with the why as its detail. */
export const widgetInvalid = (why) => new Invalid(`This widget file cannot be used. ${why}`, { code: "widget invalid", detail: why });
