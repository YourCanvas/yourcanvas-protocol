/**
 * This interface was referenced by `Codes`'s JSON-Schema
 * via the `definition` "coded".
 */
export type Coded = {
    code: "internal";
    kind?: Kind;
    where: "supervisor" | "connection engine" | "assistant engine";
} | {
    code: "engine unreachable";
    kind?: Kind;
    engine: "connection engine" | "assistant engine";
} | {
    code: "engine stopping";
    kind?: Kind;
} | {
    code: "engine starting";
    kind?: Kind;
} | {
    code: "clock differs";
    kind?: Kind;
} | {
    code: "protocol differs";
    kind?: Kind;
    /**
     * The protocol number the asking side sent, or null when it sent none.
     */
    sent: number | null;
    /**
     * The newest protocol number of the side that refused (`PROTOCOL`).
     */
    reads: number;
    /**
     * The oldest protocol number the side that refused still answers (`OLDEST_PROTOCOL`).
     */
    oldest: number;
} | {
    code: "home address";
    kind?: Kind;
    reason: "invalid" | "unavailable" | "certificate" | "limit" | "local" | "network";
} | {
    code: "home older";
    kind?: Kind;
} | {
    code: "settings invalid";
    kind?: Kind;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    code: "no such account";
    kind?: Kind;
} | {
    code: "home locked";
    kind?: Kind;
} | {
    code: "device revoked";
    kind?: Kind;
    /**
     * A time in ms, or null.
     */
    at: number | null;
} | {
    code: "device not paired";
    kind?: Kind;
} | {
    code: "device not on key list";
    kind?: Kind;
} | {
    code: "pairing reset";
    kind?: Kind;
} | {
    code: "pairing code wrong";
    kind?: Kind;
} | {
    code: "device name invalid";
    kind?: Kind;
    max: number;
} | {
    code: "first device only";
    kind?: Kind;
} | {
    code: "password empty";
    kind?: Kind;
} | {
    code: "password wrong";
    kind?: Kind;
} | {
    code: "phrase wrong";
    kind?: Kind;
} | {
    code: "phrase word count";
    kind?: Kind;
    count: number;
} | {
    code: "phrase word unknown";
    kind?: Kind;
    word: number;
} | {
    code: "phrase not waiting";
    kind?: Kind;
} | {
    code: "phrase for another device";
    kind?: Kind;
} | {
    code: "phrase words wrong";
    kind?: Kind;
    first: number;
    second: number;
} | {
    code: "not remembered";
    kind?: Kind;
} | {
    code: "nothing remembered";
    kind?: Kind;
} | {
    code: "too many tries";
    kind?: Kind;
    retryAfter: number;
} | {
    code: "encryption busy";
    kind?: Kind;
} | {
    code: "no newer release";
    kind?: Kind;
} | {
    code: "no updates here";
    kind?: Kind;
} | {
    code: "update busy";
    kind?: Kind;
} | {
    code: "update did not start";
    kind?: Kind;
} | {
    code: "nothing to go back to";
    kind?: Kind;
} | {
    code: "encryption off";
    kind?: Kind;
} | {
    code: "encryption on";
    kind?: Kind;
} | {
    code: "already unlocked";
    kind?: Kind;
} | {
    code: "conversion stopped";
    kind?: Kind;
    turning: "on" | "off";
} | {
    code: "login empty";
    kind?: Kind;
    field: "username" | "password";
} | {
    code: "login too long";
    kind?: Kind;
    field: "username" | "password";
    max: number;
} | {
    code: "login not one line";
    kind?: Kind;
    field: "username" | "password";
} | {
    code: "login saved already";
    kind?: Kind;
} | {
    code: "no login saved";
    kind?: Kind;
    field?: "username" | "password";
} | {
    code: "no saved logins";
    kind?: Kind;
} | {
    code: "saved password used";
    kind?: Kind;
} | {
    code: "saved login wrong page";
    kind?: Kind;
} | {
    code: "account signed in already";
    kind?: Kind;
} | {
    code: "account not signed in";
    kind?: Kind;
} | {
    code: "account sign-in ended";
    kind?: Kind;
} | {
    code: "account service unreachable";
    kind?: Kind;
} | {
    code: "account service error";
    kind?: Kind;
    status?: number;
} | {
    code: "account gone";
    kind?: Kind;
} | {
    code: "account sign-in timed out";
    kind?: Kind;
} | {
    code: "account sign-in declined";
    kind?: Kind;
} | {
    code: "account sign-in refused";
    kind?: Kind;
} | {
    code: "account sign-in not kept";
    kind?: Kind;
} | {
    code: "account signed out here only";
    kind?: Kind;
} | {
    code: "gallery needs sign-in";
    kind?: Kind;
} | {
    code: "gallery needs sign-in again";
    kind?: Kind;
} | {
    code: "gallery too often";
    kind?: Kind;
    retryAfter?: number;
} | {
    code: "gallery no widget";
    kind?: Kind;
} | {
    code: "gallery unreachable";
    kind?: Kind;
} | {
    code: "gallery error";
    kind?: Kind;
    status?: number;
} | {
    code: "gallery format unknown";
    kind?: Kind;
} | {
    code: "account removed";
    kind?: Kind;
} | {
    code: "source removed";
    kind?: Kind;
} | {
    code: "source withdrawn";
    kind?: Kind;
    reason: string;
} | {
    code: "source added already";
    kind?: Kind;
} | {
    code: "shared source refused";
    kind?: Kind;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    code: "shared source newer";
    kind?: Kind;
    format: number;
    reads: number;
} | {
    code: "shared source unreachable";
    kind?: Kind;
    /**
     * Why, in plain English: it may name the address, never a body.
     */
    detail: string;
} | {
    code: "source not in catalogue";
    kind?: Kind;
} | {
    code: "source is an mcp server";
    kind?: Kind;
} | {
    code: "source not added";
    kind?: Kind;
    source?: string;
} | {
    code: "account busy";
    kind?: Kind;
} | {
    code: "account exists";
    kind?: Kind;
    /**
     * The id of the account that is there, which a client takes instead (a connection with a secret setting lists that setting without its value, so it cannot be matched by its settings).
     */
    account?: string;
} | {
    code: "connection name missing";
    kind?: Kind;
} | {
    code: "test all running";
    kind?: Kind;
} | {
    code: "sign-in under way";
    kind?: Kind;
} | {
    code: "sign-in ended";
    kind?: Kind;
    state: string;
} | {
    code: "paste too long";
    kind?: Kind;
    max: number;
} | {
    code: "browser not open";
    kind?: Kind;
} | {
    code: "no such action";
    kind?: Kind;
} | {
    code: "action not waiting";
    kind?: Kind;
    status?: string;
} | {
    code: "action pace";
    kind?: Kind;
    nextAt: string;
} | {
    code: "action off";
    kind?: Kind;
} | {
    code: "approval refused";
    kind?: Kind;
} | {
    code: "grant refused";
    kind?: Kind;
} | {
    code: "approval expired";
    kind?: Kind;
} | {
    code: "sign-in cancelled";
    kind?: Kind;
} | {
    code: "engine stopped";
    kind?: Kind;
} | {
    code: "sign-in timed out";
    kind?: Kind;
    check: "other account" | "robot check" | "not signed in" | "page unclear" | "check failed";
} | {
    code: "other account";
    kind?: Kind;
    account: string;
} | {
    code: "robot check";
    kind?: Kind;
} | {
    code: "not signed in";
    kind?: Kind;
} | {
    code: "page unclear";
    kind?: Kind;
} | {
    code: "check failed";
    kind?: Kind;
} | {
    code: "catalogue unreachable";
    kind?: Kind;
    first: boolean;
} | {
    code: "catalogue refused";
    kind?: Kind;
    first: boolean;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    code: "catalogue not kept";
    kind?: Kind;
    first: boolean;
} | {
    code: "catalogue newer";
    kind?: Kind;
    first: boolean;
    format: number;
    reads: number;
} | {
    code: "no such task";
    kind?: Kind;
    task: string;
} | {
    code: "task exists";
    kind?: Kind;
    task: string;
} | {
    code: "task running";
    kind?: Kind;
    task: string;
} | {
    code: "home restarting";
    kind?: Kind;
} | {
    code: "task shown by tiles";
    kind?: Kind;
    task: string;
    tiles: number;
} | {
    code: "task only in library";
    kind?: Kind;
    task: string;
} | {
    code: "proposal running";
    kind?: Kind;
} | {
    code: "no assistant";
    kind?: Kind;
} | {
    code: "conversation busy";
    kind?: Kind;
} | {
    code: "widget gone";
    kind?: Kind;
} | {
    code: "conversation idle";
    kind?: Kind;
} | {
    code: "message waiting";
    kind?: Kind;
} | {
    code: "nothing waiting";
    kind?: Kind;
} | {
    code: "account lacks operations";
    kind?: Kind;
    /**
     * @minItems 1
     */
    operations: [string, ...string[]];
} | {
    code: "other source";
    kind?: Kind;
} | {
    code: "source unknown";
    kind?: Kind;
} | {
    code: "source proposal declined";
    kind?: Kind;
} | {
    code: "source proposal added";
    kind?: Kind;
} | {
    code: "canvas full";
    kind?: Kind;
    max: number;
} | {
    code: "canvas no room";
    kind?: Kind;
    form: string;
} | {
    code: "tiles at most";
    kind?: Kind;
    max: number;
} | {
    code: "canvases at most";
    kind?: Kind;
    max: number;
} | {
    code: "canvas name twice";
    kind?: Kind;
} | {
    code: "tile on canvas already";
    kind?: Kind;
} | {
    code: "name invalid";
    kind?: Kind;
    max: number;
} | {
    code: "harness sign-in under way";
    kind?: Kind;
    harness: "claude code" | "codex" | "opencode";
} | {
    code: "harness asks no code";
    kind?: Kind;
    harness: "claude code" | "codex" | "opencode";
} | {
    code: "harness sign-in not waiting";
    kind?: Kind;
    harness: "claude code" | "codex" | "opencode";
} | {
    code: "harness code wrong";
    kind?: Kind;
} | {
    code: "harness sign-in invalid";
    kind?: Kind;
    harness: "claude code" | "codex" | "opencode";
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    code: "harness sign-in none";
    kind?: Kind;
    harness: "claude code" | "codex" | "opencode";
} | {
    code: "harness sign-in refreshed";
    kind?: Kind;
    harness: "claude code" | "codex" | "opencode";
} | {
    code: "model not in list";
    kind?: Kind;
    harness: "claude code" | "codex" | "opencode";
    model: string;
} | {
    code: "effort misfit";
    kind?: Kind;
    harness: "claude code" | "codex" | "opencode";
    model: string | null;
    effort: string;
    efforts: string[];
} | {
    code: "sign-in vm not ready";
    kind?: Kind;
} | {
    code: "harness sign-in timed out";
    kind?: Kind;
    minutes: number;
} | {
    code: "harness code not taken";
    kind?: Kind;
    harness: "claude code" | "codex" | "opencode";
} | {
    code: "harness sign-in stopped";
    kind?: Kind;
} | {
    code: "harness ended without sign-in";
    kind?: Kind;
    harness: "claude code" | "codex" | "opencode";
} | {
    code: "harness sign-in not kept";
    kind?: Kind;
} | {
    code: "not prepared";
    kind?: Kind;
} | {
    code: "harness not signed in";
    kind?: Kind;
} | {
    code: "harness sign-in refused";
    kind?: Kind;
} | {
    code: "no model";
    kind?: Kind;
} | {
    code: "waits for limit";
    kind?: Kind;
} | {
    code: "model refused";
    kind?: Kind;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    code: "task invalid";
    kind?: Kind;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    code: "widget would not fit";
    kind?: Kind;
    /**
     * The widget's number, named when it has no title.
     */
    tile: number;
    /**
     * The widget's title as the person sees it, when it has one.
     */
    widget?: string;
} | {
    code: "tile invalid";
    kind?: Kind;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    code: "opens no item";
    kind?: Kind;
} | {
    code: "sets no item aside";
    kind?: Kind;
} | {
    code: "typed wrong";
    kind?: Kind;
} | {
    code: "asks nothing again";
    kind?: Kind;
} | {
    code: "action refused";
    kind?: Kind;
    reason: string;
} | {
    code: "opens no more";
    kind?: Kind;
} | {
    code: "item gone";
    kind?: Kind;
} | {
    code: "open failed";
    kind?: Kind;
    /**
     * What became of the read that opens the item.
     */
    outcome: Outcome;
} | {
    code: "wall invalid";
    kind?: Kind;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    code: "city invalid";
    kind?: Kind;
    max: number;
} | {
    code: "zone invalid";
    kind?: Kind;
} | {
    code: "looks secret";
    kind?: Kind;
} | {
    code: "too long";
    kind?: Kind;
    max: number;
} | {
    code: "memory full";
    kind?: Kind;
    max: number;
} | {
    code: "instructions changed";
    kind?: Kind;
} | {
    code: "fact changed";
    kind?: Kind;
} | {
    code: "proposal settled";
    kind?: Kind;
} | {
    code: "canvas file invalid";
    kind?: Kind;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    code: "canvas file newer";
    kind?: Kind;
    version: number;
} | {
    code: "canvas file too large";
    kind?: Kind;
    max: number;
} | {
    code: "canvas file does not fit";
    kind?: Kind;
    /**
     * The widget's title as the file has it, when it has one.
     */
    widget?: string;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    code: "flows not accepted";
    kind?: Kind;
    flows: {
        [k: string]: unknown;
    }[];
} | {
    code: "widget invalid";
    kind?: Kind;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    code: "widget newer";
    kind?: Kind;
    format: number;
    reads: number;
} | {
    code: "widget against the rules";
    kind?: Kind;
    /**
     * `reads`: it has more reads than `limit`. `often`: it refreshes more often than every `limit` minutes, the least for its sources.
     */
    rule: "reads" | "often";
    limit: number;
} | {
    code: "widget cannot make";
    kind?: Kind;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    code: "widget cannot share";
    kind?: Kind;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    code: "connect off";
    kind?: Kind;
} | {
    code: "connect busy";
    kind?: Kind;
} | {
    code: "connect name gone";
    kind?: Kind;
} | {
    code: "connect homes at most";
    kind?: Kind;
    max: number;
} | {
    code: "connect challenge too often";
    kind?: Kind;
} | {
    code: "connect clock differs";
    kind?: Kind;
    now: number;
} | {
    code: "connect proof refused";
    kind?: Kind;
} | {
    code: "connect ticket refused";
    kind?: Kind;
} | {
    code: "connect replaced too often";
    kind?: Kind;
} | {
    code: "replaced";
    kind?: Kind;
} | {
    code: "ticket ended";
    kind?: Kind;
} | {
    code: "connect certificate not renewed";
    kind?: Kind;
} | {
    code: "connect relay unreachable";
    kind?: Kind;
} | {
    code: "mcp address invalid";
    kind?: Kind;
} | {
    code: "mcp address secret";
    kind?: Kind;
} | {
    code: "mcp key empty";
    kind?: Kind;
} | {
    code: "mcp key invalid";
    kind?: Kind;
} | {
    code: "no mcp server kept";
    kind?: Kind;
} | {
    code: "mcp unreachable";
    kind?: Kind;
} | {
    code: "mcp home network";
    kind?: Kind;
} | {
    code: "mcp this machine";
    kind?: Kind;
} | {
    code: "mcp not https";
    kind?: Kind;
} | {
    code: "mcp too large";
    kind?: Kind;
} | {
    code: "mcp request refused";
    kind?: Kind;
} | {
    code: "mcp needs key";
    kind?: Kind;
} | {
    code: "mcp server error";
    kind?: Kind;
    status?: number;
    detail?: string;
} | {
    code: "no such mcp tool";
    kind?: Kind;
} | {
    code: "mcp tool changed";
    kind?: Kind;
    digest: string;
} | {
    code: "not an mcp server";
    kind?: Kind;
} | {
    code: "mcp needs sign-in";
    kind?: Kind;
} | {
    code: "only via browser";
    kind?: Kind;
} | {
    code: "only via mcp";
    kind?: Kind;
} | {
    code: "version busy";
    kind?: Kind;
} | {
    code: "action not asking";
    kind?: Kind;
    status?: string;
} | {
    code: "elicitation invalid";
    kind?: Kind;
    detail: string;
} | {
    code: "mcp other account";
    kind?: Kind;
} | {
    code: "mcp sign-in unsupported";
    kind?: Kind;
} | {
    code: "mcp sign-in needs client";
    kind?: Kind;
    issuer: string;
} | {
    code: "mcp client of another server";
    kind?: Kind;
    issuer: string;
} | {
    code: "mcp sign-in refused";
    kind?: Kind;
    error?: string;
} | {
    code: "mcp sign-in unknown";
    kind?: Kind;
} | {
    code: "mcp sign-in code invalid";
    kind?: Kind;
} | {
    code: "mcp client invalid";
    kind?: Kind;
} | {
    code: "no mcp client kept";
    kind?: Kind;
} | {
    code: "mail config invalid";
    kind?: Kind;
} | {
    code: "mail auth failed";
    kind?: Kind;
} | {
    code: "mail unreachable";
    kind?: Kind;
} | {
    code: "mail tls refused";
    kind?: Kind;
} | {
    code: "mail refused address";
    kind?: Kind;
} | {
    code: "no mail saved";
    kind?: Kind;
} | {
    code: "mail sign-in code invalid";
    kind?: Kind;
} | {
    code: "mail sign-in unknown";
    kind?: Kind;
} | {
    code: "mail sign-in refused";
    /**
     * The provider's OAuth error code, when it gave one.
     */
    error?: string;
    kind?: Kind;
};
/**
 * Beside the code in the assistant engine's refusals: its kind of refusal, for a program.
 *
 * This interface was referenced by `Codes`'s JSON-Schema
 * via the `definition` "kind".
 */
export type Kind = "bad request" | "invalid" | "not found" | "refused" | "unavailable" | "internal";
/**
 * This interface was referenced by `Codes`'s JSON-Schema
 * via the `definition` "outcome".
 */
export type Outcome = {
    kind: "done";
} | {
    kind: "nothing new";
} | {
    kind: "first look";
    count: number;
} | {
    kind: "waiting for you";
    actions: string[];
} | {
    kind: "cancelled";
} | {
    kind: "at limit";
} | {
    kind: "day limit";
    runs: number;
} | {
    kind: "waiting for limit";
    /**
     * A time in ms.
     */
    until: number;
} | {
    kind: "cut off by a restart";
    of: "engine" | "connection engine";
} | {
    kind: "sign in again";
} | {
    kind: "sign-in not renewed";
    harness: "claude code" | "codex" | "opencode";
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    kind: "no assistant";
} | {
    kind: "harness not signed in";
    harness: "claude code" | "codex" | "opencode";
} | {
    kind: "sign-in wrong address";
    harness: "claude code" | "codex" | "opencode";
} | {
    kind: "not prepared";
    harness: "claude code" | "codex" | "opencode";
} | {
    kind: "no model";
} | {
    kind: "model not in list";
    harness: "claude code" | "codex" | "opencode";
    model: string;
} | {
    kind: "effort misfit";
    harness: "claude code" | "codex" | "opencode";
    model: string | null;
    effort: string;
    efforts: string[];
} | {
    kind: "model refused";
    harness: "claude code" | "codex" | "opencode";
    model: string;
    effort: string | null;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    kind: "vm failed";
} | {
    kind: "harness error";
} | {
    kind: "harness no answer";
} | {
    kind: "harness no tools";
    harness: "claude code" | "codex" | "opencode";
} | {
    kind: "key refused";
    harness: "claude code" | "codex" | "opencode";
    provider: string;
} | {
    kind: "no credit";
    harness: "claude code" | "codex" | "opencode";
    provider: string;
} | {
    kind: "session lost";
    harness: "claude code" | "codex" | "opencode";
} | {
    kind: "model not passed";
} | {
    kind: "connection engine refused";
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    kind: "engine unreachable";
    engine: "connection engine" | "assistant engine";
} | {
    kind: "signed out";
    account: string;
} | {
    kind: "site check";
    account: string;
} | {
    kind: "other account";
    account: string;
} | {
    kind: "read failed";
    operation: string;
    account: string;
    reason: string | null;
} | {
    kind: "tool changed";
    /**
     * The MCP server's account id.
     */
    account: string;
    /**
     * The tool's name.
     */
    operation: string;
} | {
    kind: "only via browser";
    /**
     * The account id.
     */
    account: string;
    /**
     * The operation id.
     */
    operation: string;
} | {
    kind: "no list";
    operation: string;
    account: string;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    kind: "step stopped";
    step: string;
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    kind: "action not done";
    action: string;
    status: "denied" | "expired" | "failed" | "gone" | "uncertain";
} | {
    kind: "task running";
    task: string;
} | {
    kind: "task invalid";
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    kind: "settings invalid";
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    kind: "failed";
    /**
     * What was wrong in English, for developers and the assistant; never the person's words.
     */
    detail: string;
} | {
    kind: "internal";
};
/**
 * Why a read failed (ReadResult.reason, a test's reason) or an action was not done (Action.reason): a closed list. The client words it per code in the person's language; `detail` beside it stays English, for the log and the assistant. Any other cause is `error`. `x-class` says what it means for the person: transient (it may work next time), the site changed (the source needs a fix), or the person's step (only they can set it right).
 *
 * This interface was referenced by `Codes`'s JSON-Schema
 * via the `definition` "reason".
 */
export type Reason = "signed-out" | "other-account" | "challenge" | "incomplete" | "refused-request" | "outside-origins" | "missing-value" | "closed-shadow-root" | "moved" | "refused-address" | "too-many-redirects" | "too-large" | "too-slow" | "unreachable" | "service-error" | "rate-limited" | "not-data" | "read-back" | "not-confirmed" | "error" | "engine-restarted" | "changed" | "removed" | "action off" | "grant ended" | "source withdrawn" | "tool-error" | "refused" | "refused-call" | "timeout" | "server-error" | "mcp address invalid" | "mcp unreachable" | "mcp home network" | "mcp this machine" | "mcp not https" | "mcp too large" | "mcp request refused" | "mcp needs key" | "mcp needs sign-in" | "mcp server error" | "mcp account unclear" | "only via browser" | "only via mcp" | "mcp other account" | "mcp asks" | "mcp elicitation" | "mail auth failed" | "mail needs sign-in" | "mail unreachable" | "mail tls refused" | "mail refused address" | "mail not found" | "mail stale" | "mail mismatch" | "mail no archive" | "mail folder missing" | "mail bad charset" | "mail unsupported";
/**
 * The one list of what a program says to a client in codes, never in sentences: each refusal's or reason's `code` and each run outcome's `kind`, with the values the client's words need. The client puts the words, in the person's language; a code it does not know reads as one plain line. `x-by` names who gives it. A refusal answers `{code, ...values}` (the assistant engine's with its `kind` as well); an outcome is `{kind, ...values}`.
 */
export interface Codes {
    [k: string]: unknown;
}
/** Every code of a refusal or a reason, in the order of contracts/codes.json. */
export declare const CODES: readonly ["internal", "engine unreachable", "engine stopping", "engine starting", "clock differs", "protocol differs", "home address", "home older", "settings invalid", "no such account", "home locked", "device revoked", "device not paired", "device not on key list", "pairing reset", "pairing code wrong", "device name invalid", "first device only", "password empty", "password wrong", "phrase wrong", "phrase word count", "phrase word unknown", "phrase not waiting", "phrase for another device", "phrase words wrong", "not remembered", "nothing remembered", "too many tries", "encryption busy", "no newer release", "no updates here", "update busy", "update did not start", "nothing to go back to", "encryption off", "encryption on", "already unlocked", "conversion stopped", "login empty", "login too long", "login not one line", "login saved already", "no login saved", "no saved logins", "saved password used", "saved login wrong page", "account signed in already", "account not signed in", "account sign-in ended", "account service unreachable", "account service error", "account gone", "account sign-in timed out", "account sign-in declined", "account sign-in refused", "account sign-in not kept", "account signed out here only", "gallery needs sign-in", "gallery needs sign-in again", "gallery too often", "gallery no widget", "gallery unreachable", "gallery error", "gallery format unknown", "account removed", "source removed", "source withdrawn", "source added already", "shared source refused", "shared source newer", "shared source unreachable", "source not in catalogue", "source is an mcp server", "source not added", "account busy", "account exists", "connection name missing", "test all running", "sign-in under way", "sign-in ended", "paste too long", "browser not open", "no such action", "action not waiting", "action pace", "action off", "approval refused", "grant refused", "approval expired", "sign-in cancelled", "engine stopped", "sign-in timed out", "other account", "robot check", "not signed in", "page unclear", "check failed", "catalogue unreachable", "catalogue refused", "catalogue not kept", "catalogue newer", "no such task", "task exists", "task running", "home restarting", "task shown by tiles", "task only in library", "proposal running", "no assistant", "conversation busy", "widget gone", "conversation idle", "message waiting", "nothing waiting", "account lacks operations", "other source", "source unknown", "source proposal declined", "source proposal added", "canvas full", "canvas no room", "tiles at most", "canvases at most", "canvas name twice", "tile on canvas already", "name invalid", "harness sign-in under way", "harness asks no code", "harness sign-in not waiting", "harness code wrong", "harness sign-in invalid", "harness sign-in none", "harness sign-in refreshed", "model not in list", "effort misfit", "sign-in vm not ready", "harness sign-in timed out", "harness code not taken", "harness sign-in stopped", "harness ended without sign-in", "harness sign-in not kept", "not prepared", "harness not signed in", "harness sign-in refused", "no model", "waits for limit", "model refused", "task invalid", "widget would not fit", "tile invalid", "opens no item", "sets no item aside", "typed wrong", "asks nothing again", "action refused", "opens no more", "item gone", "open failed", "wall invalid", "city invalid", "zone invalid", "looks secret", "too long", "memory full", "instructions changed", "fact changed", "proposal settled", "canvas file invalid", "canvas file newer", "canvas file too large", "canvas file does not fit", "flows not accepted", "widget invalid", "widget newer", "widget against the rules", "widget cannot make", "widget cannot share", "connect off", "connect busy", "connect name gone", "connect homes at most", "connect challenge too often", "connect clock differs", "connect proof refused", "connect ticket refused", "connect replaced too often", "replaced", "ticket ended", "connect certificate not renewed", "connect relay unreachable", "mcp address invalid", "mcp address secret", "mcp key empty", "mcp key invalid", "no mcp server kept", "mcp unreachable", "mcp home network", "mcp this machine", "mcp not https", "mcp too large", "mcp request refused", "mcp needs key", "mcp server error", "no such mcp tool", "mcp tool changed", "not an mcp server", "mcp needs sign-in", "only via browser", "only via mcp", "version busy", "action not asking", "elicitation invalid", "mcp other account", "mcp sign-in unsupported", "mcp sign-in needs client", "mcp client of another server", "mcp sign-in refused", "mcp sign-in unknown", "mcp sign-in code invalid", "mcp client invalid", "no mcp client kept", "mail config invalid", "mail auth failed", "mail unreachable", "mail tls refused", "mail refused address", "no mail saved", "mail sign-in code invalid", "mail sign-in unknown", "mail sign-in refused"];
/** Every kind of a run's outcome, in the order of contracts/codes.json. */
export declare const OUTCOMES: readonly ["done", "nothing new", "first look", "waiting for you", "cancelled", "at limit", "day limit", "waiting for limit", "cut off by a restart", "sign in again", "sign-in not renewed", "no assistant", "harness not signed in", "sign-in wrong address", "not prepared", "no model", "model not in list", "effort misfit", "model refused", "vm failed", "harness error", "harness no answer", "harness no tools", "key refused", "no credit", "session lost", "model not passed", "connection engine refused", "engine unreachable", "signed out", "site check", "other account", "read failed", "tool changed", "only via browser", "no list", "step stopped", "action not done", "task running", "task invalid", "settings invalid", "failed", "internal"];
/** Every reason a read failed or an action was not done, in the order of contracts/codes.json. */
export declare const REASONS: readonly ["signed-out", "other-account", "challenge", "incomplete", "refused-request", "outside-origins", "missing-value", "closed-shadow-root", "moved", "refused-address", "too-many-redirects", "too-large", "too-slow", "unreachable", "service-error", "rate-limited", "not-data", "read-back", "not-confirmed", "error", "engine-restarted", "changed", "removed", "action off", "grant ended", "source withdrawn", "tool-error", "refused", "refused-call", "timeout", "server-error", "mcp address invalid", "mcp unreachable", "mcp home network", "mcp this machine", "mcp not https", "mcp too large", "mcp request refused", "mcp needs key", "mcp needs sign-in", "mcp server error", "mcp account unclear", "only via browser", "only via mcp", "mcp other account", "mcp asks", "mcp elicitation", "mail auth failed", "mail needs sign-in", "mail unreachable", "mail tls refused", "mail refused address", "mail not found", "mail stale", "mail mismatch", "mail no archive", "mail folder missing", "mail bad charset", "mail unsupported"];
/** What each reason means for the person (`x-class` in contracts/codes.json). */
export declare const REASON_CLASSES: {
    readonly "signed-out": "the person's step";
    readonly "other-account": "the person's step";
    readonly challenge: "the person's step";
    readonly incomplete: "transient";
    readonly "refused-request": "transient";
    readonly "outside-origins": "the site changed";
    readonly "missing-value": "the site changed";
    readonly "closed-shadow-root": "the site changed";
    readonly moved: "the site changed";
    readonly "refused-address": "the site changed";
    readonly "too-many-redirects": "the site changed";
    readonly "too-large": "the site changed";
    readonly "too-slow": "transient";
    readonly unreachable: "transient";
    readonly "service-error": "transient";
    readonly "rate-limited": "transient";
    readonly "not-data": "the site changed";
    readonly "read-back": "the site changed";
    readonly "not-confirmed": "transient";
    readonly error: "transient";
    readonly "engine-restarted": "transient";
    readonly changed: "the site changed";
    readonly removed: "the person's step";
    readonly "action off": "the person's step";
    readonly "grant ended": "the person's step";
    readonly "source withdrawn": "the site changed";
    readonly "tool-error": "transient";
    readonly refused: "the person's step";
    readonly "refused-call": "transient";
    readonly timeout: "transient";
    readonly "server-error": "transient";
    readonly "mcp address invalid": "the person's step";
    readonly "mcp unreachable": "transient";
    readonly "mcp home network": "the person's step";
    readonly "mcp this machine": "the person's step";
    readonly "mcp not https": "the person's step";
    readonly "mcp too large": "the site changed";
    readonly "mcp request refused": "the site changed";
    readonly "mcp needs key": "the person's step";
    readonly "mcp needs sign-in": "the person's step";
    readonly "mcp server error": "transient";
    readonly "mcp account unclear": "the person's step";
    readonly "only via browser": "the person's step";
    readonly "only via mcp": "the person's step";
    readonly "mcp other account": "the person's step";
    readonly "mcp asks": "the person's step";
    readonly "mcp elicitation": "the person's step";
    readonly "mail auth failed": "the person's step";
    readonly "mail needs sign-in": "the person's step";
    readonly "mail unreachable": "transient";
    readonly "mail tls refused": "the person's step";
    readonly "mail refused address": "the person's step";
    readonly "mail not found": "transient";
    readonly "mail stale": "transient";
    readonly "mail mismatch": "the site changed";
    readonly "mail no archive": "the person's step";
    readonly "mail folder missing": "the person's step";
    readonly "mail bad charset": "the site changed";
    readonly "mail unsupported": "the site changed";
};
