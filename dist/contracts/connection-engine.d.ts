import type { Coded, Reason } from "./codes.ts";
export type { Coded, Reason } from "./codes.ts";
/**
 * Only on an operation of a source with versions: the versions it runs in. One Via browser only is held on an account Via MCP (listed, never in on, refused with only via browser); one Via MCP only (source format 20) is held on an account Via browser (refused with only via mcp).
 *
 * @minItems 1
 */
export type OperationVersions = ["browser" | "mcp", ...("browser" | "mcp")[]];
/**
 * The connection engine's client protocol (contracts/openapi.json): its schemas, per route (method and path) the JSON of its request body and of its answer, and the data of each event of GET /events by its type.
 */
export interface ConnectionEngine {
    schemas: {
        RenderRequest: RenderRequest;
        Rendered: Rendered;
        /**
         * A refusal: a code of codes.json with its values, which the client words; or, for one no screen meets (a program's mistake), `error` in English.
         */
        Error: Coded | {
            error: string;
        };
        KeyListEntry: KeyListEntry;
        KeyListTaken: KeyListTaken;
        MailPreset: MailPreset;
        Package: Package;
        /**
         * What the source is for, the one group a client lists it under, as an id: the group's name in each language is the client's. Social; mail and messages; news and reading; weather and nature; money; home and utilities; government; tools; work; films, music and video (media); travel; shopping; sport.
         */
        Category: "social" | "mail" | "news" | "weather" | "money" | "home" | "government" | "tools" | "work" | "media" | "travel" | "shopping" | "sport";
        Catalogue: Catalogue;
        CatalogueServer: CatalogueServer;
        Versions: Versions;
        OperationVersions: OperationVersions;
        CatalogueEntry: CatalogueEntry;
        SourceRequest: SourceRequest;
        SharedRequest: SharedRequest;
        SharedSource: SharedSource;
        Reach: Reach;
        SourceRemoved: SourceRemoved;
        AccountRemoved: AccountRemoved;
        AccountRequest: AccountRequest;
        Account: Account;
        Session: Session;
        SignIn: SignIn;
        ViewLink: ViewLink;
        Operation: Operation;
        Test: Test;
        TestAll: TestAll;
        TestAllRead: TestAllRead;
        ReadSwitch: ReadSwitch;
        SwitchRequest: SwitchRequest;
        StandingGrant: StandingGrant;
        LastAction: LastAction;
        TryOutRequest: TryOutRequest;
        TestReadRequest: TestReadRequest;
        TestRead: TestRead;
        ReadResult: ReadResult;
        TryOut: TryOut;
        ActionRequest: ActionRequest;
        Action: Action;
        ElicitationAnswer: ElicitationAnswer;
        ApprovalRequest: ApprovalRequest;
        Settings: Settings;
        TokenRequest: TokenRequest;
        Token: Token;
        IssuedToken: IssuedToken;
        McpTool: McpTool;
        McpServer: McpServer;
        McpProbe: McpProbe;
        LogLine: LogLine;
    };
    routes: {
        /**
         * This document.
         */
        "GET /openapi.json": {};
        /**
         * Whether the engine runs: its version, when it started and whether its store is open. Nothing about devices, accounts or the log.
         */
        "GET /health": {
            response: {
                /**
                 * The engine's version, from its package.json.
                 */
                version: string;
                startedAt: string;
                store: "open" | "closed";
                [k: string]: unknown;
            };
        };
        /**
         * The key list: every key that holds now, from the host, signed with the host key. Always the whole list, never a change; it replaces the one before. Each id and each key is on it once, and no id is `host`; a list that breaks that is refused (400) and the one before holds.
         */
        "PUT /host/devices": {
            request: KeyListEntry[];
            response: KeyListTaken;
        };
        /**
         * The catalogue: every source a person may add, whether it is added, and what each can do; where the catalogue came from, and how its last refresh went.
         */
        "GET /catalogue": {
            response: Catalogue;
        };
        /**
         * The packages (sources and their operations) a person added; a withdrawn one last, with `withdrawn`.
         */
        "GET /packages": {
            response: Package[];
        };
        /**
         * Add a source from the catalogue, at once: listed, offered and usable from now on. Also a `source added` event.
         */
        "POST /packages": {
            request: SourceRequest;
            response: Package;
        };
        /**
         * Look at a source someone shared, from its file or from an https address, before importing it: what it is, every address it may reach, what it reads and does. Nothing is kept.
         */
        "POST /packages/shared": {
            request: SharedRequest;
            response: SharedSource;
        };
        /**
         * Import a source someone shared, from its file (as POST /packages/shared gave it), at once: added as `imported.` and its id, marked `imported`. Also a `source added` event; importing a different copy of one imported before replaces it, as `source updated`.
         */
        "POST /packages/import": {
            request: {
                /**
                 * The shared file's text.
                 */
                file: string;
                [k: string]: unknown;
            };
            response: Package;
        };
        /**
         * Remove a source, at once, with every account of it as DELETE /accounts/{id} removes one. Also a `source removed` event.
         */
        "DELETE /packages/{id}": {
            response: SourceRemoved;
        };
        /**
         * All accounts, each with its session state.
         */
        "GET /accounts": {
            response: Account[];
        };
        /**
         * Add a connection of an open source. Its settings are fixed: another value is another connection.
         */
        "POST /accounts": {
            request: AccountRequest;
            response: Account;
        };
        /**
         * Remove an account: its session state, read switches and tests, open sign-in and browser, its profile, and its saved login on the host. Also an `account removed` event.
         */
        "DELETE /accounts/{id}": {
            response: AccountRemoved;
        };
        /**
         * Switch an account of a source with versions to Via browser or Via MCP.
         */
        "PUT /accounts/{id}/version": {
            request: {
                version: "browser" | "mcp";
            };
            response: Account;
        };
        /**
         * Set how long the engine waits between two runs on an account, and how often it may act on it: the person's own settings, or back to its source's.
         */
        "PUT /accounts/{id}/pacing": {
            request: {
                minIntervalMs?: number | null;
                /**
                 * At most this many actions in any 24 hours; 0: no limit.
                 */
                actionsPerDay?: number | null;
                /**
                 * The shortest time from one acting click to the next, in milliseconds; 0: no wait.
                 */
                minActionIntervalMs?: number | null;
                [k: string]: unknown;
            };
            response: Account;
        };
        /**
         * Allow or stop the engine's yes to an MCP server's plain yes-or-no question during a read of this account.
         */
        "PUT /accounts/{id}/read-questions": {
            request: {
                allowed: boolean;
            };
            response: Account;
        };
        /**
         * Add an account by signing in: a new browser opens plain at the source's login address, with nothing automated attached, for the person to sign in through the view.
         */
        "POST /sign-ins": {
            request: {
                /**
                 * The id of the source.
                 */
                source: string;
                settings?: {
                    [k: string]: unknown;
                };
                [k: string]: unknown;
            };
            response: SignIn;
        };
        /**
         * Sign in again to an account: its browser opens plain at the source's login address, with nothing automated attached, for the person to sign in through the view.
         */
        "POST /accounts/{id}/sign-in": {
            response: SignIn;
        };
        /**
         * Verify an IMAP account's saved host credentials via an IMAP NOOP through the host bridge and mark its session signed-in.
         */
        "POST /accounts/{id}/verify": {
            response: Session;
        };
        /**
         * A sign-in and how it stands.
         */
        "GET /sign-ins/{id}": {
            response: SignIn;
        };
        /**
         * Cancel an open sign-in: its browser closes, nothing is checked.
         */
        "DELETE /sign-ins/{id}": {
            response: SignIn;
        };
        /**
         * The guided fill: type the account's saved username or password into the field the person focused in the sign-in browser.
         */
        "POST /sign-ins/{id}/fill": {
            request: {
                field: "username" | "password";
                /**
                 * The id of the sign-in's account.
                 */
                account: string;
                [k: string]: unknown;
            };
            response: SignIn;
        };
        /**
         * A paste in the view: type the text the person pasted into the field they focused in the sign-in browser.
         */
        "POST /sign-ins/{id}/paste": {
            request: {
                text: string;
                [k: string]: unknown;
            };
            response: SignIn;
        };
        /**
         * "I am signed in": the sign-in browser closes from the keyboard, the profile reopens under automation, and the account is checked once.
         */
        "POST /sign-ins/{id}/done": {
            response: SignIn;
        };
        /**
         * A one-time link to the view of an open sign-in's browser; 409 once it has ended.
         */
        "POST /sign-ins/{id}/view": {
            response: ViewLink;
        };
        /**
         * The view's static files: view.js (it exports openView), and noVNC's core/ and vendor/ under novnc/. `file+` is the rest of the path.
         */
        "GET /view/{file+}": {};
        /**
         * The event stream, as server-sent events. Read it with a signed fetch, not EventSource.
         */
        "GET /events": {};
        /**
         * Every operation of every package, with its digest and the accounts it is switched on for; for a read its last test per account at this digest, for an action the accounts it runs on without asking and its last status per account at this digest.
         */
        "GET /operations": {
            response: Operation[];
        };
        /**
         * Switch a read or an action on or off for one account, and set an action to Ask first or Without asking: the person's switch. Also a `read switched` event, when it changed.
         */
        "PUT /accounts/{id}/operations/{operation}": {
            request: SwitchRequest;
            response: ReadSwitch;
        };
        /**
         * A person opened a widget that reads this account: its browser starts now, and loads the page this read starts from with this input, so the read the person asks for next starts warm. Nothing is read, and the answer comes at once.
         */
        "POST /accounts/{id}/operations/{operation}/warm": {
            request: {
                /**
                 * The read's input, as a run would give it.
                 */
                input?: {
                    [k: string]: unknown;
                };
                [k: string]: unknown;
            };
            response: {
                [k: string]: unknown;
            };
        };
        /**
         * The fields a device signs to put an action on Without asking for one account: a standing grant (StandingGrantFields of @yourcanvas/protocol/approval), as RFC 8785 canonical JSON, made now.
         */
        "GET /accounts/{id}/operations/{operation}/grant": {
            response: StandingGrant;
        };
        /**
         * Test a read on one account: it runs once, and how it went is kept as the read's last test on that account, at the digest it ran at, failed ones too. It never switches the read on or off.
         */
        "POST /tryouts": {
            request: TryOutRequest;
            response: TryOut;
        };
        /**
         * Test all: test each of the source's own reads on this account, one after another, in the engine. Answers at once with the plan; each read's outcome comes as a `test all` event, and as GET gives it.
         */
        "POST /accounts/{id}/test-all": {
            response: TestAll;
        };
        /**
         * The account's Test all as it stands, or its last one since the engine started (`none` when there was none). Kept in memory only.
         */
        "GET /accounts/{id}/test-all": {
            response: TestAll;
        };
        /**
         * Stop the account's Test all: aborts the read that runs, marks the rest `not-run` (reason `stopped`), and sets `stopping` until it ends. A Test all that ended already stays as it was.
         */
        "DELETE /accounts/{id}/test-all": {
            response: TestAll;
        };
        /**
         * A test read for an assistant that fixes a source: one read on an account of an added source, its own or a draft of one, shown by its shape, never its content.
         */
        "POST /test-reads": {
            request: TestReadRequest;
            response: TestRead;
        };
        /**
         * Ask for an action, as a person: the Test of an action on the account's page. It does not run: it waits for a device's approval until its expiry.
         */
        "POST /actions": {
            request: ActionRequest;
            response: Action;
        };
        /**
         * All actions: pending ones and what became of the others. An action past its expiry is expired.
         */
        "GET /actions": {
            response: Action[];
        };
        /**
         * One action, with the fields to sign and the canonical input.
         */
        "GET /actions/{id}": {
            response: Action;
        };
        /**
         * Approve a pending action: the device's Ed25519 signature over the fields it showed.
         */
        "POST /actions/{id}/approve": {
            request: ApprovalRequest;
            response: Action;
        };
        /**
         * Deny a pending action. It never runs.
         */
        "POST /actions/{id}/deny": {
            response: Action;
        };
        /**
         * Answer the MCP server's question (form elicitation) an asking action waits on: the person's answer goes to the server as theirs.
         */
        "POST /actions/{id}/elicitation": {
            request: ElicitationAnswer;
            response: Action;
        };
        /**
         * Mark an uncertain action done: the person saw that it happened. The engine never settles one by itself.
         */
        "POST /actions/{id}/done": {
            response: Action;
        };
        /**
         * Ask again for an uncertain action: a new pending action with the same input, a new number, and its own approval.
         */
        "POST /actions/{id}/again": {
            response: Action;
        };
        /**
         * The engine's settings: how long a pending action waits for approval.
         */
        "GET /settings": {
            response: Settings;
        };
        /**
         * Set how long a pending action waits for approval, at most 6 hours. Actions already pending keep their expiry.
         */
        "PUT /settings": {
            request: Settings;
            response: Settings;
        };
        /**
         * Issue a run token for a list of accounts. The secret is in this answer only.
         */
        "POST /tokens": {
            request: TokenRequest;
            response: IssuedToken;
        };
        /**
         * All tokens, without their secrets.
         */
        "GET /tokens": {
            response: Token[];
        };
        /**
         * Revoke a token. Its MCP session ends with it.
         */
        "DELETE /tokens/{id}": {
            response: Token;
        };
        /**
         * Draws resolved widget views with the protocol's renderer in a browser that reaches nothing, fits each to its box, and gives what the fit had to do. For the assistant's look at its own widget before it proposes one.
         */
        "POST /render": {
            request: RenderRequest;
            response: Rendered;
        };
        /**
         * A picture a read took, by its id: its bytes as the page loaded them or held them (or the fetcher, for an open source), its type known from the bytes; a short clip (MP4 or WebM) the page held is one too. Only a person's device; any account's picture.
         */
        "GET /pictures/{id}": {};
        /**
         * A person's MCP servers at an address, each with its tools.
         */
        "GET /mcp-servers": {
            response: McpServer[];
        };
        /**
         * Add an MCP server at an address: an account of its own, its tools listed, every one on and on Ask first. Also a `mcp server changed` event.
         */
        "POST /mcp-servers": {
            request: {
                url: string;
                name?: string;
                [k: string]: unknown;
            };
            response: McpServer;
        };
        /**
         * Read what a server at an address says about itself, without adding it.
         */
        "POST /mcp-servers/probe": {
            request: {
                url: string;
                [k: string]: unknown;
            };
            response: McpProbe;
        };
        /**
         * One MCP server, with its tools.
         */
        "GET /mcp-servers/{id}": {
            response: McpServer;
        };
        /**
         * List the server's tools again. A tool it lists newly starts off; one it changed or no longer lists goes off and back to Ask first. Also a `mcp server changed` event.
         */
        "POST /mcp-servers/{id}/refresh": {
            response: McpServer;
        };
        /**
         * Switch a tool on or off, or set it to Ask first or Without asking. Also a `mcp server changed` event, when it changed.
         */
        "PUT /mcp-servers/{id}/tools/{tool}": {
            request: {
                on?: boolean;
                mode?: "ask" | "free";
                digest?: string;
                [k: string]: unknown;
            };
            response: McpTool;
        };
        /**
         * Choose the workspace this MCP server's typed calls use when its sign-in holds more than one. Refused (409 `account busy`) while an action runs on it; waiting actions are cancelled. Also a `mcp server changed` event.
         */
        "PUT /mcp-servers/{id}/context": {
            request: {
                /**
                 * The id of one of the server's `context.choices`.
                 */
                choice: string;
                [k: string]: unknown;
            };
            response: McpServer;
        };
        /**
         * The engine's log: who asked what, on which account, and what became of it. Never read results, input content or passwords. A line is kept 30 days; an action's lines for good.
         */
        "GET /log": {
            response: LogLine[];
        };
    };
    events: {
        /**
         * A sign-in started, is being checked, or ended.
         */
        "sign-in state": SignIn;
        /**
         * The engine saw evidence of an account's session: the account's id with its session state, as GET /accounts gives it.
         */
        "session state": {
            account: string;
            [k: string]: unknown;
        } & Session;
        /**
         * An action waits for a device's approval.
         */
        "action pending": {
            id: string;
            account: string;
            operation: string;
            [k: string]: unknown;
        };
        /**
         * A running action's MCP server asks the person something (form elicitation): GET /actions/{id} for its `elicitation`, answered with POST /actions/{id}/elicitation.
         */
        "action asking": {
            id: string;
            account: string;
            operation: string;
            [k: string]: unknown;
        };
        /**
         * The person denied an action that waited for approval.
         */
        "action denied": {
            id: string;
            account: string;
            operation: string;
            [k: string]: unknown;
        };
        /**
         * The person switched a read or an action on or off for an account, or set an action to Ask first or Without asking; also an action going back to Ask first as it changed.
         */
        "read switched": {
            account: string;
            operation: string;
            on: boolean;
            /**
             * An action only: Ask first or Without asking now.
             */
            mode?: "ask" | "free";
            [k: string]: unknown;
        };
        /**
         * A read, a person's test (kind try-out) or an action ended. For an action, `action` is its id.
         */
        "run finished": {
            kind: "read" | "try-out" | "action";
            action?: string;
            account: string;
            operation: string;
            /**
             * A read: verified or failed. An action: done, failed or uncertain.
             */
            outcome: string;
            [k: string]: unknown;
        };
        /**
         * An account's Test all changed: a read started or has its outcome, or it ended. As GET /accounts/{id}/test-all gives it.
         */
        "test all": TestAll;
        /**
         * A source was added from the catalogue.
         */
        "source added": {
            source: string;
            [k: string]: unknown;
        };
        /**
         * An added source was replaced with the catalogue's copy, which differed, or is back after the gallery lifted its withdrawal. GET /packages and /operations again.
         */
        "source updated": {
            source: string;
            [k: string]: unknown;
        };
        /**
         * A source was removed, with these accounts.
         */
        "source removed": SourceRemoved;
        /**
         * One account was removed.
         */
        "account removed": AccountRemoved;
        /**
         * The gallery withdrew an added source: switched off for everyone at once, with why, until a bundle of a later serial restores it. GET /packages again.
         */
        "source withdrawn": {
            source: string;
            reason: string;
            [k: string]: unknown;
        };
        /**
         * An MCP server was added or listed again, or one of its tools switched: GET /mcp-servers/{id} again.
         */
        "mcp server changed": {
            account: string;
            [k: string]: unknown;
        };
        /**
         * An account of a source with versions switched version (PUT /accounts/{id}/version), its waiting actions cancelled and its tests cleared, or an account Via MCP took its name from its sign-in: GET /accounts, /operations and /actions again.
         */
        "account changed": {
            account: string;
            [k: string]: unknown;
        };
        /**
         * The catalogue from the gallery changed, or its last refresh failed or recovered. GET /catalogue again.
         */
        "catalogue changed": {
            [k: string]: unknown;
        };
    };
}
export interface RenderRequest {
    /**
     * The look the person's canvas has: glass on a photo, or paper cards.
     */
    look: "glass" | "paper";
    /**
     * The language values are written in, such as en-GB; en when left out.
     */
    lang?: string;
    /**
     * Such as Europe/Amsterdam; UTC when left out.
     */
    timeZone?: string;
    /**
     * What a time is judged against, in milliseconds since 1970: the result's time.
     */
    now?: number;
    /**
     * Give each drawing as a PNG too.
     */
    picture?: boolean;
    /**
     * One to six drawings, each one view at one size.
     */
    drawings: {
        /**
         * A view resolved as the assistant engine resolves a tile (@yourcanvas/protocol/widget/resolve).
         */
        view: {
            [k: string]: unknown;
        };
        label?: string;
        sub?: string;
        foot?: string;
        /**
         * A text widget: no card.
         */
        bare?: boolean;
        width: number;
        height: number;
    }[];
}
export interface Rendered {
    drawings: {
        findings: string[];
        /**
         * The words the drawn widget shows, as the person reads them, in one line: what fitted, in the order drawn; empty when it shows none.
         */
        text: string;
        picture?: string;
    }[];
}
export interface KeyListEntry {
    /**
     * The device's id, as it signs (`yce-device`); `assistant-engine` for the assistant engine. Never `host`.
     */
    id: string;
    /**
     * The raw 32-byte Ed25519 public key, base64url.
     */
    publicKey: string;
    /**
     * `person`: a person's paired device, the only one that approves. `engine`: the assistant engine; it uses only the operations marked `x-engine` and never approves.
     */
    role: "person" | "engine";
}
export interface KeyListTaken {
    /**
     * How many key lists the engine took since its start, this one included.
     */
    received: number;
    [k: string]: unknown;
}
export interface MailPreset {
    id: string;
    name: string;
    domains: string[];
    imap: {
        host: string;
        port: 993;
    };
    smtp: {
        host: string;
        port: 465 | 587;
    };
    auth: {
        kind: "password";
        appPassword?: boolean;
        help?: string;
    } | {
        kind: "oauth";
        authorize: string;
        token: string;
        clientId?: string;
        scopes: string[];
        help?: string;
    };
    autoSavesSent?: boolean;
}
export interface Package {
    id: string;
    name: string;
    /**
     * `open`: an open source, read without an account, with no sign-in, no browser and no actions. `imap`: a mail source speaking IMAP and SMTP through the host's binary bridge.
     */
    kind: "signed-in" | "open" | "imap";
    /**
     * What the source is for, the one group a client lists it under, as an id: the group's name in each language is the client's. Social; mail and messages; news and reading; weather and nature; money; home and utilities; government; tools; work; films, music and video (media); travel; shopping; sport.
     */
    category: "social" | "mail" | "news" | "weather" | "money" | "home" | "government" | "tools" | "work" | "media" | "travel" | "shopping" | "sport";
    /**
     * An open source's credit line and licence address, for where the person sees where the data comes from.
     */
    credit?: {
        text: string;
        licence: string;
        [k: string]: unknown;
    };
    /**
     * The JSON Schema of what a person fills in per account; its settings' titles and descriptions in the language asked.
     */
    settings: {
        [k: string]: unknown;
    };
    /**
     * The countries the source is about, as ISO 3166-1 alpha-2 codes. Absent: everywhere.
     */
    countries?: string[];
    operations: string[];
    /**
     * Only on a source a person imported from a file someone shared (its id begins with `imported.`): not reviewed by Your Canvas, never updated by itself.
     */
    imported?: true;
    versions?: Versions;
    implements?: string[];
    presets?: MailPreset[];
    /**
     * Only on an imported source: every address it may reach, as POST /packages/shared gave them.
     */
    addresses?: Reach[];
    /**
     * Only on a source the gallery withdrew: why, in plain English. It is switched off for everyone: no read, action or sign-in, not offered to assistants; its accounts and sessions stay. A withdrawal from any bundle the gallery signed holds for good, also when a later one no longer names it. It can be removed.
     */
    withdrawn?: string;
    [k: string]: unknown;
}
/**
 * Only on a source with versions (source format 19): what a person reads about Via browser and Via MCP, in the language asked, before choosing one per account. Via MCP needs `sign-in` (signing in is enough) or `own-app` (an OAuth app of the person's own at the site, made on `help`); the app words both. `url` is the site's MCP server, which the home signs in to with this account's id.
 */
export interface Versions {
    browser: {
        about: string;
        limits?: string;
        [k: string]: unknown;
    };
    mcp: {
        about: string;
        limits?: string;
        needs: "sign-in" | "own-app";
        help?: string;
        url: string;
        /**
         * The scopes the home's sign-in asks for (with openid and email for the account's name); absent: the server's own.
         */
        scopes?: string[];
        /**
         * Extra authorization parameters the client passes to the home's sign-in.
         */
        authorize?: {
            [k: string]: string;
        };
        /**
         * Present when the verified email names the account: the client passes claim to the home's sign-in. Absent: the engine names it by a lookup read.
         */
        claim?: "email";
        [k: string]: unknown;
    };
    [k: string]: unknown;
}
/**
 * An address a source may reach: an origin, or one the person gives in a setting, by the setting's title in the language asked.
 */
export interface Reach {
    origin?: string;
    setting?: string;
    [k: string]: unknown;
}
export interface Catalogue {
    /**
     * `gallery`: the gallery's signed bundle, checked by the engine, the last good one kept. `test`: a bundle checked the same way against keys a test gave the engine (`serve --test-gallery-key`), never the gallery's: a client must not show it as the gallery's.
     */
    from: "gallery" | "test";
    /**
     * From the gallery: the bundle's serial, which only goes up.
     */
    serial?: number;
    /**
     * From the gallery: when the bundle was made.
     */
    madeAt?: string;
    /**
     * From the gallery: when a refresh last brought a good bundle, new or the same.
     */
    refreshedAt?: string;
    /**
     * Why the last refresh failed, as a code (`catalogue unreachable`, `catalogue refused`, `catalogue newer` (the app needs an update), `catalogue not kept`, each with `first`: no good catalogue yet). Absent when it did not; the catalogue is then the last good one. With no good bundle yet (the catalogue is then empty) always present: `catalogue unreachable` with `first` until an ask ends otherwise.
     */
    problem?: Coded;
    sources: CatalogueEntry[];
    /**
     * The MCP servers the gallery names (source format 13), apart from `sources`: a person adds one as one of their MCP servers (`POST /mcp-servers` with its address), never with `POST /packages`. Absent from an engine before them.
     */
    mcpServers?: CatalogueServer[];
    [k: string]: unknown;
}
export interface CatalogueEntry {
    id: string;
    /**
     * In the language asked.
     */
    name: string;
    kind: "signed-in" | "open" | "imap";
    /**
     * What the source is for, the one group a client lists it under, as an id: the group's name in each language is the client's. Social; mail and messages; news and reading; weather and nature; money; home and utilities; government; tools; work; films, music and video (media); travel; shopping; sport.
     */
    category: "social" | "mail" | "news" | "weather" | "money" | "home" | "government" | "tools" | "work" | "media" | "travel" | "shopping" | "sport";
    /**
     * An open source's credit line and licence address, verbatim and in every language, as GET /packages gives it once added: for the source's page before it is added.
     */
    credit?: {
        text: string;
        licence: string;
        [k: string]: unknown;
    };
    /**
     * The countries the source is about, as ISO 3166-1 alpha-2 codes. Absent: everywhere.
     */
    countries?: string[];
    /**
     * The https address of the source's site (its package's `site`). Absent when the package has none.
     */
    site?: string;
    /**
     * One sentence on what the source is for, in the language asked (its package's `about`, source format 15). Absent when the package has none.
     */
    about?: string;
    /**
     * How the source reads, in a few words in the language asked, such as RSS or Atom, for a client to show after its own word for via (its package's `via`, source format 15). Absent when the package has none.
     */
    via?: string;
    operations: {
        id: string;
        title: string;
        effect: "read" | "action";
        /**
         * A read without an account (of an open source, or of a source with an account that reads it through the fetcher): which input goes to which service, in plain words.
         */
        sends?: string;
        /**
         * When a language was asked: the tag of the language title and sends are in (en when the package has no words for it).
         */
        language?: string;
        /**
         * An action only, when it sends something to someone else (a mail, a reply, a post; its package's `sendsOut`): the source's page lists it apart, as one that reaches others.
         */
        sendsOut?: true;
        versions?: OperationVersions;
        [k: string]: unknown;
    }[];
    versions?: Versions;
    implements?: string[];
    presets?: MailPreset[];
    /**
     * Whether a person added it: then it is in GET /packages.
     */
    added: boolean;
    [k: string]: unknown;
}
export interface CatalogueServer {
    id: string;
    /**
     * In the language asked.
     */
    name: string;
    /**
     * What the source is for, the one group a client lists it under, as an id: the group's name in each language is the client's. Social; mail and messages; news and reading; weather and nature; money; home and utilities; government; tools; work; films, music and video (media); travel; shopping; sport.
     */
    category: "social" | "mail" | "news" | "weather" | "money" | "home" | "government" | "tools" | "work" | "media" | "travel" | "shopping" | "sport";
    /**
     * The service's own official address of the server: https, with no user, password, query or fragment.
     */
    address: string;
    /**
     * One line for its card, in the language asked: what it connects.
     */
    about: string;
    /**
     * One line on what using it costs, in the language asked, when it does.
     */
    costs?: string;
    /**
     * One line the Add-a-server screen and the server's own screen show, in the language asked.
     */
    note?: string;
    /**
     * The entry's extra authorization parameters (mcp.authorize, source format 19), which the client passes to the home's sign-in.
     */
    authorize?: {
        [k: string]: string;
    };
    /**
     * What the person needs for it (mcp.needs, source format 20): signing in, or an OAuth app of their own.
     */
    needs?: "sign-in" | "own-app";
    /**
     * The site's own page on making that app (mcp.help, source format 20).
     */
    help?: string;
    /**
     * The OAuth scopes the home's sign-in asks for (mcp.scopes, source format 20); absent: the server's own.
     */
    scopes?: string[];
    /**
     * Present when the verified email checks the sign-in (mcp.account.claim, source format 20): the client passes claim to the home's sign-in.
     */
    claim?: "email";
    /**
     * Whether one of the person's MCP servers is at this address (the same origin and path).
     */
    added: boolean;
    /**
     * When added: that server's account id, as in GET /mcp-servers.
     */
    account?: string;
    /**
     * Its typed reads and actions (source format 16), for its page before it is added; once added they are in GET /operations under its id. Absent when it has none.
     */
    operations?: {
        id: string;
        title: string;
        effect: "read" | "action";
        /**
         * When a language was asked: the tag of the language title is in (en when the entry has no words for it).
         */
        language?: string;
        /**
         * An action only, when others see its result or are told of it: the page lists it apart, as one that reaches others.
         */
        sendsOut?: true;
        [k: string]: unknown;
    }[];
    [k: string]: unknown;
}
export interface SourceRequest {
    /**
     * The id of a source in the catalogue.
     */
    source: string;
    [k: string]: unknown;
}
/**
 * The shared file's text, or the https address to read it from: one of the two.
 */
export interface SharedRequest {
    file?: string;
    address?: string;
    [k: string]: unknown;
}
export interface SharedSource {
    /**
     * Only with `have` "other", when this copy may do more than the one imported: the addresses it adds, a request list that changed, and its new or changed actions. Absent when it widens nothing.
     */
    widens?: {
        /**
         * The addresses it may reach that the copy imported may not.
         */
        addresses?: Reach[];
        /**
         * Its request list (the requests other than GET its pages may send) is not the one imported.
         */
        requests?: true;
        /**
         * Its actions that are new or changed, each back on Ask first.
         */
        actions?: {
            id: string;
            title: string;
            [k: string]: unknown;
        }[];
        [k: string]: unknown;
    };
    /**
     * Only when it was read from an address: the shared file's text, to give POST /packages/import.
     */
    file?: string;
    /**
     * The id it is imported as: `imported.` and its own.
     */
    id: string;
    /**
     * In the language asked.
     */
    name: string;
    kind: "signed-in" | "open";
    /**
     * A source with sign-in: where its sign-in starts.
     */
    signsInAt?: Reach;
    /**
     * Only when signsInAt is an origin a gallery source also signs in at: that source's name, in the language asked. Absent with signsInAt: a sign-in site the person does not know from the gallery, which a client warns about.
     */
    signsInLike?: string;
    /**
     * Every address it may load or send to, its sign-in's too: what its own browser and the fetcher may reach for it.
     */
    addresses: Reach[];
    /**
     * Only when its source allows requests other than GET: its reads, too, may change something in the account.
     */
    requestsChange?: true;
    operations: {
        id: string;
        /**
         * In the language asked where the package has words for it.
         */
        title: string;
        effect: "read" | "action";
        /**
         * A read without an account: which input goes to which service, in the language asked where the package has words for it.
         */
        sends?: string;
        [k: string]: unknown;
    }[];
    /**
     * Whether it was imported before: `same`, this very copy; `other`, another copy, which importing replaces.
     */
    have: "no" | "same" | "other";
    [k: string]: unknown;
}
export interface SourceRemoved {
    source: string;
    /**
     * The accounts removed with it.
     */
    accounts: string[];
    [k: string]: unknown;
}
export interface AccountRemoved {
    account: string;
    source: string;
    [k: string]: unknown;
}
export interface AccountRequest {
    /**
     * The id of the source.
     */
    source: string;
    /**
     * The connection's name; without it, the source's.
     */
    name?: string;
    settings?: {
        [k: string]: unknown;
    };
    /**
     * Only for a source with versions (source format 19): adds an account Via MCP, without a browser sign-in. It is unnamed, numbered after the source's name, until the home's MCP sign-in names it with its verified email. Via browser an account is added by signing in (POST /sign-ins).
     */
    version?: "mcp";
    [k: string]: unknown;
}
export interface Account {
    id: string;
    source: string;
    /**
     * The account's name on the site, or the connection's; a connection called after its open source (it got no name of its own) is called by the source's name in the language asked.
     */
    name: string;
    settings: {
        [k: string]: unknown;
    };
    addedAt: string;
    session?: Session;
    /**
     * `open`: only on a connection of a source with an account, added without signing in (POST /accounts). `mcp`: only on an MCP server's account. `imap`: an IMAP/SMTP mail account.
     */
    kind?: "open" | "mcp" | "imap";
    /**
     * Only on an account of a source with versions (source format 19): the one it runs in, Via browser or Via MCP (PUT /accounts/{id}/version). Via MCP its sign-in is the home's (the supervisor's MCP sign-in, kept under this account's id), and its session here says nothing of it.
     */
    version?: "browser" | "mcp";
    /**
     * Only on an MCP server's account whose address is a gallery entry's with typed operations (source format 16): that entry's id. Its typed operations are listed under this id (GET /operations), and a widget or task step that names the entry runs on this account.
     */
    entry?: string;
    /**
     * The secret settings it holds ("writeOnly": true), by name: given once and never given back, so settings leaves them out.
     */
    secret?: string[];
    /**
     * Only on an account that reads through an MCP server, once its server asked a plain yes-or-no question during a read or the person allowed such questions (PUT /accounts/{id}/read-questions).
     */
    readQuestions?: {
        /**
         * Whether the engine answers such a question of a read on this account yes, once each time; false: the read fails `mcp asks`.
         */
        allowed: boolean;
        /**
         * The server's latest such question in its own words, control characters taken out, cut to 300 characters: for the person to read before they allow it. Absent when none was asked yet.
         */
        question?: string;
        [k: string]: unknown;
    };
    /**
     * Only on an account of a source with an account: how long the engine waits between the starts of two runs on it, and how often it may act on it.
     */
    pacing?: {
        /**
         * In milliseconds: the person's own setting, else the source's (0 when the source states none).
         */
        minIntervalMs: number;
        /**
         * Whether it is the person's own setting (PUT /accounts/{id}/pacing); false when it is the source's.
         */
        own: boolean;
        /**
         * At most this many actions in any 24 hours: the person's own setting, else the source's; 0: no limit.
         */
        actionsPerDay: number;
        /**
         * Whether actionsPerDay is the person's own setting.
         */
        actionsPerDayOwn: boolean;
        /**
         * The shortest time from one acting click to the next, in milliseconds: the person's own setting, else the source's; 0: no wait.
         */
        minActionIntervalMs: number;
        /**
         * Whether minActionIntervalMs is the person's own setting.
         */
        minActionIntervalOwn: boolean;
        [k: string]: unknown;
    };
    [k: string]: unknown;
}
/**
 * The session state: what the engine last knew of the account's sign-in on its site. Not on a connection of an open source. It changes only on evidence: a sign-in that ended signed in, or a read's or try-out's account check that showed the account, signed out, another account or a robot check. A restart, a cancelled or failed sign-in, a read that failed for another reason and the log rolling on change nothing.
 */
export interface Session {
    /**
     * `never-signed-in`: never seen signed in.
     */
    state: "signed-in" | "signed-out" | "other-account" | "challenge" | "never-signed-in";
    /**
     * When the engine first saw this state, without another in between; for `never-signed-in`, when the account was added.
     */
    since: string;
    /**
     * The newest evidence of the state; none for `never-signed-in`.
     */
    evidence?: {
        kind: "sign-in" | "read" | "try-out";
        at: string;
        [k: string]: unknown;
    };
    [k: string]: unknown;
}
export interface SignIn {
    id: string;
    source: string;
    /**
     * The account signed in to. A sign-in that adds one (POST /sign-ins) has it only once it ended signed in.
     */
    account?: string;
    /**
     * `open` while the person signs in, `checking` after, then how it ended.
     */
    state: "open" | "checking" | "signed in" | "refused" | "failed" | "cancelled";
    /**
     * How it ended, as a code with its values (codes.json), when not signed in.
     */
    reason?: Coded;
    /**
     * The page the sign-in browser shows: the host of its address (with its port when it has one; never a path or a query) and whether it is https. Kept current as the page moves (a site may send the person through other hosts), each change also a `sign-in state` event, a few seconds after the move. Absent until it is known, and while that browser shows no http(s) page. Not logged.
     */
    page?: {
        host: string;
        https: boolean;
        [k: string]: unknown;
    };
    /**
     * While the sign-in is open: what the guided fill (POST /sign-ins/{id}/fill) has to type. `username`: a login saved on the host holds one; `password`: it holds one, and that one was not filled in yet since the account was last signed in. Absent once the sign-in has ended.
     */
    fill?: {
        username: boolean;
        password: boolean;
        [k: string]: unknown;
    };
    startedAt: string;
    endedAt?: string;
    [k: string]: unknown;
}
export interface ViewLink {
    /**
     * A path such as /view-socket/<one-time id>.
     */
    socket: string;
    expiresAt: string;
    [k: string]: unknown;
}
export interface Operation {
    source: string;
    id: string;
    title: string;
    description: string;
    effect: "read" | "action";
    /**
     * A read without an account (of an open source, or of a source with an account that reads it through the fetcher): which input goes to which service, in plain words.
     */
    sends?: string;
    /**
     * An action only, when it sends something to someone else (a mail, a reply, a post; its package's `sendsOut`, source format 10): show the one warning line where the person puts it on Without asking.
     */
    sendsOut?: true;
    /**
     * When a language was asked: the tag of the language title and sends are in (en when the package has no words for it), for a client to mark the text with.
     */
    language?: string;
    /**
     * SHA-256 over the source and the operation's file; after a change a read's earlier test and an action's last status no longer count, and an action is back on Ask first.
     */
    digest: string;
    input: {
        [k: string]: unknown;
    };
    output: {
        [k: string]: unknown;
    };
    /**
     * The accounts the person has it switched on for (PUT /accounts/{id}/operations/{operation}), without an account Via MCP where it is only Via browser (held). An assistant may run a read or ask for an action only on these.
     */
    on?: string[];
    /**
     * A read only: per account id, its last test at this digest. An account without one was not tested since the read changed: show "Not tested yet".
     */
    test?: {
        [k: string]: Test;
    };
    /**
     * An action only: the accounts it runs on without asking (Without asking, a standing grant that holds now); on the others it asks first.
     */
    free?: string[];
    /**
     * An action only: per account id, its last status: the latest of its runs at this digest that ended (done, failed or uncertain), a person's test or an assistant's. An account without one has not run it since the action changed.
     */
    last?: {
        [k: string]: LastAction;
    };
    versions?: OperationVersions;
    /**
     * A list read that reads the site page by page (its `more`), its limit from an input field with a maximum: that field (input), the most rows to ask for (most), the rows of one page (step: the field's default, else 25), and the field of a row that tells it from the others (key: its `more`'s key, when it names one). A larger limit reads again from the top, or on from a person's last read with its cursor (ReadResult.cursor). Absent on any other operation.
     */
    pages?: {
        input: string;
        most: number;
        step: number;
        key?: string;
    };
    [k: string]: unknown;
}
export interface Test {
    at: string;
    outcome: "verified" | "failed";
    /**
     * A failed test: why, as the read's result gives it (ReadResult.reason).
     */
    reason?: Reason;
    [k: string]: unknown;
}
export interface LastAction {
    /**
     * The action's id (GET /actions/{id}).
     */
    action: string;
    status: "done" | "failed" | "uncertain";
    /**
     * When it ended.
     */
    at: string;
    [k: string]: unknown;
}
export interface TestAll {
    account: string;
    /**
     * `stopped`: the person stopped it, or a reason stopped the rest.
     */
    state: "none" | "running" | "done" | "stopped";
    /**
     * Only while `state` is `running` after a stop was asked for, until the in-flight read has ended.
     */
    stopping?: true;
    /**
     * When it started; not with `none`. A read's test after it is newer than what this Test all says of the read.
     */
    startedAt?: string;
    /**
     * Each read in the order it runs.
     */
    reads: TestAllRead[];
    [k: string]: unknown;
}
export interface TestAllRead {
    operation: string;
    state: "waiting" | "running" | "verified" | "failed" | "skipped" | "nothing-to-test-with" | "needs-a-value" | "not-run";
    /**
     * failed: as the read's result gives it (ReadResult.reason). not-run: signed-out, challenge, other-account, account removed, source removed, source withdrawn, stopped (by the person), read removed (the source was updated without it), or error.
     */
    reason?: string;
    /**
     * skipped, nothing-to-test-with, and a read waiting for one: the read it takes a value from.
     */
    needs?: string;
    /**
     * verified or failed: as the read's result gives it (ReadResult.unlisted).
     */
    unlisted?: string[];
    [k: string]: unknown;
}
export interface ReadSwitch {
    account: string;
    operation: string;
    on: boolean;
    /**
     * A read: its last test on this account at the read's current digest; absent when there is none.
     */
    test?: Test;
    /**
     * An action only: `ask` (Ask first, the default): every run waits for the person's approval; `free` (Without asking): an assistant's ask runs at once, on a standing grant that holds now.
     */
    mode?: "ask" | "free";
    /**
     * An action: its last status on this account at its current digest; absent when there is none.
     */
    last?: LastAction;
    [k: string]: unknown;
}
export interface SwitchRequest {
    on?: boolean;
    /**
     * An action only. `free` needs `fields` and `signature`.
     */
    mode?: "ask" | "free";
    /**
     * With `mode: "free"`: the standing grant's fields exactly as GET /accounts/{id}/operations/{operation}/grant gave them.
     */
    fields?: string;
    /**
     * With `mode: "free"`: Ed25519 over the UTF-8 bytes of `fields`, base64url, by the device that sends this request: a person's.
     */
    signature?: string;
    [k: string]: unknown;
}
export interface StandingGrant {
    /**
     * The RFC 8785 canonical JSON of {kind: "standing", engine, account: {id, source, name}, operation, digest, mode: "free", grantedAt}: the engine's identity, the account, the action and its digest now, and when the engine made them. Never an approval's fields: those have an input, a number and an expiry, and no kind.
     */
    fields: string;
    [k: string]: unknown;
}
export interface TryOutRequest {
    account: string;
    operation: string;
    input?: {
        [k: string]: unknown;
    };
    /**
     * A lookup for a form on the device, not a test: it keeps nothing.
     */
    lookup?: true;
    /**
     * The IANA time zone of the person who tests: the days a read's address names (`{days.<n>.<form>}`) and a calendar's window are counted in it, unless the source names its own. The engine's own zone when left out.
     */
    timeZone?: string;
    [k: string]: unknown;
}
export interface TestReadRequest {
    /**
     * An account of an added source.
     */
    account: string;
    /**
     * One of the source's own reads; or give draft.
     */
    operation?: string;
    /**
     * A read as the source's `operations/<id>.json` would hold it, to try before it is proposed; checked with the source as it is added.
     */
    draft?: {
        [k: string]: unknown;
    };
    input?: {
        [k: string]: unknown;
    };
    /**
     * The IANA time zone of the person the assistant works for: the days a read's address names (`{days.<n>.<form>}`) and a calendar's window are counted in it, unless the source names its own. The engine's own zone when left out.
     */
    timeZone?: string;
    [k: string]: unknown;
}
export interface TestRead {
    outcome: "verified" | "failed";
    reason?: Reason;
    /**
     * Where it stopped, such as "Step 2 (extract)": never more, as the rest of a failure's words may hold what was read.
     */
    detail?: string;
    /**
     * The output's shape, never its values: per field its type (text, number, yes-no, time, address, picture, list, object, nothing), a text's length, a list's count and its items' fields with how many items have each.
     */
    output?: {
        [k: string]: unknown;
    };
    end?: boolean;
    /**
     * The page the read ended on, as its elements: tag, id, classes and a few attributes' names, each text a length; the same siblings counted once. Cut at 24 KB.
     */
    page?: string;
    /**
     * As a read's `unlisted`.
     */
    unlisted?: string[];
    [k: string]: unknown;
}
export interface ReadResult {
    outcome: "verified" | "failed";
    output?: {
        [k: string]: unknown;
    };
    end?: boolean;
    /**
     * Only on a verified read whose server said it left something out (Via MCP, the operation's `partial`).
     */
    partial?: true;
    /**
     * Only on a person's verified list read in the engine's browser that stopped before its end: the same read with a larger limit and this cursor goes on in the page it left, instead of from the top, while that page is open.
     */
    cursor?: string;
    /**
     * Why it failed, a code of the closed list (codes.json): a read's reasons, and for an open source the fetcher's (format/README.md, "An open source").
     */
    reason?: Reason;
    /**
     * What was wrong in English, for the log and the assistant; a person reads the reason's words.
     */
    detail?: string;
    /**
     * A read in the engine's browser, verified or failed: the origins its page asked for that the address filter refused because the source does not list them (`origins`, each entry exactly its address), sorted; absent when there were none. What the source's list may be missing: the team completes the list from these. The log's `refused` lines name them too (`unlisted`), also during a sign-in and an action.
     */
    unlisted?: string[];
    [k: string]: unknown;
}
export interface TryOut {
    result: ReadResult;
    /**
     * The test as kept; none for a lookup.
     */
    test?: Test;
    [k: string]: unknown;
}
export interface ActionRequest {
    account: string;
    operation: string;
    input: {
        [k: string]: unknown;
    };
    [k: string]: unknown;
}
export interface Action {
    id: string;
    /**
     * `asking`: running, its MCP server waits on the person's answer to `elicitation`.
     */
    status: "pending" | "denied" | "expired" | "running" | "asking" | "done" | "failed" | "uncertain";
    account: string;
    source: string;
    operation: string;
    digest: string;
    /**
     * A device id, or token:<id> for an assistant.
     */
    askedBy: string;
    askedAt: string;
    expiresAt: string;
    /**
     * What a device signs to approve: the RFC 8785 canonical JSON of {account: {id, source, name}, digest, engine, expiresAt, inputSha256, nonce, operation}, and for a tool of an MCP server's account (source `mcp:<id>`) also `host`: where the call goes, exactly the WHATWG `URL.host` of the server's address as the person added it (lower case, IPv6 in brackets, the scheme's default port dropped): `https://MCP.Example:443/mcp` signs `mcp.example`, `https://mcp.example:8443/` signs `mcp.example:8443`, `http://[::1]:8080/` signs `[::1]:8080`. For a typed action on a gallery MCP server with workspaces (`mcp.context`), also `context`: the canonical JSON of the active workspace's `take` fields when one is active. For an account Via MCP (source format 19) also `host`, its source's server's, `tool`, the tool the call goes to (mcp-call.ts toolOf), and `sends`: the arguments the call sends (mcp-call.ts sendsOf), a value a lookup finds at run time never a text but the object `{"$found": "<field>"}`, and a text with such a value inside `{"$join": [<texts and $found objects in order>]}`, an object with a key of its own starting with `$` (from the input) as `{"$literal": <it>}`, everything else as the input gave it; a device shows them as what is sent, a `$found` as found when the call runs. For a person's MCP server, `operation` is the tool's own name, raw, or for a typed operation of the gallery entry at that address (source format 16) its id, whose `digest` pins the tool and the fixed `call` it is sent with, and `account.name` the server's fixed name (see McpServer.name), which a later listing never changes. A device refuses an MCP server's fields without `host`, or with one not in that form (empty, a space or a control character, upper case, a path, a user, an IPv6 address without brackets); a port stays only where the address's scheme does not drop it, so `mcp.example:443` is an http address's.
     */
    fields: string;
    /**
     * The input as RFC 8785 canonical JSON; its UTF-8 bytes hash to inputSha256.
     */
    input: string;
    approvedBy: string | null;
    deniedBy: string | null;
    /**
     * Why it failed or is uncertain, a code of the closed list (codes.json); null otherwise.
     */
    reason: Reason | null;
    /**
     * The field of the approved input the reason is about: with `read-back`, the one the page showed otherwise, when the engine knows which; null otherwise.
     */
    reasonInput: string | null;
    /**
     * What was wrong in English, for the log and the assistant; a person reads the reason's words.
     */
    detail: string | null;
    receipt: {
        [k: string]: unknown;
    } | null;
    /**
     * An uncertain action: what the page showed after the click.
     */
    after: string | null;
    /**
     * The device that marked an uncertain action done or asked for it again.
     */
    settledBy: string | null;
    /**
     * The new action asked for in place of this uncertain one.
     */
    askedAgain: string | null;
    /**
     * Only on an action that ran on a standing grant (Without asking), without an approval of its own: `approvedBy` is then the device that gave the grant.
     */
    standing?: true;
    /**
     * Only on an asking action: the MCP server's question (form elicitation), shown to the person as an approval card with the server's own words. A form of no fields or of exactly one boolean field is answered from the approval and never asked. An action's receipt keeps each question's message and the answer under `elicitations`.
     */
    elicitation?: {
        /**
         * This question's id: an answer names it, so one meant for an earlier question is refused.
         */
        id: string;
        /**
         * The server's name, as it gave it.
         */
        server: string;
        /**
         * The server's message, as it wrote it.
         */
        message: string;
        /**
         * MCP's form: an object of primitive fields (text, number, boolean, an enum), with required.
         */
        requestedSchema: {
            [k: string]: unknown;
        };
        [k: string]: unknown;
    };
    [k: string]: unknown;
}
export interface ElicitationAnswer {
    /**
     * The question's id (Action.elicitation.id) this answers.
     */
    question: string;
    action: "accept" | "decline" | "cancel";
    /**
     * With accept: the person's values, fitting the question's requestedSchema.
     */
    content?: {
        [k: string]: unknown;
    };
}
export interface ApprovalRequest {
    /**
     * The fields as signed: the action's `fields`, or with an earlier expiresAt.
     */
    fields: string;
    /**
     * Ed25519 over the UTF-8 bytes of `fields`, base64url, by the device that sends this request.
     */
    signature: string;
    [k: string]: unknown;
}
export interface Settings {
    /**
     * How long a pending action waits for approval; 15 minutes by default.
     */
    approvalExpiryMs: number;
    [k: string]: unknown;
}
export interface TokenRequest {
    kind: "run";
    /**
     * @minItems 1
     */
    accounts: [string, ...string[]];
    /**
     * 24 hours by default, and at most.
     */
    expiresInMs?: number;
    /**
     * What the runs of one conversation share, named by the engine that issues the token (the assistant engine names a conversation's): an action one of its tokens asked for is seen by every token of the same engine and scope (`get_action`), so the conversation goes on after the person's approval. Without it, the token is a scope of its own.
     */
    scope?: string;
    /**
     * A person waits for this token's reads (an item they opened). They go ahead of the account's other waiting runs and do not wait the source's time between runs, unless the site asked for a robot check since; the account's browser stays open a few minutes after.
     */
    person?: true;
    /**
     * The IANA time zone of the person the runs are for: the days a read's address names (`{days.<n>.<form>}`) and a calendar's window are counted in it, unless the source names its own. The engine's own zone when left out.
     */
    timeZone?: string;
    [k: string]: unknown;
}
export interface Token {
    id: string;
    kind: "run";
    accounts: string[];
    issuedBy: string;
    issuedAt: string;
    expiresAt: string;
    state: "unused" | "in use" | "ended";
    /**
     * session closed, expired or revoked.
     */
    endedWhy: string | null;
    /**
     * The scope it was issued with, if any.
     */
    scope?: string;
    /**
     * Issued for a person who waits.
     */
    person?: true;
    [k: string]: unknown;
}
export interface IssuedToken {
    id: string;
    kind: "run";
    accounts: string[];
    issuedBy: string;
    issuedAt: string;
    expiresAt: string;
    state: "unused" | "in use" | "ended";
    /**
     * session closed, expired or revoked.
     */
    endedWhy: string | null;
    /**
     * The secret, shown once: give it to the assistant as its bearer token.
     */
    token: string;
    /**
     * Issued for a person who waits.
     */
    person?: true;
    [k: string]: unknown;
}
/**
 * A tool of an MCP server. `title`, `description` and `input` are what the person switched on (for a new tool, what the server lists): the server's own words, never reviewed by Your Canvas; only these reach an assistant. Bounded as listed: a tool whose name is longer than 128 characters or whose input schema takes more than 32 KiB (canonical JSON) is not taken, its title is cut at 200 characters and its description at 4000.
 */
export interface McpTool {
    name: string;
    title: string;
    description: string;
    /**
     * The tool's input schema, as the server gave it.
     */
    input: {
        [k: string]: unknown;
    };
    /**
     * SHA-256 over the canonical JSON of the tool's name, title, description and input schema, as switched on; absent for a tool never switched on.
     */
    digest?: string;
    /**
     * `active`: the server lists it as it was switched on; `new`: never switched on (a tool added after the server's first listing starts off); `changed`: the server lists it otherwise, see `listed` (it went off, on `ask`); `removed`: the server no longer lists it (off).
     */
    state: "active" | "new" | "changed" | "removed";
    on: boolean;
    /**
     * `ask` (Ask first, the default): every call waits for the person's approval; `free` (Without asking): a call runs at once, always, except in an assistant's preview of a widget, which calls no tool of an MCP server. The answer of a call without asking is taken up to 256 KiB (its JSON); a larger one fails the read with reason `mcp too large`. An action's receipt keeps up to 64 KiB of the answer for 30 days, then only its size and SHA-256.
     */
    mode: "ask" | "free";
    /**
     * What the server says the tool does (its annotations): a help for grouping, never trusted.
     */
    hints: {
        readOnly?: boolean;
        destructive?: boolean;
        [k: string]: unknown;
    };
    /**
     * A new or changed tool: as the server lists it now, and the digest to switch that on with.
     */
    listed?: {
        title: string;
        description: string;
        input: {
            [k: string]: unknown;
        };
        digest: string;
        [k: string]: unknown;
    };
    [k: string]: unknown;
}
/**
 * A person's MCP server at an address: an account of its own (`kind: mcp`). Not reviewed by Your Canvas.
 */
export interface McpServer {
    account: string;
    url: string;
    /**
     * Fixed: the name the person gave, else the server's own at its first listing (its `initialize` title or name; its host until then), which no later listing changes.
     */
    name: string;
    addedAt: string;
    /**
     * When its tools were last listed; null before a listing worked.
     */
    listedAt: string | null;
    /**
     * Why the last try to reach it failed (`mcp needs key`, `mcp unreachable`, `mcp home network`, ...); null when it worked.
     */
    problem: {
        code: string;
        [k: string]: unknown;
    } | null;
    /**
     * Whether the host put a key on the last listing's requests.
     */
    keyed: boolean;
    tools: McpTool[];
    /**
     * Only on a gallery MCP server whose sign-in may hold more than one workspace (`mcp.context`): the workspaces seen in this sign-in and the one chosen.
     */
    context?: {
        choices: {
            id: string;
            name: string;
            detail?: string;
            [k: string]: unknown;
        }[];
        /**
         * The id of the chosen workspace, when one was chosen and holds now (or the only one when the sign-in holds one). Absent when the person still has to choose.
         */
        chosen?: string;
        [k: string]: unknown;
    };
    [k: string]: unknown;
}
/**
 * What a server at an address says before it is added: its name and how many tools it lists, or why it could not be read (`mcp needs key`: it asks for a key, which the host keeps for a server once it is added).
 */
export interface McpProbe {
    url: string;
    name?: string;
    tools?: number;
    problem: {
        code: string;
        [k: string]: unknown;
    } | null;
    [k: string]: unknown;
}
export interface LogLine {
    id: number;
    at: string;
    who: string;
    event: string;
    /**
     * Per event. `refused`: the request or address the engine refused (`by` gate or filter, `method`, `address` without its query) and, when the address filter refused it because the source does not list it, its origin as `unlisted`.
     */
    detail: {
        [k: string]: unknown;
    } | null;
    [k: string]: unknown;
}
