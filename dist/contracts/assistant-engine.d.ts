import type { Coded, Outcome } from "./codes.ts";
export type { Coded, Outcome } from "./codes.ts";
import type { ATask } from "./task.ts";
export type { ATask } from "./task.ts";
/**
 * Milliseconds since 1970, UTC.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "time".
 */
export type Time = number;
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "kind".
 */
export type Kind = "fixed run" | "one question" | "agent run";
/**
 * The assistant the person pinned the task to; null: it follows the default. A model or effort null in it is its harness's choice at the moment it runs.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "pin".
 */
export type Pin = null | Assistant;
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "harness".
 */
export type Harness = "claude code" | "codex" | "opencode";
/**
 * When the task runs next on its schedule (ms); null for a task by hand or off.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "next".
 */
export type Next = number | null;
/**
 * The task's latest run that ended; null when none has.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "last".
 */
export type Last = null | {
    run: Id;
    /**
     * When it ended.
     */
    at: Time;
    outcome: Outcome;
    /**
     * false when it failed; one its check ended, or that ended waiting for the person, is ok.
     */
    ok: boolean;
};
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "id".
 */
export type Id = number;
/**
 * The task's run that goes on now; null when none does.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "running".
 */
export type Running = null | Id;
/**
 * What the task waits for now, the first that holds: an approval its run going on asked for (`approval`, the connection engine's id of the action); its run's turn behind another on its harness (`harness`); and for a task that is on and starts a harness: its harness's limit (`limit`, until when where known), a sign-in of its harness (`sign-in`: none, or refused), or an assistant chosen in Settings (`assistant`). null when it waits for nothing.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "waiting".
 */
export type Waiting = null | {
    for: "approval";
    run: Id;
    action: string;
} | {
    for: "harness";
    run: Id;
    harness: Harness;
} | {
    for: "limit";
    harness: Harness;
    until: number | null;
} | {
    for: "sign-in";
    harness: Harness;
} | {
    for: "assistant";
};
/**
 * Why the task is off: switched off by hand, or its tiles are on no canvas (in the Library only; putting one on a canvas switches it on). null while it is on.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "paused".
 */
export type Paused = null | "by hand" | "on no canvas";
/**
 * A task's name.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "name".
 */
export type Name = string;
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "task".
 */
export type Task = ATask;
/**
 * A task's flows: what a step on one account takes from a step on another, each once, in the order of the steps. A task with flows is saved only with them accepted.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "flows".
 */
export type Flows = {
    from: {
        account: string;
        operation: string;
        /**
         * The dotted path in that step's output; "items[].from" for a field of each item of the list at items.
         */
        path: string;
    };
    to: {
        account: string;
        operation: string;
        /**
         * Where the value goes in the step's input, as a dotted path.
         */
        input: string;
    };
}[];
/**
 * A model's or an effort's own name, as the harness takes it.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "modelName".
 */
export type ModelName = string;
/**
 * The flows the person was shown and accepts. Needed when the task has flows that the task as it is now has not; refused when they are not the task's.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "accepted".
 */
export type Accepted = Flows;
/**
 * How a run ended (codes.json, `outcome`): its `kind` and the values its words need; null while it goes on.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "outcome".
 */
export type Outcome1 = null | Outcome;
/**
 * A widget's named size: small (one unit), wide (two by one), tall (one by two), square (two by two), large (three by three); grid.sizes has its units. A widget may stand at any size between one and four units each way; these are the ones the assistant and Customise name.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "sizeName".
 */
export type SizeName = "small" | "wide" | "tall" | "square" | "large";
/**
 * A canvas's id.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "canvasId".
 */
export type CanvasId = number;
/**
 * Why the default could not run it, as a code of codes.json: as canRun's why, or `model refused` when it could not use the model or effort.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "switchReason".
 */
export type SwitchReason = "not prepared" | "harness not signed in" | "harness sign-in refused" | "no model" | "waits for limit" | "model refused";
/**
 * The API a sign-in's model calls speak, and whose vendor answers them: Anthropic, OpenAI (ChatGPT's address for Codex), OpenRouter, OpenCode Go (go).
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "provider".
 */
export type Provider = "anthropic" | "openai" | "openrouter" | "go";
/**
 * A harness with a sign-in of its own to run in an agent VM: Claude Code's and Codex's subscription, OpenCode's account with an OpenCode Go subscription (a device code). OpenCode also takes a key, with sign-in.take, and without either runs on OpenCode's own free models.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "signsIn".
 */
export type SignsIn = "claude code" | "codex" | "opencode";
/**
 * A part of an answer, as the harness gave it: its text, or a tool call. A tool call names the tool, and for the engines' tools the engine; for the connection engine's `run_read` and `ask_action` the operation and the account where they are the connection engine's own ids; never what the tool was given. And as the engine put it there: a question the assistant asked (`ask_question`), the action an `ask_action` made, by the connection engine's id (the approval itself is the connection engine's, as the Approvals screen shows it), and the task proposal a `propose_task` made, by its id (also each idea `suggest_changes` made for a widget, a task proposal with a `suggestion`).
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "part".
 */
export type Part = {
    kind: "text";
    text: string;
} | {
    kind: "tool call";
    /**
     * The tool's name: one of the engines' (`run_read`, `propose_task`), or one of the harness's own (Claude Code's `Bash`, `Read`, ...; Codex's `shell command`, `file change`, `subagent`); "a tool it does not offer" for any other name.
     */
    tool: string;
    engine?: "connection engine" | "assistant engine";
    operation?: string;
    account?: string;
} | {
    kind: "question";
    question: string;
    /**
     * Numbered from 1 in this order. The person answers with an ordinary message: a choice's text, or words of their own.
     *
     * @minItems 2
     * @maxItems 5
     */
    choices: [string, string] | [string, string, string] | [string, string, string, string] | [string, string, string, string, string];
    /**
     * Whether the assistant recommends the first choice.
     */
    recommended: boolean;
} | {
    kind: "action";
    /**
     * The connection engine's id of the action.
     */
    action: string;
} | {
    kind: "proposal";
    proposal: Id;
} | {
    kind: "source proposal";
    proposal: Id;
    source: string;
    why: string;
    /**
     * Only on a source the assistant wrote: the person looks at it in the import dialog (its file from source-proposal.file, through POST /packages/shared and /packages/import), not reviewed, marked as made by their assistant. added once the connection engine has this very copy imported.
     */
    written?: true;
} | {
    kind: "mcp proposal";
    address: string;
    why: string;
} | {
    kind: "instructions proposal";
    proposal: Id;
} | {
    kind: "memory proposal";
    proposal: Id;
} | {
    kind: "remembered";
    fact: Id;
};
/**
 * In conversation.get, what a part that names a record is now, read from that record: for an action, its status as this engine follows it and what became of it (`outcome`, null while it waits or runs) in one of four states, from what the connection engine reported; for a task proposal, whether it still waits (one settled, by a yes or a no, is no longer kept), and while it does its change, its task's name, its tile or its options drawn as an example as proposal.run draws them (no values before a run of it) and the canvases it may go on (every canvas; none without a tile, or for a change to a tile); for a source proposal, whether it waits, was added or was declined, and what the source is, from the connection engine's catalogue (null when it cannot be read now).
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "partNow".
 */
export type PartNow = {
    /**
     * added only once the connection engine listed the source as added; one waits per source at a time.
     */
    state: "waiting" | "added" | "declined";
    /**
     * What the source is, from the catalogue as the connection engine lists it now, in English; null when it cannot be read or no longer holds it. For a written one, from its own file.
     */
    source: null | {
        id: string;
        name: string;
        kind: "signed-in" | "open" | "imap";
        countries?: string[];
        /**
         * Whether the person signs in to its site for it.
         */
        signIn: boolean;
        operations: {
            title: string;
            effect: "read" | "action";
            /**
             * What goes where, in plain words, as the source says.
             */
            sends?: string;
        }[];
    };
} | {
    /**
     * pending: waiting for the person's approval; asking: running, its MCP server waits on the person's answer; gone: the connection engine no longer has it.
     */
    status: "pending" | "running" | "asking" | "denied" | "expired" | "done" | "failed" | "uncertain" | "gone";
    outcome: null | {
        state: "done" | "did not work" | "not sure" | "stopped or declined";
    };
} | {
    waiting: false;
} | {
    state: MemoryProposalState;
    stale: boolean;
    lines: null | InstructionsLine[];
    changes: null | MemoryChange[];
} | {
    remembered: "kept" | "changed" | "gone";
    text: string | null;
} | {
    waiting: true;
    change: "new" | "change" | "settings" | "off" | "remove";
    name: string;
    tile: null | DrawnTile;
    /**
     * The options drawn as tile is, each with its why and size; null without.
     */
    options: null | {
        tile: DrawnTile;
        why: string;
        size: SizeName;
    }[];
    /**
     * As the proposal's: an idea for a widget on a canvas, shown with its title and why and a Try (proposal.run), never applied before a yes.
     */
    suggestion: null | Suggestion;
    canvases: CanvasId[];
};
/**
 * replaced: the same conversation proposed another of its kind, or Clear all settled it.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "memoryProposalState".
 */
export type MemoryProposalState = "waiting" | "accepted" | "declined" | "replaced";
/**
 * One change a memory proposal makes: a new fact, a fact's new text, or a fact forgotten. `was` is the named fact's text now, null when it is gone since (Accept is then refused, code `fact changed`).
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "memoryChange".
 */
export type MemoryChange = {
    add: string;
    scope: FactScope;
    account: string | null;
} | {
    change: Id;
    text: string;
    was: string | null;
} | {
    forget: Id;
    was: string | null;
};
/**
 * Where a fact is given: to every run, or only to a run that may use that account (the connection engine's id).
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "factScope".
 */
export type FactScope = "everywhere" | {
    account: string;
};
/**
 * What a canvas shows behind its tiles: one of the photos that come with the app by its id (lake-mcdonald, sea-of-cloud, city-blue-hour, misty-forest, valley-cloud, denali), a colour, or the person's own photo, kept at home by its id (wall.get gives it).
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "wall".
 */
export type Wall = {
    photo: string;
} | {
    colour: string;
} | {
    own: Id;
};
/**
 * What a canvas is for, as the introduction asks it: the person's own life, their work, or both.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "purpose".
 */
export type Purpose = "personal" | "business" | "both";
/**
 * A colour as #rrggbb, in lower case.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "colour".
 */
export type Colour = string;
/**
 * How the person names a canvas.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "canvasName".
 */
export type CanvasName = string;
/**
 * A wall as a client gives it: a wall as the canvas has it (an own photo by its id only on its own canvas: canvas.style keeps it), or a new own photo, `upload`: a JPEG, base64, which the home decodes and encodes again (at most 1920 pixels on its longest side and 400 KB, nothing of the original's metadata kept); refused (code `wall invalid`) when it is no JPEG, does not decode, or a side is under 320 or over 2560 pixels.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "wallGiven".
 */
export type WallGiven = Wall | {
    upload: string;
};
/**
 * A form of screen: wide (16 columns), medium (12), narrow (8); grid has the numbers.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "form".
 */
export type Form = "wide" | "medium" | "narrow";
/**
 * Where a tile came from: a widget file of the gallery (widget.make), by the file's id and version (1 for one made before 11 December 2026), and when the engine took that version by itself; the assistant's task proposal (proposal.yes); null for a tile made by hand (tile.add) or before 27 November 2026.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "origin".
 */
export type Origin = null | {
    from: "gallery";
    widget: string;
    version: number;
    /**
     * When the engine put this version in the tile's place by itself: a newer version of a widget nobody customised that takes nothing new (src/widget/update.ts). Left out when the person took it.
     */
    updated?: number;
} | {
    from: "assistant";
};
/**
 * A tile's look on this canvas, a short word the client draws: standard unless given.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "look".
 */
export type Look = string;
/**
 * One widget of the gallery's list as the engine's last pass checked it (gallery.checks): `file`, the index in its entry's files of the file checked (the first one of a format this home reads); then what the engine derived, why it is refused (in words, with its code when it has one), that only files of a newer format are left (`newer`), or that it waits for the engines (`waiting`, `clock` when a clock differs), never kept.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "galleryCheck".
 */
export type GalleryCheck = {
    file: number;
    derived: WidgetDerived;
} | {
    file: number;
    refused: string;
    code: string | null;
} | {
    file: number;
    newer: true;
} | {
    file: number;
    waiting: true;
    clock: boolean;
};
/**
 * What the person wants to be called, on one line, trimmed; null when none is set.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "personName".
 */
export type PersonName = string | null;
/**
 * Where the person wakes up, as they typed it, on one line, trimmed; null when none is set.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "city".
 */
export type City = string | null;
/**
 * The person's time zone, an IANA name such as Europe/Amsterdam; null when none is set.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "zone".
 */
export type Zone = string | null;
/**
 * A refusal: its kind, for a program; for the client either its `code` with that code's values (codes.json), which the client words in the person's language, or for a refusal no screen meets (a program's mistake) `message`, in the engine's English.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "error".
 */
export type Error = Coded | {
    kind: ErrorKind;
    /**
     * In English, for developers.
     */
    message: string;
};
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "errorKind".
 */
export type ErrorKind = "bad request" | "invalid" | "not found" | "refused" | "unavailable" | "internal";
/**
 * A block's tone, the only colour a tile asks for: bad, really wrong; hi, what matters now, in the canvas's accent; good, went well; off, no longer counts.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "tone".
 */
export type Tone = "bad" | "hi" | "good" | "off";
/**
 * The free grid a canvas's widgets stand on, its numbers named once here, for the engine and the client. Three forms of screen, each with a layout of its own: columns per form (the client picks the form from its width); rows, the same in every form. A widget's size is free (widget format 5): from one to most units each way, a unit the cells of the smallest widget in that form (unit), and no wider than the form. sizes names five sizes in units, for the assistant and Customise (small, wide, tall, square, large); in a form a size spans its units in cells, no wider than the form. A new widget comes at the first free spot of each form, reading from the top left, at the size it was given (square when none).
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "grid".
 */
export type Grid = {
    columns: {
        wide: 16;
        medium: 12;
        narrow: 8;
    };
    rows: 800;
    unit: {
        wide: 2;
        medium: 3;
        narrow: 4;
    };
    most: 4;
    sizes: {
        small: {
            w: 1;
            h: 1;
        };
        wide: {
            w: 2;
            h: 1;
        };
        tall: {
            w: 1;
            h: 2;
        };
        square: {
            w: 2;
            h: 2;
        };
        large: {
            w: 3;
            h: 3;
        };
    };
};
/**
 * A number's unit, by ECMA-402's name, as Intl.NumberFormat takes it ({ style: "unit", unit }): the client writes "11 °C" or "42 %" in the device's language. percent takes the value as it is: 42 is 42 %.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "unit".
 */
export type Unit = "celsius" | "fahrenheit" | "percent" | "degree" | "millimeter" | "centimeter" | "meter" | "kilometer" | "mile" | "meter-per-second" | "kilometer-per-hour" | "mile-per-hour" | "liter" | "gram" | "kilogram" | "second" | "minute" | "hour" | "day" | "kilobyte" | "megabyte" | "gigabyte";
/**
 * A field's value as the task's result has it, never formatted: as says what it is, so the client writes it in the device's language; an amount has its currency, a number may have its unit, either may have its decimals (how many it always shows, 0 to 4); a picture is its id, whose bytes the connection engine gives (GET /pictures/{id}). null when the result has no value there, or one that does not fit.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "value".
 */
export type Value = null | {
    as: "number" | "amount" | "time" | "relative" | "text" | "picture";
    value: string | number;
    currency?: string;
    unit?: Unit;
    decimals?: number;
};
/**
 * Every command of the engine's socket: its input and the data of its answer, as JSON Schema (draft-07); every event of the stream. docs/interface.md says how a request and an answer travel. The engine checks each input against its schema; the tests check each answer's data against its schema. A command marked `x-host` is for the host (the supervisor) alone: a device may send every other command through the front door, and never one of those.
 */
export interface AssistantEngine {
    commands: {
        /**
         * That the engine answers, and its version (package.json).
         */
        health: {
            input: {};
            output: {
                version: string;
                startedAt: Time;
            };
        };
        /**
         * Every task, in the order it was added.
         */
        "task.list": {
            input: {};
            output: {
                tasks: {
                    name: string;
                    kind: Kind;
                    /**
                     * A run may use the person's assistant: one question, an agent run, or a fixed run with an AI step (which only does when its list has items it has not seen). Left out by an engine before K4d.
                     */
                    ai?: boolean;
                    when: "by hand" | {
                        rrule: string;
                        timeZone: string;
                        [k: string]: unknown;
                    };
                    on: boolean;
                    pin: Pin;
                    next: Next;
                    last: Last;
                    running: Running;
                    waiting: Waiting;
                    paused: Paused;
                }[];
            };
        };
        /**
         * One task in full, as saved with its defaults filled in.
         */
        "task.get": {
            input: {
                name: Name;
            };
            output: {
                task: Task;
                pin: Pin;
                flows: Flows;
                next: Next;
                last: Last;
                running: Running;
                waiting: Waiting;
                paused: Paused;
            };
        };
        /**
         * Pins a task that starts a harness to an assistant of its own, checked as harness.choose checks a choice; a model or effort it does not set is its harness's choice at the moment it runs; null clears it, and the task follows the default again. A pinned task never switches. The person's device only: no task proposal or tool sets it, and an edit keeps it.
         */
        "task.pin": {
            input: {
                name: Name;
                pin: null | AssistantIn;
            };
            output: {
                name: string;
                pin: Pin;
            };
        };
        /**
         * The default assistant, what happens when it cannot run, how many tasks and conversations follow it (for the client to say "7 tasks will run on ... from now on" before the person confirms), whether it can run now and which other harness could, and each harness's choice of model and effort and whether it can run.
         */
        "default.get": {
            input: {};
            output: Default;
        };
        /**
         * Sets the default assistant's harness; its runs take that harness's choice (harness.choose). `cannotRun` is "wait" unless given; "switch" names `switchTo`, another harness. Tasks held without a default go on.
         */
        "default.set": {
            input: {
                harness: Harness;
                cannotRun?: "wait" | "switch";
                switchTo?: Harness;
            };
            output: Default;
        };
        /**
         * Sets a harness's own model and effort, whether or not it is the default: every run on it asks for them from now on, unless a pin sets its own. Each checked against the harness's list (models.list), refused as `invalid` in a sentence unless typed by hand. Without a model or effort, the harness's own. OpenCode's model is always taken as typed (its list is suggestions), and never left out: it picks none itself. A variant after a colon is refused when a run starts, but for OpenRouter's free models (`<author>/<slug>:free`).
         */
        "harness.choose": {
            input: AssistantIn;
            output: Assistant;
        };
        /**
         * The models of a harness for the person's list: first its own choice (no model) where it picks one itself, then the vendor's own list where its provider declares a call for the sign-in in use (asked on the host with the sign-in, kept an hour), else the models the driver knows. A list call that fails falls back to the driver's and says so in `note`; it never fails. OpenCode's is its signed-in provider's list (OpenRouter's with its free models `<author>/<slug>:free`, OpenCode Go's), as suggestions for a model typed by hand; when it cannot be read, it is empty and `note` says why. Without a sign-in OpenCode runs on OpenCode's own free models, and its list is theirs from OpenCode's public list (`the vendor`), OpenCode's preferred one first, the one to offer first; when that cannot be read, the free models the engine knew (`the driver`, with `note`).
         */
        "models.list": {
            input: {
                harness: Harness;
            };
            output: {
                harness: Harness;
                from: "the vendor" | "the driver";
                /**
                 * Why the list is not the vendor's, for the person; or, on the vendor's, a word on models in it that do not run yet (OpenCode Go's on Google's API).
                 */
                note: string | null;
                models: {
                    /**
                     * Its id as the harness takes it; null: the harness's own choice.
                     */
                    model: string | null;
                    label: string;
                    /**
                     * The efforts it takes, by their own names.
                     */
                    efforts: string[];
                    defaultEffort: string | null;
                    /**
                     * An alias: always the newest model of its line.
                     */
                    newest: boolean;
                }[];
            };
        };
        /**
         * The flows of a task not saved yet, checked as task.add checks it, for a client to show them before the person accepts.
         */
        "task.flows": {
            input: {
                /**
                 * As for task.add.
                 */
                task: {
                    [k: string]: unknown;
                };
            };
            output: {
                flows: Flows;
            };
        };
        /**
         * Saves a new task, checked against the task schema (contracts/task.schema.json).
         */
        "task.add": {
            input: {
                /**
                 * The task as the task schema describes it; checked by the engine, which refuses it as `invalid` in plain words.
                 */
                task: {
                    [k: string]: unknown;
                };
                flows?: Accepted;
            };
            output: {
                name: string;
                next: Next;
            };
        };
        /**
         * The task of the same name becomes this one; a changed check starts over with a first look. A task that tiles show, none of them on a canvas, stays off whatever its on says.
         */
        "task.edit": {
            input: {
                /**
                 * As for task.add.
                 */
                task: {
                    [k: string]: unknown;
                };
                flows?: Accepted;
            };
            output: {
                name: string;
                next: Next;
            };
        };
        /**
         * Changes the values of the task's settings (task.schema.json, settings), the others as they are, and nothing else: each value checked as its setting takes it, the steps with the new values checked against the connection engine's operations (an input that does not fit is refused, in words), the flows it changes accepted as for task.edit; saved, then run once now as task.run does without waiting for its end. Refused while the task runs (code `task running`). A setting it does not have, or a value that does not fit, is invalid.
         */
        "task.settings": {
            input: {
                name: Name;
                values: SettingValues;
                flows?: Accepted;
            };
            output: {
                name: string;
                next: Next;
            };
        };
        /**
         * Runs the task once with these values of its settings, without saving anything: what Customise shows while a setting changes, before Save. A fixed run only, its reads only (refused when a step is an action); nothing it reads is kept as the task's result. With tile, that tile drawn from what it read. Refused while the task runs (code `task running`), and as task.settings refuses a value.
         */
        "task.try": {
            input: {
                name: Name;
                values: SettingValues;
                /**
                 * A tile of the task, to draw from what it read.
                 */
                tile?: Id;
            };
            output: {
                outcome: Outcome;
                ok: boolean;
                result: null | Result;
                /**
                 * The tile named, drawn from this read; null without one.
                 */
                tile: null | DrawnTile;
            };
        };
        /**
         * The task runs on its schedule again, from now on. Refused while tiles show it, none of them on a canvas: placing one switches it on.
         */
        "task.on": {
            input: {
                name: Name;
            };
            output: {
                name: string;
                /**
                 * It was on already.
                 */
                already: boolean;
                next: Next;
            };
        };
        /**
         * The task reads the account `to` wherever it read `from`: in its accounts (once, where it read `to` already), each step, its check's read, and the read that opens an item of each tile that shows it; all in one write. For a widget whose account went (its source removed, then added and signed in again as a new account): the person picks the account it reads from now on. A task whose flows change with it (what one account's step takes from another's) is saved only with them accepted, as task.edit. When every account it reads is listed and it is a fixed run whose steps and check only read, the task is switched on (unless only tiles in the Library show it, as task.on) and runs once now, as task.run does but without waiting for its end; any other task stays on or off as it was, for the person to switch on (one that uses AI or acts, or still reads an account that went). What its check kept starts over with a first look. The write stands whatever that run does: one refused or failed shows in its outcome like any run's. `to` must be an account of the source `from` was: the one the connection engine lists `from` with, or once `from` is gone, the one this engine last saw it listed with (it keeps the source of each account it sees in the connection engine's list; a task names accounts, not sources, and an operation's id is only its source's own). Refused while the task runs (code `task running`); when `from` is `to`, or not among the task's accounts; when the connection engine does not list `to` (code `no such account`); when the source of `from` is not known (code `source unknown`: gone before this engine saw it listed); when `to` is of another source (code `other source`); and when `to` does not offer every operation the task and its tiles use on `from` (code `account lacks operations`, with those it lacks).
         */
        "task.reconnect": {
            input: {
                name: Name;
                /**
                 * The account the task reads now, by the connection engine's id; it may be gone.
                 */
                from: string;
                /**
                 * The account it reads from now on, by the connection engine's id.
                 */
                to: string;
                flows?: Accepted;
            };
            output: {
                name: string;
                next: Next;
            };
        };
        /**
         * The task no longer runs on its schedule; by hand it still does.
         */
        "task.off": {
            input: {
                name: Name;
            };
            output: {
                name: string;
            };
        };
        /**
         * The task, its latest result, its notes and what its check kept are gone; its runs stay in the log. Refused while it runs, and while a tile shows it: throwing its last tile away in the Library (tile.remove) removes it.
         */
        "task.remove": {
            input: {
                name: Name;
            };
            output: {
                name: string;
            };
        };
        /**
         * Runs the task now, by hand, and answers when the run has ended (up to the task's seconds, and its wait for its harness). Refused while a run of it goes on. A model and an effort, by the model's own names, go to its harness for this run only; without them the harness uses its own default. A fixed run takes neither.
         */
        "task.run": {
            input: {
                name: Name;
                model?: ModelName;
                effort?: ModelName;
                /**
                 * Answers as soon as the run has started, with its id only (the second form of the answer): a device knows its own run before the run asks for an approval. Its end comes as the event run finished.
                 */
                started?: boolean;
                /**
                 * The device that asked shows the run's end itself: its event run finished says `quiet`, so no device posts a notice for it.
                 */
                quiet?: boolean;
            };
            output: TaskEnd | {
                run: Id;
            };
        };
        /**
         * The task proposals waiting for the person's yes or no, oldest first.
         */
        "proposal.list": {
            input: {};
            output: {
                proposals: Proposal[];
            };
        };
        /**
         * Runs a new or changed task as proposed, by hand, under the name "task proposal <id>"; answers when it has ended.
         */
        "proposal.run": {
            input: {
                id: Id;
                flows?: Accepted;
            };
            output: {
                run: Id;
                task: string;
                outcome: Outcome;
                ok: boolean;
                resultSet: boolean;
                result: null | Result;
                /**
                 * The tile the task proposal comes with, drawn from this run: the tile as it will be. null without one.
                 */
                tile: null | DrawnTile;
                /**
                 * Its options, each drawn from this run, in their order; null without.
                 */
                options: null | DrawnTile[];
            };
        };
        /**
         * The change takes effect as if the person made it, and the task proposal is gone. A task proposal with a tile, or with options of which the yes names one, needs canvases: its tile is made and put on each, at the first free spot of each form, at the size the task proposal gives (square when it gives none); task, tile and room on every canvas are checked before anything is saved. No canvases keeps the tile on no canvas, and saves its task off: nothing runs until the tile is placed. A task proposal that changes a tile (widget) names no canvases: the tile and its task become the proposal's, on the canvases it stands on, refused when it is gone.
         */
        "proposal.yes": {
            input: {
                id: Id;
                flows?: Accepted;
                /**
                 * The canvases the tile goes on, each once: needed with a new tile (none keeps it on no canvas), refused without one and for a change to a tile.
                 */
                canvases?: CanvasId[];
                /**
                 * Which of its options the person chose, from 0: needed when it offers options, refused when it does not.
                 */
                option?: number;
            };
            output: {
                id: Id;
                change: "new" | "change" | "settings" | "off" | "remove";
                name: string;
                next: Next;
                /**
                 * The tile made, or the tile changed; null without one.
                 */
                tile: number | null;
                /**
                 * Every placement made, one per canvas.
                 */
                placements: Placement[];
                /**
                 * For a new task: the run of the task proposal's latest try when it went well (outcome done), whose result the task starts with, its time and run the try's; the run stays in the log as the proposal's. Null otherwise: the task has no result until it runs.
                 */
                tried: number | null;
            };
        };
        /**
         * The task proposal is dropped; no task changes.
         */
        "proposal.no": {
            input: {
                id: Id;
            };
            output: {
                id: Id;
            };
        };
        /**
         * The source proposals waiting for the person's yes or no, oldest first, each with what the source is from the catalogue. A conversation's are in its parts too.
         */
        "source-proposal.list": {
            input: {};
            output: {
                proposals: SourceProposal[];
            };
        };
        /**
         * The person said yes, and their device added the source at the connection engine (POST /packages there; a written one with POST /packages/import): the proposal is added once the connection engine lists the source as added (a written one: has this very copy imported), else refused and still waiting. This engine adds nothing. Said again of an added one, the same.
         */
        "source-proposal.added": {
            input: {
                id: Id;
            };
            output: SourceProposal;
        };
        /**
         * The file of a source the assistant wrote, as a shared source is one (`readShared` of @yourcanvas/protocol/bundle), for the person's device to look at and import at the connection engine. Refused for a proposal from the catalogue.
         */
        "source-proposal.file": {
            input: {
                id: Id;
            };
            output: {
                file: string;
            };
        };
        /**
         * The person said no: the proposal is declined and nothing is added. The assistant may propose the source again later. Said again of a declined one, the same.
         */
        "source-proposal.no": {
            input: {
                id: Id;
            };
            output: SourceProposal;
        };
        /**
         * The task's latest result.
         */
        "result.get": {
            input: {
                task: Name;
            };
            output: Result;
        };
        /**
         * The notes the task's runs keep.
         */
        "notes.get": {
            input: {
                task: Name;
            };
            output: {
                task: string;
                text: string;
            };
        };
        /**
         * One page of the log, newest first: every run, or one task's. For the next page, give the last run's id as `before`.
         */
        "run.list": {
            input: {
                /**
                 * Only this task's runs (also of a task removed since).
                 */
                task?: string;
                /**
                 * Only runs older than this one.
                 */
                before?: Id;
                limit?: number;
            };
            output: {
                runs: Run[];
                /**
                 * Older runs follow.
                 */
                more: boolean;
            };
        };
        /**
         * One run: its log entry with the actions it asked for, its lines as the log shows them, and the result it set while that is the task's latest.
         */
        "run.get": {
            input: {
                id: Id;
            };
            output: {
                run: Run;
                /**
                 * The run as the command line's log shows it, line by line.
                 */
                lines: string[];
                /**
                 * null when it set none, or a later run's result replaced it.
                 */
                result: null | Result;
            };
        };
        /**
         * Ends a waiting or running run at once: it leaves the queue, or its agent VM is stopped; a read under way ends first. The run is logged as "cancelled" and is not owed. Answers when it has ended.
         */
        "run.cancel": {
            input: {
                id: Id;
            };
            output: {
                run: Id;
                outcome: Outcome;
            };
        };
        /**
         * What runs now, and what waits for its harness (one agent VM per harness at a time, unless the engine was started with more), each in order.
         */
        queue: {
            input: {};
            output: {
                /**
                 * Runs going on that do not wait for a harness, oldest first.
                 */
                running: Queued[];
                /**
                 * Runs waiting for their harness, per harness in the order their turns come.
                 */
                waiting: Queued[];
            };
        };
        /**
         * Per harness, how its sign-in stands. Never a token or part of one.
         */
        "sign-in.status": {
            input: {};
            output: {
                signIns: {
                    harness: Harness;
                    /**
                     * refused: the vendor refused to refresh it; the harness's tasks hold until a new one is taken in.
                     */
                    state: "none" | "present" | "refused";
                    /**
                     * key: never refreshed; Claude Code's and Codex's for the person's own model address, OpenCode's for its provider. subscription: refreshed by the engine; OpenCode's is an OpenCode account with OpenCode Go (provider go).
                     */
                    kind: "subscription" | "key" | null;
                    /**
                     * The provider its model calls go to: for OpenCode the one its key is for. Never the key.
                     */
                    provider: null | Provider;
                    /**
                     * Until when a subscription sign-in is good without a refresh; the engine refreshes it before.
                     */
                    goodUntil: number | null;
                    /**
                     * When it was last taken in or refreshed.
                     */
                    renewedAt: number | null;
                    refusedAt: number | null;
                }[];
            };
        };
        /**
         * Takes in the harness's sign-in: Claude Code's .credentials.json or a primaryApiKey; Codex's auth.json; OpenCode's { "provider": "openrouter" or "go", "key" } (OpenRouter or OpenCode Go), or its OpenCode account as OpenCode keeps it ({ "type": "oauth", "access", "refresh", "expires", ... }, which sign-in.start takes in itself). It replaces the one before, and what the engine saw of that one: its limit and its list of models.
         */
        "sign-in.take": {
            input: {
                harness: Harness;
                /**
                 * The harness's own file, as JSON.
                 */
                signIn: {
                    [k: string]: unknown;
                };
            };
            output: {
                harness: Harness;
                /**
                 * subscription: the engine refreshes it from now on, which ends it anywhere else.
                 */
                kind: "subscription" | "key";
                provider: Provider;
            };
        };
        /**
         * Takes a harness's key away (OpenCode's, or Claude Code's or Codex's key for another model address), with what the engine saw of it: its limit and its list of models. The harness cannot run until a sign-in is taken in again; its choice of model stays. A subscription is refused (take in another in its place); none is `not found`.
         */
        "sign-in.remove": {
            input: {
                harness: Harness;
            };
            output: {
                harness: Harness;
            };
        };
        /**
         * The harness sign-ins in a throw-away agent VM since the engine started: each harness's latest, under way or ended.
         */
        "sign-in.list": {
            input: {};
            output: {
                signIns: SignInVm[];
            };
        };
        /**
         * Starts the harness's own sign-in in a throw-away agent VM, for a person's device; its link (and Codex's and OpenCode's one-time code) follow in sign-in.list. One at a time per harness: refused while one is under way. The file the harness writes is taken in as sign-in.take takes it; the VM and its folder go on every way out.
         */
        "sign-in.start": {
            input: {
                harness: SignsIn;
            };
            output: SignInVm;
        };
        /**
         * The code the harness's last page shows (Claude Code's `<code>#<state>`), pasted back to a sign-in that waits for it; invalid when it is not of that shape.
         */
        "sign-in.answer": {
            input: {
                harness: SignsIn;
                code: string;
            };
            output: SignInVm;
        };
        /**
         * Ends a sign-in under way; answers once its VM and its folder are gone.
         */
        "sign-in.cancel": {
            input: {
                harness: SignsIn;
            };
            output: SignInVm;
        };
        /**
         * Per harness, the person's advanced settings as taken in, a value that could hold a sign-in masked as "(masked)"; null when none were taken in. A device may ask for them, as Settings › Assistant › Advanced shows them (owner, 7 December 2026).
         */
        "settings.get": {
            input: {};
            output: {
                settings: {
                    harness: Harness;
                    settings: {
                        [k: string]: unknown;
                    } | null;
                    model: string | null;
                    shielding: string[];
                }[];
            };
        };
        /**
         * Takes in the harness's advanced settings, laid over the generated ones from its next run; they replace the ones before (an empty object takes them all away). A device may set them from Settings › Assistant › Advanced (owner, 7 December 2026); a sign-in never goes in them.
         */
        "settings.take": {
            input: {
                harness: Harness;
                /**
                 * Claude Code: its settings.json; Codex: its -c keys as an object of key: value; OpenCode: its opencode.json, with `baseURL` the person's own model address (OpenAI-compatible, such as Ollama's), where it runs with no key. A model address is https, or http on this computer or the home network, and never one of Your Canvas's own ports.
                 */
                settings: {
                    [k: string]: unknown;
                };
            };
            output: SettingsOf;
        };
        /**
         * Starts a conversation with the assistant on the default's harness, which it keeps for life (with "switch", its first message may move it to the other while the default cannot run). It has no messages yet. Refused without a default.
         */
        "conversation.start": {
            input: {
                title?: string;
            };
            output: {
                conversation: Conversation;
            };
        };
        /**
         * Every conversation, oldest first.
         */
        "conversation.list": {
            input: {};
            output: {
                conversations: Conversation[];
            };
        };
        /**
         * One conversation with its messages, oldest first, each with its answer, its run's times and the answer's parts; a part that names an action or a task proposal with what that is now.
         */
        "conversation.get": {
            input: {
                id: Id;
            };
            output: {
                conversation: Conversation;
                messages: Message[];
            };
        };
        /**
         * Sends the person's message: one agent run that answers it, ahead of the runs waiting for its harness. Answers at once, with the message and its run; the stream of events carries the answer as it is written and the run's end. While the conversation answers another message, this one waits instead (the conversation's `waiting`) and answers with `waiting` true and no message or run yet (the second form of the answer): it runs as the next turn once that answer ends, also when it was stopped, and its event `message waiting` says when it starts. Refused while a message waits already (code `message waiting`): take that one back first (conversation.take-back).
         */
        "conversation.send": {
            input: {
                id: Id;
                text: string;
                /**
                 * The canvas the person sees as they send it: the one whose text widgets the assistant may see and change in this answer. Left out, it changes none.
                 */
                canvas?: CanvasId;
                /**
                 * The look of the canvas the person sees, as near as the two the assistant draws in: the assistant looks at a widget it makes in it (preview_widget), and the widgets the message is about are drawn in it. glass when left out.
                 */
                look?: "glass" | "paper";
                /**
                 * The widgets the message is about ("Ask your assistant" on a widget), each once: each is drawn at home at its size on the canvas the person sees (else its first), in `look`, as it is when the message is sent, and kept with the message; the assistant gets each one's picture and what it is (`look_at_widgets`). Refused for a tile on no canvas (code `widget gone`).
                 *
                 * @minItems 1
                 * @maxItems 5
                 */
                widgets?: [
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    }
                ] | [
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    },
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    }
                ] | [
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    },
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    },
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    }
                ] | [
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    },
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    },
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    },
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    }
                ] | [
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    },
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    },
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    },
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    },
                    {
                        tile: Id;
                        /**
                         * Its width as the person's screen draws it, in CSS pixels: drawn at that size. Left out, at its size on a computer (or a phone with `narrow`).
                         */
                        width?: number;
                        /**
                         * Its height, as `width`.
                         */
                        height?: number;
                        /**
                         * The lines this device writes into the widget's texts that hold a local value (greeting, date, your name) or another widget's value, in the order those texts come in its view, as it shows them now: drawn as given, as the device draws them.
                         *
                         * @maxItems 40
                         */
                        written?: string[];
                    }
                ];
                /**
                 * The person's screen shows the canvas's narrow form (a phone): `widgets` are drawn at their narrow size. false when left out.
                 */
                narrow?: boolean;
                /**
                 * The language the person's screen draws in: `widgets` are drawn in it (dates, numbers). en when left out.
                 */
                lang?: string;
                /**
                 * The time zone of the person's screen: `widgets` are drawn in it, and the assistant is told it when it differs from the person's (zone.get), as where the message comes from. Left out, `widgets` are drawn in the person's.
                 */
                timeZone?: string;
            };
            output: {
                conversation: Id;
                message: Id;
                run: Id;
            } | {
                conversation: Id;
                waiting: true;
            };
        };
        /**
         * The picture the home kept of a widget a message is about, as it was drawn when the message was sent: a PNG, base64. Not found when the message has no such widget, or no picture of it.
         */
        "conversation.picture": {
            input: {
                message: Id;
                /**
                 * Its place in the message's widgets.
                 */
                index: number;
            };
            output: {
                /**
                 * PNG, base64.
                 */
                picture: string;
                width: number;
                height: number;
            };
        };
        /**
         * Cancels the message the conversation answers now, as run.cancel does. Answers when its run has ended. A message that waits is not cancelled with it: it runs next, unless the person takes it back.
         */
        "conversation.cancel": {
            input: {
                id: Id;
            };
            output: {
                run: Id;
                outcome: Outcome;
            };
        };
        /**
         * Takes back the message that waits in the conversation: it will not run. Answers with what it was, for the person to edit and send again. Refused when none waits (code `nothing waiting`): it started meanwhile, or was taken back.
         */
        "conversation.take-back": {
            input: {
                id: Id;
            };
            output: {
                conversation: Id;
                text: string;
                /**
                 * The tiles it was about, in their order.
                 */
                widgets: Id[];
            };
        };
        /**
         * Deletes a conversation: its messages, their answers, a message that waits and the harness's session files go; its runs stay in the log. Refused while it answers a message.
         */
        "conversation.delete": {
            input: {
                id: Id;
            };
            output: {
                id: Id;
            };
        };
        /**
         * The canvases, in their order.
         */
        "canvas.list": {
            input: {};
            output: {
                canvases: Canvas[];
            };
        };
        /**
         * One canvas and its placements, each with its tile as a client draws it: its values from its task's latest result, how old they are, what is wrong, and the source line.
         */
        "canvas.get": {
            input: {
                id: CanvasId;
            };
            output: {
                canvas: Canvas;
                placements: {
                    id: Id;
                    canvas: CanvasId;
                    look: string;
                    places: Places;
                    tile: DrawnTile;
                }[];
            };
        };
        /**
         * A new canvas, last among the canvases; at most 20. Its wall is the photo lake-mcdonald and its text white unless given; an own photo is given as `upload`, never by the id of another canvas's. It comes with a greeting widget unless `greeting` is false.
         */
        "canvas.add": {
            input: {
                name: CanvasName;
                wall?: WallGiven;
                text?: Colour;
                purpose?: Purpose;
                /**
                 * false: an empty canvas, with no greeting widget (the introduction's Start with an empty canvas).
                 */
                greeting?: boolean;
            };
            output: CanvasOut;
        };
        /**
         * The canvas gets another name.
         */
        "canvas.rename": {
            input: {
                id: CanvasId;
                name: CanvasName;
            };
            output: CanvasOut;
        };
        /**
         * The canvas moves to its place among the canvases (the last when past the end); the others keep their order.
         */
        "canvas.move": {
            input: {
                id: CanvasId;
                position: number;
            };
            output: CanvasOut;
        };
        /**
         * The canvas's wall, its text's colour, or both.
         */
        "canvas.style": {
            input: {
                id: CanvasId;
                wall?: WallGiven;
                text?: Colour;
            };
            output: CanvasOut;
        };
        /**
         * The canvas and its placements go; its tiles stay, in the Library, but the text widgets with no task that stood on no other canvas, which are thrown away. A task no tile on a canvas shows any more is switched off, and stays.
         */
        "canvas.remove": {
            input: {
                id: CanvasId;
                /**
                 * Changes nothing: answers what it would do.
                 */
                dryRun?: boolean;
            };
            output: LeftOn;
        };
        /**
         * Every widget comes off the canvas in one write; the canvas and the tiles stay, the tiles in the Library, but the text widgets with no task that leave their last canvas, which are thrown away. A task no tile on a canvas shows any more is switched off. To undo, placement.add puts each back at its places, after tile.add made each thrown away again.
         */
        "canvas.clear": {
            input: {
                id: CanvasId;
                /**
                 * Changes nothing: answers what it would do.
                 */
                dryRun?: boolean;
            };
            output: LeftOn;
        };
        /**
         * Tidy up: the widgets of one form of the canvas put together without gaps, in one write. In reading order (top to bottom, then left to right) each goes to the first free spot from the top left, at its size; on wide clear of the day's area. The other forms stay as they are. The answer is that form's whole layout, as placement.place gives it.
         */
        "canvas.tidy": {
            input: {
                id: CanvasId;
                form: Form;
            };
            output: LayoutOut;
        };
        /**
         * The Library: every tile there is, on a canvas or not, in the order made (at most 200, no paging). Per tile what the Library knows of it, the canvases it stands on, what it draws now exactly as canvas.get draws a placement's tile, a label and its task. A tile on no canvas does not refresh: its task is off. A text widget with no task is not listed: it belongs to its canvas, and is thrown away when it leaves its last one.
         */
        "library.list": {
            input: {};
            output: {
                tiles: {
                    id: Id;
                    origin: Origin;
                    /**
                     * When it was made.
                     */
                    madeAt: number;
                    /**
                     * When it left its last canvas; null while it stands on one, and for one never placed.
                     */
                    leftAt: number | null;
                    /**
                     * The canvases it stands on; none in the Library only.
                     */
                    canvases: CanvasId[];
                    tile: DrawnTile;
                    /**
                     * The task's name; for a tile with no task its header's label, else text (a widget of its own with no task, such as a text or photo widget), for the client to say in the person's language.
                     */
                    label: string;
                    task: null | {
                        name: string;
                        kind: Kind;
                        when: "by hand" | {
                            rrule: string;
                            timeZone: string;
                            [k: string]: unknown;
                        };
                        on: boolean;
                        /**
                         * Whether a run of it may start a harness, and so use AI: every kind but a fixed run, and a fixed run with an AI step.
                         */
                        ai: boolean;
                    };
                }[];
            };
        };
        /**
         * Every tile, as given, with the canvases it stands on (none for a tile not placed yet), and whether a tile from the gallery was customised.
         */
        "tile.list": {
            input: {};
            output: {
                tiles: {
                    id: Id;
                    task: string | null;
                    view: View;
                    origin: Origin;
                    detail?: {
                        [k: string]: unknown;
                    };
                    aside?: {
                        [k: string]: unknown;
                    };
                    kind?: "text";
                    label?: string;
                    sub?: string;
                    foot?: string;
                    hidden?: string[];
                    canvases: CanvasId[];
                    /**
                     * A tile made from the gallery whose widget the person or their assistant changed since: more than its settings' values, look and size. It stays on its version, with no newer one offered (owner, 11 December 2026). Left out otherwise.
                     */
                    customised?: true;
                }[];
            };
        };
        /**
         * A new tile, on no canvas yet; at most 200. Its view is checked by itself and against its task's steps. Its task is switched off when no tile on a canvas shows it: on no canvas it does not refresh.
         */
        "tile.add": {
            input: {
                tile: TileGiven;
            };
            output: TileOut;
        };
        /**
         * The tile becomes this one, on the canvases it stands on. A task it no longer shows is switched off when no other tile on a canvas shows it; a task it now shows on a canvas, where none did, is switched on as placement.add switches it on.
         */
        "tile.edit": {
            input: {
                id: Id;
                tile: TileGiven;
            };
            output: TileOut;
        };
        /**
         * Throws the tile away, from the Library: it goes from every canvas it stood on. Its task goes with it when no other tile shows it, as task.remove removes it (its result, notes and check; its runs stay in the log), refused while that task runs; else the task is switched off when no tile on a canvas shows it any more.
         */
        "tile.remove": {
            input: {
                id: Id;
            };
            output: {
                id: Id;
                /**
                 * The canvases it stood on.
                 */
                canvases: CanvasId[];
                /**
                 * The task this switched off: another tile still shows it, none on a canvas.
                 */
                taskOff: string | null;
                /**
                 * The task that went with it, its last tile.
                 */
                taskRemoved: string | null;
            };
        };
        /**
         * Opens a tile: without item, the widget opened (its detail's view, else its view), resolved from its task's latest result; with item, the key of an item of its opening list (drawnTile.hasDetail, each item's key), that item's view after the detail's read, run now for that item with its input from the item. With limit and no item, the list it opens with read once more with that limit, its input otherwise as its step has it, run now without running the task, for a list that pages (pages); what that read gave stays the tile's while its task's latest result is the same, so an item of a later page opens too. Refused when the tile has no such read (opens no item), when the latest result no longer holds the item (item gone), when its list does not page (opens no more), and when the read does not go well (open failed, with its outcome). The read is never an action; what it gives is kept at most ten minutes, sealed with a key that a restart of the engine forgets, so the same item opens again without a new read.
         */
        "tile.open": {
            input: {
                tile: Id;
                item?: string;
                /**
                 * Without item: the rows to read the list it opens with, at most its pages.most.
                 */
                limit?: number;
            };
            output: {
                view: Resolved;
                /**
                 * When the item's read ran; left out without item.
                 */
                at?: Time;
                /**
                 * Without item, when the list it opens with comes straight from one read step of its task that pages (the connection engine's Operation.pages): how far that list is read. Absent for any other widget.
                 */
                pages?: {
                    /**
                     * The rows that list has now.
                     */
                    shown: number;
                    /**
                     * The limit to read the next page with; absent at the end: the site gave fewer than asked, or most are read.
                     */
                    next?: number;
                    /**
                     * The most rows that list reads.
                     */
                    most: number;
                };
            };
        };
        /**
         * Sets an item aside: the tile's aside action asked of the connection engine for the item with this key (each keyed item's key, as tile.open takes it), its input made from the item in the task's latest result or a page read further. It asks as the task's runs do, so the action's switch and its Ask first or Without asking hold; an action that sends out (sendsOut) always asks first. No run of the task: the action is followed by its id. While it waits the item is drawn with aside "waiting"; once it is done the item is left out until the values at aside.back change, and when the source no longer lists it, it is forgotten. Refused when the tile sets nothing aside (sets no item aside), when the latest result no longer holds the item (item gone), and as the connection engine refuses the ask (action off, ...).
         */
        "tile.aside": {
            input: {
                tile: Id;
                item: string;
                /**
                 * What the person typed in the opened item's text fields for the action, by each field's name: every field aside.act.input takes, plain text, not empty, within the field's most. Put into the action's input as it is; the approval shows it exactly. Refused when it does not fit (typed wrong).
                 */
                typed?: {
                    [k: string]: string;
                };
            };
            output: {
                /**
                 * The action's id at the connection engine: what the approval card opens while it is pending.
                 */
                action: string;
                /**
                 * As the connection engine answered: pending waits for the person's approval, running runs on a grant (Without asking), asking waits on the person's answer to an MCP server.
                 */
                status: "pending" | "running" | "asking" | "done" | "failed" | "uncertain" | "denied" | "expired";
            };
        };
        /**
         * The person asks the task's AI step again about an opened item, in their own words (a text field for ai): the item with this key in the task's latest result. A run by hand that reads nothing and runs no action: each read's and action's output is taken from the latest result as it is, the list steps are made again, and only that item goes to the AI step, with the words as the person's ask and its value so far among its data. Its new value is kept as any run's, until a watch field changes. The task's latest result is made again and stays that of the run that read it (its run), with the new time. Answers when the run has ended, as task.run, with the item's key in the list it opens with after it (null when it left that list, or the run set no result). Refused while a run of the task goes on (task running), when the tile has no such field (asks nothing again), when the item is gone (item gone) and when the words do not fit (typed wrong).
         */
        "tile.again": {
            input: {
                tile: Id;
                item: string;
                text: string;
            };
            output: {
                run: Id;
                task: string;
                outcome: Outcome;
                ok: boolean;
                resultSet: boolean;
                /**
                 * The item's key in the list the widget opens with, after the run; null when it is not there.
                 */
                item: string | null;
            };
        };
        /**
         * Puts a tile on each of the canvases named, once per canvas, at most 40 a canvas, in one write: all or none. Its task, off since no tile on a canvas showed it, is switched on again. Without places it comes at the first free spot of each form, square; with places (as placement.remove or canvas.clear took it off) it goes there in each form and what is in the way is pushed down, as placement.place does.
         */
        "placement.add": {
            input: {
                tile: Id;
                /**
                 * @minItems 1
                 */
                canvases: [CanvasId, ...CanvasId[]];
                look?: Look;
                places?: Places;
            };
            output: {
                placements: Placement[];
                /**
                 * The task this switched on again, off since no tile on a canvas showed it: a fixed run is read once at once (run started on the stream), another kind only scheduled again. A task the person switched off stays off: null.
                 */
                taskOn: string | null;
            };
        };
        /**
         * Puts one widget at a place in one form, moved or resized to any size from one unit to four each way in that form (grid; another is refused): what it then overlaps moves down, and what that overlaps, and so on; the rest stays, and a gap may stay. One write; refused when something would be pushed past the last row. The answer is that form's whole layout of the canvas, which a client takes as it is.
         */
        "placement.place": {
            input: {
                id: Id;
                form: Form;
                x: number;
                y: number;
                w: number;
                h: number;
            };
            output: LayoutOut;
        };
        /**
         * The tile gets another look on this canvas; on its other canvases it keeps its own.
         */
        "placement.style": {
            input: {
                id: Id;
                look: Look;
            };
            output: PlacementOut;
        };
        /**
         * Takes the tile off this canvas; the tile stays, from its last canvas in the Library, but a text widget with no task, which is thrown away. Its task is switched off when no tile on a canvas shows it any more; the task stays, with its log and permissions.
         */
        "placement.remove": {
            input: {
                id: Id;
                /**
                 * Changes nothing: answers what it would do.
                 */
                dryRun?: boolean;
            };
            output: {
                id: Id;
                /**
                 * The task this switched off.
                 */
                taskOff: string | null;
                /**
                 * A text widget with no task that left its last canvas: thrown away, not kept in the Library. To undo, tile.add makes it again.
                 */
                thrownAway: boolean;
            };
        };
        /**
         * Checks a widget file (widget.schema.json) by itself and against the operations the connection engine lists now: each step a read of a source that comes with Your Canvas, its inputs and the samples of its answers fitting, its tile's paths in the reads' output, its sample one the tile can be drawn from. Answers with what the engine derives, never the file: the sources it needs (places too when it asks for a place), its reads, how often it reads, and that it uses no AI. invalid, in words, for a file that does not fit; a newer format says it needs a newer Your Canvas.
         */
        "widget.check": {
            input: {
                /**
                 * The widget file, as JSON.
                 */
                widget: {
                    [k: string]: unknown;
                };
            };
            output: WidgetDerived;
        };
        /**
         * The gallery's list of widgets (index.json, format 2), as the supervisor verified it: given at each start of the engine and with each new list (V21, owner, 8 December 2026). The engine checks every widget of it in one pass, as widget.check checks one, reading the connection engine's operations and catalogue once, and keeps the results in its store; again when a source or the catalogue changes (the connection engine's events), when the engines were not ready, and at least once an hour. For the host only.
         */
        "gallery.take": {
            input: {
                index: {
                    serial: number;
                    widgets: unknown[];
                    [k: string]: unknown;
                };
            };
            output: {
                serial: number;
            };
        };
        /**
         * The widgets of the gallery's list as the engine last checked them all, at once: the serial of the list they are of (null before any), per widget id its check, and `checking` while a newer pass is under way (a new list, a source or the catalogue changed, the engines not ready yet), whose results come with the event `gallery checked`. A widget of the list with no check here waits. A home without internet answers from what it kept, also after a restart.
         */
        "gallery.checks": {
            input: {};
            output: {
                serial: number | null;
                checking: boolean;
                checks: {
                    [k: string]: GalleryCheck;
                };
            };
        };
        /**
         * Makes a widget from a file with the person's answers, in their language: the task (a fixed run, its name and the tile's fixed texts in that language, placeholders filled in, the person's own from then on), its tile, and a placement on each canvas named at the first free spot of each form, of the file's size and look; as a yes to a task proposal makes them, all or none. The file is checked as widget.check checks it first. Nothing is read: run the task (task.run) to show its first result. With replaces, a newer version of the same widget takes the place of a tile made from the gallery: that tile keeps its id, placements and look and gets the new task, tile and origin; the new task keeps the old one's name, and the old task goes unless another tile shows it. Refused while the tile's task runs (task running), and for a tile not made from this widget in the gallery or already at this version or a later one (widget cannot make).
         */
        "widget.make": {
            input: {
                /**
                 * The widget file, as JSON.
                 */
                widget: {
                    [k: string]: unknown;
                };
                /**
                 * Per setting of the file, its value; one with a default may be left out (it takes its default), one without may not. They go onto the task with what each is, in the person's language.
                 */
                settings?: {
                    [k: string]: unknown;
                };
                /**
                 * Per question of the file (asks), the person's answer: an https address, or a short text.
                 */
                answers: {
                    [k: string]: unknown;
                };
                /**
                 * The person's language, a BCP 47 tag: the file's words in it, falling back to a shorter tag, then English. English when left out.
                 */
                lang?: string;
                /**
                 * Per source the steps read, the connection engine's account (an open source's connection) to read it with; its settings must be those the answers give.
                 */
                accounts: {
                    [k: string]: string;
                };
                /**
                 * The time zone of the schedule. The person's (zone.get) when left out.
                 */
                timeZone?: string;
                /**
                 * At least one; none with replaces.
                 */
                canvases: CanvasId[];
                /**
                 * A tile made from an older version of this widget, which this one takes the place of.
                 */
                replaces?: Id;
                /**
                 * One key per attempt to add this widget, made by the client (random, as 32 hex digits): sent again with the same key, as after an answer that was lost, it gives back what that attempt made, the same answer, and makes nothing more.
                 */
                attempt?: string;
            };
            output: {
                /**
                 * The task made.
                 */
                name: string;
                next: Next;
                tile: Id;
                placements: Placement[];
            };
        };
        /**
         * What the person wants to be called: one name per home, the same on every device; null when none is set. The assistant calls them by it.
         */
        "name.get": {
            input: {};
            output: {
                name: PersonName;
            };
        };
        /**
         * Sets what the person wants to be called, trimmed: one line of 1 to 40 characters; null clears it. Every device follows (name changed).
         */
        "name.set": {
            input: {
                /**
                 * As the person typed it; trimmed, it must be 1 to 40 characters on one line.
                 */
                name: string | null;
            };
            output: {
                name: PersonName;
            };
        };
        /**
         * Where the person wakes up: one city per home, as they typed it in the introduction or Settings; null when none is set. The assistant takes it as where they live, and Discover's question for a place starts with it.
         */
        "city.get": {
            input: {};
            output: {
                city: City;
            };
        };
        /**
         * Sets where the person wakes up, trimmed: one line of 1 to 100 characters; null clears it (code `city invalid` otherwise).
         */
        "city.set": {
            input: {
                /**
                 * As the person typed it.
                 */
                city: string | null;
            };
            output: {
                city: City;
            };
        };
        /**
         * The person's time zone: one per home, set by the first device that asks (zone.set with ifUnset) and changed only in Settings; null when none is set. The home judges "today" in it for widgets and tasks that run by hand, text widgets and checks; the assistant takes it as the person's and new tasks take it. A task's own schedule keeps its zone. While none is set, the engine's own zone counts.
         */
        "zone.get": {
            input: {};
            output: {
                zone: Zone;
            };
        };
        /**
         * Sets the person's time zone (code `zone invalid` for a name that is not an IANA time zone, such as PST or +01:00). With ifUnset, only when none is set: the zone kept is given back either way. Tasks already scheduled keep their own zone.
         */
        "zone.set": {
            input: {
                /**
                 * An IANA time zone, such as Europe/Amsterdam.
                 */
                zone: string;
                /**
                 * Set it only when none is set yet: a device's own zone at start.
                 */
                ifUnset?: true;
            };
            output: {
                /**
                 * The zone kept.
                 */
                zone: string;
            };
        };
        /**
         * The person's own instructions for their assistant, one text of at most 4,000 characters ("" when none), when it was last saved (null never), and which runs read it and the memory.
         */
        "instructions.get": {
            input: {};
            output: {
                text: string;
                at: null | Time;
                uses: MemoryUses;
            };
        };
        /**
         * Saves the instructions: at most 4,000 characters (code `too long`), no key, password or code (code `looks secret`). `base` is the text the person started from, as instructions.get gave it: refused when it is not the text now (code `instructions changed`), so an older screen never overwrites a newer text. An instructions proposal waiting from another text then no longer applies. Every device follows (memory changed).
         */
        "instructions.set": {
            input: {
                text: string;
                base: string;
            };
            output: {
                text: string;
                at: Time;
            };
        };
        /**
         * Switches which runs read the instructions and the memory; only the switches it names change.
         */
        "memory.uses": {
            input: {
                instructions?: {
                    oneQuestion?: boolean;
                    agentRun?: boolean;
                };
                memory?: {
                    oneQuestion?: boolean;
                    agentRun?: boolean;
                };
            };
            output: {
                uses: MemoryUses;
            };
        };
        /**
         * The person's memory: the facts, pinned first, then newest first; the proposals still waiting in any conversation, newest first (Pending suggestions); which runs read it; and how many facts a home keeps.
         */
        "memory.list": {
            input: {};
            output: {
                facts: Fact[];
                waiting: WaitingProposal[];
                uses: MemoryUses;
                most: number;
            };
        };
        /**
         * Adds a fact the person typed: one line of at most 300 characters (code `too long`), no key, password or code (code `looks secret`), for everywhere or an account the connection engine lists; refused when the memory is full (code `memory full`).
         */
        "memory.add": {
            input: {
                text: string;
                scope: FactScope;
            };
            output: {
                fact: Fact;
            };
        };
        /**
         * Changes a fact: its text, its scope, whether it is pinned; what it does not name stays. A new text or scope makes it the person's (its Undo in the chat no longer applies).
         */
        "memory.edit": {
            input: {
                id: Id;
                text?: string;
                scope?: FactScope;
                pinned?: boolean;
            };
            output: {
                fact: Fact;
            };
        };
        /**
         * Forgets a fact.
         */
        "memory.remove": {
            input: {
                id: Id;
            };
            output: {
                id: Id;
            };
        };
        /**
         * Forgets every fact, and settles every memory proposal waiting (replaced). The instructions and their proposals stay: they have their own box.
         */
        "memory.clear": {
            input: {};
            output: {};
        };
        /**
         * The instructions and the facts as a file the person saves, for themselves: never part of a canvas file or a diagnosis.
         */
        "memory.export": {
            input: {};
            output: {
                file: {
                    format: 1;
                    exportedAt: Time;
                    instructions: string;
                    facts: {
                        text: string;
                        scope: "everywhere" | {
                            /**
                             * The account's name; null when it is no longer listed.
                             */
                            account: string | null;
                        };
                        pinned: boolean;
                        at: Time;
                    }[];
                };
            };
        };
        /**
         * Applies an instructions or memory proposal, from its card, as if the person made the change. Refused when it no longer waits (code `proposal settled`); an instructions proposal made from another text than the one now (code `instructions changed`); a memory proposal that changes or forgets a fact changed or gone since (code `fact changed`); a new fact past the limit (code `memory full`).
         */
        "memory.accept": {
            input: {
                id: Id;
            };
            output: {
                id: Id;
            };
        };
        /**
         * Declines an instructions or memory proposal; nothing changes. Refused when it no longer waits (code `proposal settled`).
         */
        "memory.decline": {
            input: {
                id: Id;
            };
            output: {
                id: Id;
            };
        };
        /**
         * Takes back a fact `remember` saved, while it is as it was saved (code `fact changed` otherwise): it is forgotten.
         */
        "memory.undo": {
            input: {
                id: Id;
            };
            output: {
                id: Id;
            };
        };
        /**
         * An own photo a canvas shows (its wall `{ own }`), as the home keeps it: a JPEG, base64, with its size. An id names one photo for as long as a canvas shows it and never another, so a client may keep it by its id. Not found once no canvas shows it.
         */
        "wall.get": {
            input: {
                id: Id;
            };
            output: {
                type: "image/jpeg";
                /**
                 * JPEG, base64.
                 */
                photo: string;
                width: number;
                height: number;
            };
        };
        /**
         * The canvas as a file the person saves (contracts/canvas.schema.json, format 1): its name, what it is for, its wall (an own photo in it), its text's colour, its widgets with their places and looks, and the tasks behind them, which name the sources they read as slots with their source only. Never an account's id or name, an account's settings, a sign-in, a key, a result, notes or what a check kept. A widget that reads a source of an MCP server, or an account whose source is not known, stays behind, and so does a text widget that takes a value from one (`left`). Refused when the file would be larger than 950,000 bytes (code `canvas file too large`).
         */
        "canvas.export": {
            input: {
                id: CanvasId;
            };
            output: {
                /**
                 * As contracts/canvas.schema.json.
                 */
                file: {
                    [k: string]: unknown;
                };
                /**
                 * How many of its widgets stay behind.
                 */
                left: number;
            };
        };
        /**
         * A new canvas, last, from a canvas file (contracts/canvas.schema.json), all in one write or nothing. Each slot is read with the one account of its source here that is usable (signed in, or needing no sign-in) and has every read and action the file's tasks make on that slot; with none, or more than one, the slot gets an account id of its own that no account has, kept with its source, so its task reads nothing until task.reconnect moves it to an account the person picks. A task's name already taken gets a number after it. A task comes in on, and runs once now, only when every slot it reads has an account here and it is a fixed run whose steps and check only read (no action, no tool of an MCP server); every other comes in off by hand: one that needs a source, uses AI or acts. The flows between two accounts it has here must be accepted as task.edit takes them, all of the file's in one list (code `flows not accepted` with them); a flow with a slot that has none is accepted at task.reconnect. Refused when the file is not one (code `canvas file invalid`: also a slot no task reads, a task no widget shows, two widgets that overlap, a value from a widget that is not in it, a source of an MCP server), is of a later format (`canvas file newer`), is too large (`canvas file too large`), or a task or widget does not fit this home's reads (`canvas file does not fit`); and as canvas.add and tile.add refuse (`canvases at most`, `tiles at most`, `wall invalid`).
         */
        "canvas.import": {
            input: {
                /**
                 * As contracts/canvas.schema.json; checked by the engine, which refuses it in a code.
                 */
                file: {
                    [k: string]: unknown;
                };
                /**
                 * Every flow of the file's tasks as they read on this home, as the refusal `flows not accepted` gave them.
                 */
                flows?: Flows;
            };
            output: {
                canvas: Canvas;
                tasks: {
                    name: string;
                    on: boolean;
                    /**
                     * The sources it reads that have no account here yet.
                     */
                    needs: string[];
                }[];
            };
        };
        /**
         * The engine's own Ed25519 public key, made first when there is none yet, for the host: the supervisor puts it on the connection engine's key list as `assistant-engine`, the id the engine signs its requests there with. It says the protocol number it speaks too, which the supervisor checks against its own before it takes the key. For the host only: never one of the commands a device may send through the front door.
         */
        "key.get": {
            input: {};
            output: {
                /**
                 * The device id it signs with at the connection engine.
                 */
                id: "assistant-engine";
                /**
                 * The raw 32-byte Ed25519 public key, base64url.
                 */
                publicKey: string;
                /**
                 * The protocol number this engine speaks (`PROTOCOL` in @yourcanvas/protocol/signing).
                 */
                protocol: number;
            };
        };
        /**
         * Before a restart, an update, a going back or a change of encryption, the host holds new runs and waits for the running ones to end (owner, 10 December 2026). With `on`, the engine starts no new run until `on` is false or it starts again: a scheduled run waits, a run by hand or a try is refused, a message in a conversation waits as one sent while it answers, and a conversation goes on after an approval later. It answers how many runs still go on; a run that waits for the person's approval of an action does not count. Asked again with `on` it holds still and answers anew. For the host only.
         */
        "runs.hold": {
            input: {
                on: boolean;
            };
            output: {
                /**
                 * Runs that go on now, not counting those that wait for the person's approval.
                 */
                running: number;
            };
        };
        /**
         * A stream: the connection stays open. The first line is the answer, with the time the stream began; then one line per event. With `after`, the events from that time on come first.
         */
        events: {
            input: {
                /**
                 * Replay the events at or after this time (an event's `at`); a client drops the ids it has. Without it, only new events come.
                 */
                after?: Time;
            };
            output: {
                at: Time;
            };
        };
    };
    event: {
        /**
         * Unique per event: a replay gives the same id again.
         */
        id: string;
        type: "run started" | "run queued" | "run has its harness" | "run finished" | "task proposal made" | "action waiting" | "action settled" | "aside changed" | "sign-in renewed" | "sign-in refused" | "message part" | "canvas changed" | "library changed" | "default changed" | "choice changed" | "run switched" | "can run changed" | "source proposal made" | "source proposal settled" | "name changed" | "message waiting" | "gallery checked" | "memory changed";
        at: Time;
        data: {
            [k: string]: unknown;
        };
    };
    events: {
        /**
         * A run began: its trigger fired.
         */
        "run started": {
            run: Id;
            task: string;
            kind: Kind;
            trigger: "person" | "schedule";
        };
        /**
         * A run began to wait for its harness.
         */
        "run queued": {
            run: Id;
            task: string;
        };
        /**
         * A run's turn on its harness came: its harness starts.
         */
        "run has its harness": {
            run: Id;
            task: string;
        };
        /**
         * A run ended, with its outcome.
         */
        "run finished": {
            run: Id;
            task: string;
            outcome: Outcome;
            /**
             * Its task.run asked for `quiet`: the device that ran it shows its end, so no notice goes out. Left out otherwise.
             */
            quiet?: true;
        };
        /**
         * An assistant made a task proposal. One settled since is not replayed.
         */
        "task proposal made": {
            proposal: Id;
            change: "new" | "change" | "settings" | "off" | "remove";
            name: string;
            from: {
                task: string;
                run: Id;
                [k: string]: unknown;
            };
        };
        /**
         * An assistant proposed adding a source; it waits for the person's yes or no (source-proposal.list, or the conversation's part).
         */
        "source proposal made": {
            proposal: Id;
            source: string;
            from: {
                task: string;
                run: Id;
                [k: string]: unknown;
            };
        };
        /**
         * A source proposal was added (the connection engine lists the source as added) or declined.
         */
        "source proposal settled": {
            proposal: Id;
            source: string;
            state: "added" | "declined";
        };
        /**
         * A run asked for an action; it waits for the person's approval in the connection engine.
         */
        "action waiting": {
            action: string;
            run: Id;
            account: string;
            operation: string;
            expiresAt: Time;
        };
        /**
         * What became of an action changed: running (approved), asking (MCP server question), denied, expired, done, failed, uncertain or gone. A replay gives only its latest status.
         */
        "action settled": {
            action: string;
            run: Id;
            status: "running" | "asking" | "denied" | "expired" | "done" | "failed" | "uncertain" | "gone";
        };
        /**
         * An item was set aside (tile.aside), or what became of its action changed: the task's widgets draw it again. A replay gives only its latest status.
         */
        "aside changed": {
            task: string;
            action: string;
            status: "pending" | "running" | "asking" | "denied" | "expired" | "done" | "failed" | "uncertain" | "gone";
        };
        /**
         * A harness's sign-in was taken in or refreshed. A replay gives only the latest per harness.
         */
        "sign-in renewed": {
            harness: Harness;
        };
        /**
         * The vendor refused to refresh a harness's sign-in: its tasks hold until a new one is taken in.
         */
        "sign-in refused": {
            harness: Harness;
        };
        /**
         * A part of the answer to a person's message, as the harness gave it: its text, or a tool call; or as the engine put it there: a question, an action, a task proposal. The only event that carries content: the assistant's text, which may hold what it read.
         */
        "message part": {
            conversation: Id;
            message: Id;
            run: Id;
            part: Part;
        };
        /**
         * A message the person sent while the conversation answered another: it waits (`waiting`), its turn started (`started`, with its message and run as conversation.send gives them), or the person took it back (`taken back`); a client reads the conversation again (conversation.get). A replay gives only each conversation's latest.
         */
        "message waiting": {
            conversation: Id;
            state: "waiting" | "started" | "taken back";
            /**
             * Once it started; null otherwise.
             */
            message: null | Id;
            /**
             * Once it started; null otherwise.
             */
            run: null | Id;
        };
        /**
         * A canvas, its placements or a tile on it changed, or it was removed: a client reads it again (canvas.get, canvas.list). A replay gives only each canvas's latest change.
         */
        "canvas changed": {
            canvas: CanvasId;
            removed: boolean;
        };
        /**
         * A tile was made, changed or thrown away, or put on or taken from a canvas: what the Library lists changed, so a client reads it again (library.list). Not when a tile's task ran: run finished says that. A replay gives only its latest change.
         */
        "library changed": {};
        /**
         * The person set the default assistant: a client reads it again (default.get). A replay gives only its latest change.
         */
        "default changed": {
            harness: Harness;
        };
        /**
         * The person set or cleared what they want to be called: every device shows the new name. A replay gives only its latest change.
         */
        "name changed": {
            name: PersonName;
        };
        /**
         * The person set a harness's choice of model and effort: a client reads it again (default.get). A replay gives only each harness's latest change.
         */
        "choice changed": {
            harness: Harness;
        };
        /**
         * A harness came to be able to run, or not: signed in, its sign-in refused, its model chosen or cleared (OpenCode), its limit used up or back. A replay gives only each harness's latest change.
         */
        "can run changed": {
            harness: Harness;
            canRun: boolean;
            /**
             * Why not, as a code of codes.json: not on this machine yet, not signed in, its sign-in refused, no model chosen (OpenCode, which never picks one itself), waiting for its limit.
             */
            why: null | "not prepared" | "harness not signed in" | "harness sign-in refused" | "no model" | "waits for limit";
            /**
             * Until when it cannot run, where that is known: its limit's time.
             */
            until: null | Time;
        };
        /**
         * The engine's checks of the gallery's widgets changed: a new list, or the same one checked again after a source or the catalogue changed; a client reads them again (gallery.checks), and the list when `serial` is not the one it has. A replay gives only the latest.
         */
        "gallery checked": {
            serial: number;
        };
        /**
         * The instructions, the switches, a fact or a proposal changed: a client reads instructions.get and memory.list again, and an open conversation its cards and Undo lines (conversation.get). It carries no text. A replay gives only the latest.
         */
        "memory changed": {
            changes: number;
        };
        /**
         * A run went to the other assistant in place of the default, which could not run ("switch"): from the default's harness, to the other's, and why, as a code. Each time it happens.
         */
        "run switched": {
            run: Id;
            task: string;
            from: Harness;
            to: Harness;
            reason: SwitchReason;
        };
    };
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "assistant".
 */
export interface Assistant {
    harness: Harness;
    /**
     * null: the harness's own choice.
     */
    model: string | null;
    /**
     * null: the harness's own.
     */
    effort: string | null;
    /**
     * The model was typed by hand: not from the list.
     */
    typed: boolean;
}
/**
 * An assistant: its harness (later an account takes its place), and a model and an effort by their own names from the harness's list (models.list); without them, the harness's own. A model typed by hand (`typed`) is not checked against the list, nor its effort.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "assistantIn".
 */
export interface AssistantIn {
    harness: Harness;
    model?: ModelName;
    effort?: ModelName;
    typed?: boolean;
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "default".
 */
export interface Default {
    /**
     * The default assistant's harness; null while there is none, when runs that start a harness hold ("choose your assistant in Settings").
     */
    harness: null | Harness;
    /**
     * When the default cannot run (not signed in, its sign-in refused, waiting for its limit, its model refused by the vendor): wait and say so, or go to switchTo.
     */
    cannotRun: "wait" | "switch";
    switchTo: null | Harness;
    /**
     * When it was set; null while none is set.
     */
    changedAt: null | Time;
    following: {
        /**
         * The tasks that start a harness and are not pinned: they run on the default.
         */
        tasks: number;
        /**
         * Per harness, its conversations: each keeps its harness, and its messages take that harness's choice.
         */
        conversations: {
            [k: string]: unknown;
        };
    };
    /**
     * Whether it can run now: signed in, its sign-in not refused, not waiting for its limit. null for the default while there is none.
     */
    canRun: boolean | null;
    /**
     * Why not, as a code of codes.json: not on this machine yet, not signed in, its sign-in refused, no model chosen (OpenCode, which never picks one itself), waiting for its limit.
     */
    why: null | "not prepared" | "harness not signed in" | "harness sign-in refused" | "no model" | "waits for limit";
    /**
     * Until when it cannot run, where that is known: its limit's time.
     */
    until: null | Time;
    /**
     * How many tasks' runs it holds now: of the tasks that would go to it, those with a run owed or due.
     */
    held: number;
    /**
     * While the default cannot run, the other harness that could run now in its place, with its choice: switchTo, else the first that can; null when none can, or the default can run.
     */
    other: null | Assistant;
    /**
     * Every harness the engine knows, by its name, with its own choice of model and effort (harness.choose) and whether it can run now.
     */
    harnesses: {
        [k: string]: {
            /**
             * null: the harness's own choice.
             */
            model: string | null;
            /**
             * null: the harness's own.
             */
            effort: string | null;
            /**
             * The model was typed by hand: not from the list.
             */
            typed: boolean;
            canRun: boolean;
            /**
             * Why not, as a code of codes.json: not on this machine yet, not signed in, its sign-in refused, no model chosen (OpenCode, which never picks one itself), waiting for its limit.
             */
            why: null | "not prepared" | "harness not signed in" | "harness sign-in refused" | "no model" | "waits for limit";
            /**
             * Until when it cannot run, where that is known: its limit's time.
             */
            until: null | Time;
            /**
             * How many tasks' runs it holds now: of the tasks that would go to it, those with a run owed or due.
             */
            held: number;
        };
    };
}
/**
 * Values of a task's settings (task.schema.json, settings), by their names.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "settingValues".
 */
export interface SettingValues {
    /**
     * A setting's value, as it is: a text, a list of texts, a number, an option's value, or true or false.
     */
    [k: string]: {
        [k: string]: unknown;
    };
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "result".
 */
export interface Result {
    task: string;
    run: Id;
    at: Time;
    markdown: string;
    json?: unknown;
}
/**
 * A tile as a client draws it with no further call: its view resolved from its task's latest result.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "drawnTile".
 */
export interface DrawnTile {
    id?: Id;
    task: string | null;
    view: Resolved;
    /**
     * It has a detail: a view of its own when opened, or a read per item, whose items carry keys (tile.open).
     */
    hasDetail: boolean;
    /**
     * Its keyed items can be set aside (tile.aside), with the control's words; left out when they cannot.
     */
    aside?: {
        verb: string;
        /**
         * Its action takes what the person types in the opened item's text field: it is set aside from there, never from a list's menu.
         */
        typed?: true;
    };
    /**
     * A text widget: drawn without a card, changed with Edit text. Left out for any other.
     */
    kind?: "text";
    /**
     * Its header's label, from the tile; left out when it has none, and the client shows the source line.
     */
    label?: string;
    /**
     * Its label's context, after a dot; left out when it has none.
     */
    sub?: string;
    /**
     * The line at its foot; left out when it has none.
     */
    foot?: string;
    /**
     * When the run that set the result began: how old the values are. null with no result.
     */
    at: number | null;
    /**
     * The run that set the result.
     */
    run: number | null;
    /**
     * What is wrong, read from the task's last run that ended; null when it went well.
     */
    problem: null | {
        kind: "never ran" | "sign in again" | "the site changed" | "a tool changed" | "only via browser" | "waits for your approval" | "did not finish";
        /**
         * That run's outcome; null when it never ran, or while its run waits for an approval.
         */
        outcome: Outcome1;
    };
    /**
     * A run of its task goes on now.
     */
    running: boolean;
    last: Last;
    waiting: Waiting;
    paused: Paused;
    /**
     * An action of its task's latest run that waits for the person's approval now (pending, not past its expiry), by the connection engine's id, also after that run ended (an agent run ends once it asked): what a button, a tap that runs and the ask strip open; the view has its ask strips only while one waits. null when none waits; left out by an engine before W8.
     */
    approval?: null | {
        action: string;
        run: Id;
        /**
         * What started that run: the person (a run by hand, the button's) or its schedule. The card opens by itself only for a run the person started.
         */
        trigger: "person" | "schedule";
    };
    /**
     * The source line, from the engine only: per account of the task, its source and name as the connection engine lists them now, null where it cannot be reached or has it not.
     */
    source: {
        account: string;
        source: string | null;
        name: string | null;
    }[];
}
/**
 * A view resolved from the task's latest result, as src/widget/resolve.ts makes it (Resolved): every binding its value ({ as, value, currency?, unit? }, null where the data has none), a text's words as parts ({ text }, { value }, { local }, { widget }), each list its items (at most its limit, each { block, key?, opens?, aside?, time?, past? }, key when an item opens with a read or is set aside, opens when it opens with a read, aside "waiting" while its set-aside's action waits; an item set aside and done is left out) and how many the list had (total), each block whose when does not hold left out (a block after one keeps its place in the tree as at), cases chosen, tones judged; the ask strips only while an approval waits; a text field (input) as { name, label, text, lines, most, for }, text what it starts with ("" for none). What the client draws with @yourcanvas/protocol/view.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "resolved".
 */
export interface Resolved {
    [k: string]: unknown;
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "taskEnd".
 */
export interface TaskEnd {
    run: Id;
    task: string;
    outcome: Outcome;
    /**
     * false when the run failed; a run its check ended ("nothing new") is ok.
     */
    ok: boolean;
    /**
     * Whether this run set the task's result.
     */
    resultSet: boolean;
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "proposal".
 */
export interface Proposal {
    id: Id;
    /**
     * For a change of settings only (change "settings"): the new value of each setting it changes, by its name; at the yes they are taken as task.settings takes them, and nothing else of the task changes. The person sees what changes against the task's settings as they are (a list's added and removed items). null for any other.
     */
    settings: null | SettingValues;
    change: "new" | "change" | "settings" | "off" | "remove";
    /**
     * The task it is about.
     */
    name: string;
    /**
     * The task as proposed, for a new task or a change.
     */
    task?: Task;
    /**
     * For a new task, the tile that shows it: as tileGiven, its task the proposed one, and size, the named size it comes at on each canvas (square when left out); made and placed when the person says yes. For a change to a tile (widget), its new tile, its task the proposed one. null otherwise, and when it offers options.
     */
    tile: null | ProposedTile;
    /**
     * Two or three tiles to choose from for a new task, each a different idea drawn on the same data, with one line on why; the person's yes names one (proposal.yes option). null when it offers one tile or none.
     */
    options: null | [
        {
            tile: ProposedTile;
            /**
             * One line on what this one is good for.
             */
            why: string;
        },
        {
            tile: ProposedTile;
            /**
             * One line on what this one is good for.
             */
            why: string;
        }
    ] | [
        {
            tile: ProposedTile;
            /**
             * One line on what this one is good for.
             */
            why: string;
        },
        {
            tile: ProposedTile;
            /**
             * One line on what this one is good for.
             */
            why: string;
        },
        {
            tile: ProposedTile;
            /**
             * One line on what this one is good for.
             */
            why: string;
        }
    ];
    /**
     * For an idea the assistant suggests for a widget that stands on a canvas (`suggest_changes`, after the person added it): what it is in a few words and one line why; it is a change to that widget (widget), tried with proposal.run and taken with proposal.yes like any. null for any other.
     */
    suggestion: null | Suggestion;
    /**
     * The tile it changes, by its id: at the yes its tile becomes the proposal's and its task the proposed one (new, or a change that may leave the task as it is), on the canvases it stands on; no canvas is named. null for any other.
     */
    widget: number | null;
    from: {
        task: string;
        run: Id;
    };
    at: Time;
    /**
     * For a change: the task's fields it changes, against the task as it is now; null for another change, or when the task is not there now.
     */
    changedFields: string[] | null;
    /**
     * The proposed task's flows, for a new task or a change; null for another change.
     */
    flows: Flows | null;
}
/**
 * A tile as tileGiven, its task the proposed one, with size: the named size it comes at.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "proposedTile".
 */
export interface ProposedTile {
    view: View;
    detail?: {
        [k: string]: unknown;
    };
    aside?: {
        [k: string]: unknown;
    };
    kind?: "text";
    label?: string;
    sub?: string;
    foot?: string;
    hidden?: string[];
    size?: SizeName;
    [k: string]: unknown;
}
/**
 * A view: a tree of building blocks bound to the task's result, as src/widget/blocks.ts names them (BLOCKS) and checks them in words: col, row, grid, repeat, timeline, thread, text, badge, dot, delta, avatar, image, icon, spark, bars, meter, table, check, add, button, ask, input; each with its props, roles and tones, never a colour, a size, a font or markup; at most 60 blocks and 6 deep. A value is fixed words, a number, { "$from", "path", "as"? } (a fixed run's step), { "$result", "as"? } (one question or an agent run), { "$item" } (in a list's item), { "$open" } (in an opened item's view), a count, cases, a local value or (a text's parts) another widget's value; as is text, number (with unit), amount (with currency), time, relative or picture; a number or an amount may have decimals (0 to 4, always that many). widget.schema.json's block is the same tree without $result, a button, an ask strip or a tap that runs.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "view".
 */
export interface View {
    [k: string]: unknown;
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "suggestion".
 */
export interface Suggestion {
    /**
     * The idea in a few words, in the person's language: "Tell me when someone waits 3 days".
     */
    title: string;
    /**
     * One line on what it changes: "A notice on your phone, once per client".
     */
    why: string;
}
/**
 * A tile on a canvas: its place in each form, and its look there.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "placement".
 */
export interface Placement {
    id: Id;
    canvas: CanvasId;
    tile: Id;
    look: string;
    places: Places;
}
/**
 * A widget's place in each form.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "places".
 */
export interface Places {
    wide: Place;
    medium: Place;
    narrow: Place;
}
/**
 * Where a widget stands in one form, in cells from the top left: x, y its top left, w and h how many columns and rows it spans: from one unit to four in that form (grid), no wider than the form. Inside the form's columns and the grid's rows; the engine refuses in words what does not fit.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "place".
 */
export interface Place {
    x: number;
    y: number;
    w: number;
    h: number;
}
/**
 * An assistant's proposal to add a source: one from the connection engine's catalogue, or one it wrote (`written`). This engine never adds it: the person's device does, at the connection engine.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "sourceProposal".
 */
export interface SourceProposal {
    id: Id;
    /**
     * The source's id in the catalogue; for a written one, the id it is imported as (`imported.` and its own).
     */
    source: string;
    /**
     * Only on a source the assistant wrote: the person looks at it in the import dialog (its file from source-proposal.file, through POST /packages/shared and /packages/import), not reviewed, marked as made by their assistant. added once the connection engine has this very copy imported.
     */
    written?: true;
    /**
     * The assistant's one sentence, its own words: show it as the assistant's, apart from the facts.
     */
    why: string;
    /**
     * added only once the connection engine listed the source as added; one waits per source at a time.
     */
    state: "waiting" | "added" | "declined";
    from: {
        /**
         * `conversation <id>`: the conversation of the message.
         */
        task: string;
        run: Id;
    };
    at: Time;
    /**
     * When it was added or declined; null while it waits.
     */
    settledAt: number | null;
    /**
     * What the source is, from the catalogue as the connection engine lists it now, in English; null when it cannot be read or no longer holds it. For a written one, from its own file.
     */
    facts: null | {
        id: string;
        name: string;
        kind: "signed-in" | "open" | "imap";
        countries?: string[];
        /**
         * Whether the person signs in to its site for it.
         */
        signIn: boolean;
        operations: {
            title: string;
            effect: "read" | "action";
            /**
             * What goes where, in plain words, as the source says.
             */
            sends?: string;
        }[];
    };
}
/**
 * One run as the log keeps it: never content, never a token.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "run".
 */
export interface Run {
    id: Id;
    task: string;
    trigger: "person" | "schedule";
    kind: Kind;
    startedAt: Time;
    endedAt: number | null;
    outcome: Outcome1;
    operations: {
        account?: string;
        operation: string;
        /**
         * verified, failed, asked, answered, refused or no answer.
         */
        outcome: string;
    }[];
    approvals: Action[];
    addresses: {
        host: string;
        port: number;
        allowed: boolean;
        forwarded?: true;
    }[];
    /**
     * The person's settings that made the run less shielded, by name.
     */
    lessShielded: string[];
    toolsLeft: string[];
    check: null | {
        items: number;
        new?: number;
        changed?: number;
        matches?: number;
    };
    /**
     * For a run the schedule started: the earliest time it was due for.
     */
    dueAt: number | null;
    missed: number;
    dueTimes: number;
    turns: number | null;
    /**
     * The model the run asked its harness for, by its own name; null for the harness's own.
     */
    model: string | null;
    /**
     * The effort the run asked its harness for, by the model's own name; null for the harness's own.
     */
    effort: string | null;
    /**
     * The model that answered, where the harness's stream names it (Claude Code's does, Codex's does not).
     */
    answeredBy: string | null;
    /**
     * The harness it went to; null for a fixed run, or one that held before it had one.
     */
    harness: null | Harness;
    /**
     * The default's harness it went in place of, and why that one could not run; null when it went to its own.
     */
    switchedFrom: null | {
        harness: Harness;
        reason: SwitchReason;
    };
    /**
     * The efforts its model calls carried, as the forwarder read them; one that differs from `effort` is said in the outcome.
     */
    effortSent: string | null;
    /**
     * How long it waited for its harness, in ms.
     */
    queued: number | null;
    /**
     * When it began to wait for its harness.
     */
    queuedAt: number | null;
    /**
     * When its turn on its harness came.
     */
    harnessAt: number | null;
    limitNearly: null | Harness;
    notesChanged: boolean;
    resultSet: boolean;
}
/**
 * An action a run asked for, as this engine follows it; never its input.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "action".
 */
export interface Action {
    /**
     * The connection engine's id of the action.
     */
    id: string;
    run: Id;
    account: string;
    operation: string;
    expiresAt: Time;
    /**
     * pending: waiting for the person's approval; asking: running, its MCP server waits on the person's answer; gone: the connection engine no longer has it.
     */
    status: "pending" | "running" | "asking" | "denied" | "expired" | "done" | "failed" | "uncertain" | "gone";
    askedAt: number;
    /**
     * When the engine last saw its status change; null while it never did.
     */
    statusAt: number | null;
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "queued".
 */
export interface Queued {
    run: Id;
    task: string;
    kind: Kind;
    /**
     * The harness it has or waits for; null for a run that has not reached its harness's queue (a fixed run, a check under way).
     */
    harness: null | Harness;
    startedAt: Time;
    queuedAt: number | null;
}
/**
 * One harness sign-in in a throw-away agent VM, as a person's device follows it. Nothing the harness prints is in it but the link and the one-time code; never a token.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "signInVm".
 */
export interface SignInVm {
    harness: SignsIn;
    state: "starting" | "waiting for you" | "signing in" | "done" | "refused" | "timed out" | "cancelled";
    /**
     * The address to open, as the harness printed it; null once it ended.
     */
    link: string | null;
    /**
     * The one-time code to type on that page, where the harness shows one (Codex, OpenCode); null otherwise.
     */
    code: string | null;
    /**
     * Whether the harness wants a code pasted back with sign-in.answer (Claude Code: the code its last page shows).
     */
    asksForCode: boolean;
    startedAt: Time;
    /**
     * When the engine gives up waiting for the person.
     */
    endsAt: Time;
    /**
     * Why it ended other than done, as a code with its values (codes.json).
     */
    reason: null | Coded;
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "settingsOf".
 */
export interface SettingsOf {
    harness: Harness;
    /**
     * The person's model address, which the forwarder passes the model calls on to.
     */
    model: string | null;
    /**
     * The settings on the shielding list, by name: the harness's runs are less shielded.
     */
    shielding: string[];
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "conversation".
 */
export interface Conversation {
    id: Id;
    harness: Harness;
    title: string | null;
    startedAt: Time;
    /**
     * When the person sent its newest message; null before the first.
     */
    lastAt: null | Time;
    /**
     * How many messages the person sent in it.
     */
    messages: number;
    /**
     * The run that answers its latest message while that goes on; null otherwise.
     */
    running: number | null;
    /**
     * The message the person sent while it answered another, waiting to run as its next turn. Left out when none waits.
     */
    waiting?: WaitingMessage;
}
/**
 * A message the person sent while the conversation answered another (one at most): it runs as the conversation's next turn once that answer ends, also when it was stopped, before any turn the engine starts on its own (after an action settled, after a widget was added), unless the person takes it back (conversation.take-back). It is kept across a restart of the engine: one that waited behind a turn the restart cut off runs once the engine is up, so a conversation never sits idle with a message waiting. The assistant is told that the person wrote it before seeing the answer it waited behind, so when that answer asked a question (`ask_question`), the message is not the answer to it.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "waitingMessage".
 */
export interface WaitingMessage {
    /**
     * What the person wrote.
     */
    text: string;
    sentAt: Time;
    /**
     * The tiles it is about, in their order (as conversation.send took them); [] for none. They are drawn as they were when it was sent.
     */
    widgets: Id[];
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "message".
 */
export interface Message {
    id: Id;
    /**
     * The agent run that answers it, in the log as a run of `conversation <id>`.
     */
    run: Id;
    /**
     * What the person wrote; for a turn the engine started (suggests, continues), the engine's own words to the assistant, which a client does not show as the person's.
     */
    text: string;
    /**
     * For the one short turn the engine starts in a conversation right after the person added a widget from its task proposal: that widget's id. The assistant offers its ideas for it there (`suggest_changes`). null for a message the person sent.
     */
    suggests: number | null;
    /**
     * For the turn the engine starts in a conversation once an action it asked for settled (done, failed, uncertain) after the person approved it: that action's id, the connection engine's. The assistant reads what came of it (`get_action`) and goes on. null for any other message.
     */
    continues: string | null;
    /**
     * The widgets the person sent the message about ("Ask your assistant" on a widget), in their order, as they were when it was sent; [] for none.
     *
     * @maxItems 5
     */
    widgets: [] | [AskedWidget] | [AskedWidget, AskedWidget] | [AskedWidget, AskedWidget, AskedWidget] | [AskedWidget, AskedWidget, AskedWidget, AskedWidget] | [AskedWidget, AskedWidget, AskedWidget, AskedWidget, AskedWidget];
    sentAt: Time;
    /**
     * The harness's final message; null while it is written, or when the run ended without one.
     */
    answer: string | null;
    /**
     * How its run ended, as a run's outcome; null while it goes on.
     */
    outcome: Outcome1;
    /**
     * When its run began to wait for its harness, as run.get gives it; null when it started none.
     */
    queuedAt: number | null;
    /**
     * When its run's turn on its harness came and the harness started; null before, or when it started none.
     */
    harnessAt: number | null;
    /**
     * When its run ended; null while it goes on. With sentAt and the parts' times, how long it worked and each step.
     */
    endedAt: number | null;
    /**
     * The answer's parts as they came, each with its time, as the events gave them; a part that names an action or a task proposal with what it is `now`.
     */
    parts: {
        at: Time;
        part: Part;
        now?: PartNow;
    }[];
}
/**
 * A widget a message is about, as it was when the message was sent: what its assistant got with it. Never a secret: sources and accounts by their names only.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "askedWidget".
 */
export interface AskedWidget {
    tile: Id;
    /**
     * The placement it was drawn from: its canvas and its size.
     */
    placement: Id;
    /**
     * Its name as the person knows it: its label, else its source line; empty for one with neither, such as a text widget, which a client names in its own words.
     */
    name: string;
    /**
     * A text widget. Left out for any other.
     */
    kind?: "text";
    /**
     * The name of the canvas it stood on; null when that canvas was gone as it was sent.
     */
    canvas: string | null;
    /**
     * What it reads, one line per account: the source's name and the account's ("Google Calendar, anna@example.com"); [] for a widget that reads nothing.
     */
    sources: string[];
    /**
     * What it showed: its own words as drawn, in one line; empty when it showed none.
     */
    shows: string;
    /**
     * Whether the home kept a picture of it (conversation.picture gives it); false when the drawing could not be made.
     */
    picture: boolean;
    /**
     * It stands on no canvas now: taken off its last, or thrown away.
     */
    removed: boolean;
}
/**
 * One line of the change to the instructions, from the text the proposal was made from to the new: removed (-), added (+), or the same ( ).
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "instructionsLine".
 */
export interface InstructionsLine {
    mark: "-" | "+" | " ";
    line: string;
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "canvas".
 */
export interface Canvas {
    id: CanvasId;
    name: string;
    wall: Wall;
    /**
     * What it is for; null when it was not asked (a canvas made by New canvas, or before 8 December 2026).
     */
    purpose: Purpose | null;
    /**
     * The colour of the canvas's text: its day, its sentence and its tiles' words.
     */
    text: Colour;
    /**
     * Its place among the canvases, from 0.
     */
    position: number;
    changedAt: Time;
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "canvasOut".
 */
export interface CanvasOut {
    canvas: Canvas;
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "leftOn".
 */
export interface LeftOn {
    id: CanvasId;
    /**
     * The tasks this switched off: no tile on a canvas shows them any more.
     */
    tasksOff: string[];
    /**
     * The text widgets with no task this took from their last canvas, by their tile's id: thrown away, not kept in the Library. To undo, tile.add makes each again.
     */
    thrownAway: Id[];
}
/**
 * One form's whole layout of a canvas, which a client takes as it is.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "layoutOut".
 */
export interface LayoutOut {
    canvas: CanvasId;
    form: Form;
    /**
     * Every placement on the canvas, by id, with its place in this form.
     */
    layout: {
        id: Id;
        x: number;
        y: number;
        w: number;
        h: number;
    }[];
}
/**
 * A tile (widget format 5): { task, view, label?, sub?, foot?, detail?, aside?, kind?, hidden? }. task: the task whose latest result it shows, or null for fixed words and local values only. label, sub and foot: its header's fixed words, each left out when it has none: what it is (at most 30 characters), its context after a dot (30), a line at its foot (80). view: a tree of building blocks ($defs/view). detail: what opening it shows, { view?, open? }: view, a tree of its own (else its view, with all its list's items); open, { read: { account, operation, input? }, view }: a read of one of the task's accounts run when an item with tap open is tapped, its input values as they are or the item's ({ "$item": <path> }), and a view of the item ($item) and what the read gave ($open). kind: text, a text widget: the person's own words, with no header, no detail, no part turned off and nothing that acts. hidden: the parts turned off, by their slots' names, which the engine resolves out of its trees and keeps in them. A button, an ask strip or a tap that runs needs a task that asks for an action (an action step, or an agent run); a button's words never say what the approval says. A gallery widget only reads. Checked by the engine, which refuses in words what does not fit; a source, icon or account is never a tile's. aside (widget format 8): setting an item of the list it opens with aside, { verb, act: { account, operation, input? }, back }: verb the control's words (at most 24 characters, such as Archive); act an action of the account that list came from, its input values as they are or the item's ({ "$item": <dotted path> }); back 1 to 5 fields of the item whose values, when they change, bring a done item back. The item leaves the list once its action is done (tile.aside). A text field (input, only in detail.open.view, for one item): { type: "input", name, label, for, value?, lines?, most? }; for "action" its text goes into aside.act.input as { "$input": <its name> } and every such field is taken there; for "ai" the person asks the task's AI step for the item's value again (tile.again), the opening list's items coming from that step.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "tileGiven".
 */
export interface TileGiven {
    task?: string | null;
    view: View;
    detail?: {
        [k: string]: unknown;
    };
    aside?: {
        [k: string]: unknown;
    };
    kind?: "text";
    label?: string;
    sub?: string;
    foot?: string;
    hidden?: string[];
    [k: string]: unknown;
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "tileOut".
 */
export interface TileOut {
    tile: Tile;
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "tile".
 */
export interface Tile {
    id: Id;
    task: string | null;
    view: View;
    /**
     * What opening it shows, as tileGiven; left out when it has none.
     */
    detail?: {
        [k: string]: unknown;
    };
    /**
     * Setting one of its items aside, as tileGiven; left out when it has none.
     */
    aside?: {
        [k: string]: unknown;
    };
    /**
     * A text widget; left out for any other.
     */
    kind?: "text";
    /**
     * Its header's label; left out when it has none.
     */
    label?: string;
    /**
     * Its label's context, after a dot; left out when it has none.
     */
    sub?: string;
    /**
     * The line at its foot; left out when it has none.
     */
    foot?: string;
    /**
     * The parts turned off (Customise), by their slots' names: each a slot in its view or detail, each once; resolved out of its trees before they are drawn, kept in them, so each comes back when it is turned on. Never every part of its view. Left out when none is.
     */
    hidden?: string[];
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "placementOut".
 */
export interface PlacementOut {
    placement: Placement;
}
/**
 * What the engine derives from a widget file, for a client to show: never written in the file.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "widgetDerived".
 */
export interface WidgetDerived {
    id: string;
    version: number;
    /**
     * The sources it needs: its steps', and places when it asks for a place; each whether it is added and needs a sign-in, from the catalogue (one the catalogue does not hold is added when the connection engine lists its reads, its signIn null), and how its steps were checked: in full against its listed reads, or, not added yet, only that each read is in the catalogue and a read, the rest (inputs, the tile's paths) when added.
     */
    sources: {
        id: string;
        added: boolean;
        signIn: boolean | null;
        checked: "in full" | "when added";
        any?: string;
        matching?: string[];
    }[];
    reads: {
        source: string;
        operation: string;
        title: string | null;
    }[];
    /**
     * Every value a step's input holds as it is, not an answer or an earlier step's output: what the widget always sends to that read, for a screen to show instead of the file's own words. A value is as the file has it: a text, number, true, false, null, or a list or object of these.
     */
    fixedInputs: {
        source: string;
        operation: string;
        field: string;
        value: unknown;
    }[];
    /**
     * How often it reads, from its schedule, for the client to say in the person's language: every interval freq.
     */
    often: {
        freq: "minutely" | "hourly" | "daily" | "weekly" | "monthly" | "yearly";
        interval: number;
    };
    /**
     * Whether it uses AI: a widget file is a fixed run, so never.
     */
    ai: false;
}
/**
 * Which runs read the person's instructions and memory (Settings, Instructions & Memory), all on by default. A conversation always reads both, an AI list step neither. Memory in one question is a slice of at most 1 KB; in an agent run at most 4 KB, and search_memory.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "memoryUses".
 */
export interface MemoryUses {
    instructions: RunSwitches;
    memory: RunSwitches;
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "runSwitches".
 */
export interface RunSwitches {
    oneQuestion: boolean;
    agentRun: boolean;
}
/**
 * One fact of the person's memory: one line of at most 300 characters. `account` is the scoped account's name, null when the connection engine no longer lists it (the fact is then in no run). `from`: typed or last edited by the person, saved at once by `remember`, or accepted by the person from a proposal; the last two with their conversation while that is kept.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "fact".
 */
export interface Fact {
    id: Id;
    text: string;
    scope: FactScope;
    account: string | null;
    /**
     * A pinned fact goes first into every slice.
     */
    pinned: boolean;
    at: Time;
    from: "person" | "remembered" | "accepted";
    conversation: null | Id;
}
/**
 * A proposal still waiting in a conversation, as Settings shows it under Pending suggestions: the same card and the same answers (memory.accept, memory.decline) as in the chat. Its conversation by id and title.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "waitingProposal".
 */
export interface WaitingProposal {
    id: Id;
    kind: "instructions" | "memory";
    at: Time;
    why: string;
    conversation: {
        id: Id;
        title: string | null;
    };
    /**
     * What it was made from changed since: only Dismiss applies.
     */
    stale: boolean;
    lines: null | InstructionsLine[];
    changes: null | MemoryChange[];
}
/**
 * A harness's own choice of model and effort, which every run on it asks for; null for the harness's own.
 *
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "choice".
 */
export interface Choice {
    /**
     * null: the harness's own choice.
     */
    model: string | null;
    /**
     * null: the harness's own.
     */
    effort: string | null;
    /**
     * The model was typed by hand: not from the list.
     */
    typed: boolean;
}
/**
 * This interface was referenced by `AssistantEngine`'s JSON-Schema
 * via the `definition` "canRun".
 */
export interface CanRun {
    /**
     * Whether it can run now: signed in, its sign-in not refused, not waiting for its limit. null for the default while there is none.
     */
    canRun: boolean | null;
    /**
     * Why not, as a code of codes.json: not on this machine yet, not signed in, its sign-in refused, no model chosen (OpenCode, which never picks one itself), waiting for its limit.
     */
    why: null | "not prepared" | "harness not signed in" | "harness sign-in refused" | "no model" | "waits for limit";
    /**
     * Until when it cannot run, where that is known: its limit's time.
     */
    until: null | Time;
    /**
     * How many tasks' runs it holds now: of the tasks that would go to it, those with a run owed or due.
     */
    held: number;
    [k: string]: unknown;
}
