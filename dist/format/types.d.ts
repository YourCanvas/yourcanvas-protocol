export type JsonSchema = Record<string, unknown>;
/** What a source is for: the one group a client lists it under, and names in each language. */
export type Category = "social" | "mail" | "news" | "weather" | "money" | "home" | "government" | "tools" | "work" | "media" | "travel" | "shopping" | "sport";
export interface Source {
    id: string;
    name: string;
    origins: string[];
    loginOrigins?: string[];
    operationOrigins: string[];
    login: {
        url: string;
    };
    /** The account's name on the page; a list is tried in order (format 18: a list, `storage`, or none at all). */
    account?: AccountField | AccountField[];
    signedOut: string;
    challenge?: string;
    /** Present only when someone is signed in and the page is ready; a page without it is not complete (format 12). */
    signedIn?: string;
    /**
     * Clicked when a sign-in ends and `account` shows no name, to show it on a site that shows it nowhere else
     * (format 12): one path of up to three steps, or (format 18) up to three such paths tried in turn.
     */
    accountOpen?: string[] | string[][];
    /** Responses the sign-in check's page receives anyway that name the signed-in account (format 18). */
    accountResponse?: AccountResponse[];
    /** One address the sign-in check asks for, whose answer says signed in or out (format 18). */
    accountStatus?: AccountStatus;
    /** The WebSockets the pages need, each open during runs, exactly that address (format 12). */
    sockets?: SocketEntry[];
    settings?: JsonSchema;
    requests?: RequestEntry[];
    /**
     * `actionsPerDay` and `minActionIntervalMs`: how often the engine may act on one account (format/README.md);
     * `minRefetchMs` is for its reads without an account, as an open source's.
     */
    pacing?: {
        minIntervalMs?: number;
        actionsPerDay?: number;
        minActionIntervalMs?: number;
        minRefetchMs?: number;
    };
    category: Category;
    /** The countries the source is about (ISO 3166-1 alpha-2); without it, everywhere. */
    countries?: string[];
    /** The https address of the site whose icon the source shows; the gallery's build takes the favicon from there. */
    site?: string;
    /** One sentence for the person on what the source is for (format 15). */
    about?: string;
    /** How it reads, in a few words a client shows after its own word for via, such as RSS or Atom (format 15). */
    via?: string;
    /** For its reads without an account, as an open source's. */
    contact?: string;
    credit?: {
        text: string;
        licence: string;
    };
    pictureOrigins?: string[];
    /** The sign-in it shares with the sources that name the same one: one profile and session per account. */
    signIn?: string;
    /** Source format 19: Via browser and Via MCP, which a person chooses between per account. */
    versions?: Versions;
    /** Source format 21: named source interfaces this source satisfies, such as ["mail"]. */
    implements?: string[];
}
/** What a person reads about one version: what using it is like, and its limits. */
export interface VersionWords {
    about: string;
    limits?: string;
}
/** What names an account Via MCP (or checks an MCP entry's sign-in): the sign-in's verified email, or a read tool. */
export type McpAccount = {
    claim: "email";
} | {
    tool: string;
    args?: unknown;
    extract: "structured" | "text-json" | "answer";
    path: string;
};
/**
 * The two versions of a source (source format 19). An operation with `steps` runs Via browser, one with `mcp` Via MCP
 * (from format 20, an operation may have `mcp` without `steps`); an account is of one of them at a time.
 */
export interface Versions {
    browser: VersionWords;
    mcp: VersionWords & {
        /** What the person needs, worded by the app: signing in, or an OAuth app of their own at the site. */
        needs: "sign-in" | "own-app";
        /** The site's page on making that app. */
        help?: string;
        /** The site's own MCP server. */
        url: string;
        /** Each tool an operation calls, as the gallery judged it. */
        tools: Record<string, "read" | "write">;
        /** The OAuth scopes the sign-in asks for; without it the server's own list. */
        scopes?: string[];
        /** Extra parameters of the sign-in's authorization request, as the provider documents them. */
        authorize?: Record<string, string>;
        /** What names the account: the sign-in's verified email (OpenID Connect), or a read whose answer holds the name. */
        account: McpAccount;
    };
}
export type Version = keyof Versions;
/** One of two tools by a field of the input: `then` when it is true, else `else`. */
export interface ToolChoice {
    $if: string;
    then: string;
    else: string;
}
/** A check before an action's call (source format 26): the value a lookup found (`before`) equals the approved input's (`input`). */
export interface McpReadBack {
    before: string;
    input: string;
}
/** A lookup: a read tool's call whose map finds values. */
export interface McpLookup {
    tool: string;
    args?: unknown;
    extract: "structured" | "text-json" | "answer";
    map: OpenFields;
}
/**
 * An operation Via MCP (source format 19): one call of a tool of `versions.mcp`. `args` is a JSON template of its
 * arguments (`{input.<field>}`, `{before.<field>}`, `{"$split": …}`); `before` a lookup first; `map` reads the answer as
 * an open read's extract; `more` pages; `partial` names where the answer says it left something out.
 */
export interface McpCall {
    /** The tool, or one of two by a field of the input. */
    tool: string | ToolChoice;
    args?: unknown;
    /** `answer`: the whole answer as one object (mcp-call.ts answerEnvelope), for a server that answers in text, several blocks or resources. */
    extract: "structured" | "text-json" | "answer";
    map: OpenFields;
    /** Where the answer names a next page, and the argument it goes in for the next call. */
    more?: {
        from: string;
        arg: string;
    };
    /** Where the answer says it left something out: present and not empty means the result is partial. */
    partial?: string;
    /** Lookups first, one or up to three in turn: read tools whose maps find the values args use as `{before.<field>}`. */
    before?: McpLookup | McpLookup[];
}
/** A value in the page's `localStorage` (format 18): only in `source.account`. */
export interface StorageField {
    storage: string;
    after?: string;
    before?: string;
}
export type AccountField = Field | StorageField;
/** Where a JSON body holds the account's name (format 18): an open field's `path`, nothing more. */
export interface JsonName {
    path: string;
}
export interface AccountResponse {
    /** GET unless given. */
    method?: string;
    origin: string;
    path: string;
    query?: Record<string, string>;
    /** Exact top-level string fields of a JSON object request body (source format 23). */
    json?: Record<string, string>;
    name: JsonName | JsonName[];
}
export interface AccountStatus {
    url: string;
    name?: JsonName | JsonName[];
    /** A path prefix on the address's origin that a redirect to means signed out. */
    signedOut?: string;
}
export interface SocketEntry {
    /** wss://host[:port], exactly. */
    origin: string;
    /** The exact path, without a query. */
    path: string;
}
export interface RequestEntry {
    method: string;
    origin: string;
    path: string;
    query?: Record<string, string>;
    /** Exact top-level string fields of a JSON object request body (source format 23). */
    json?: Record<string, string>;
}
export interface Operation {
    id: string;
    title: string;
    description: string;
    effect: "read" | "action";
    input: JsonSchema;
    output: JsonSchema;
    /** Browser steps (Via browser). Optional from source format 20 when `mcp` is set (Only Via MCP). */
    steps?: Step[];
    returns?: string;
    limit?: number | string;
    more?: {
        scroll: string;
        key: string;
    } | {
        next: string;
        key: string;
    };
    empty?: {
        selector?: string;
        text?: string;
    };
    /**
     * `entries`: the entries inside `selector`, compared with the input split at its commas; `get`: an attribute read
     * instead of the text (`@data-hovercard-id`); `without`: elements inside `selector` left out of its text (format/README.md).
     */
    readBack?: {
        selector: string;
        input: string;
        entries?: string;
        get?: string;
        without?: string;
    }[];
    /**
     * A pair names a field of the receipt, or of the input the row must equal (format 12). `absent` (source format 27):
     * an action that removes something is confirmed when the row is gone; the end of the list the read always shows.
     */
    confirm?: {
        operation: string;
        input?: Record<string, unknown>;
        pairs: Array<{
            row: string;
            receipt: string;
            input?: never;
        } | {
            row: string;
            input: string;
            receipt?: never;
        }>;
        absent?: "first" | "last";
    };
    /** An action that sends something to someone else: a warning before it runs without asking. */
    sendsOut?: true;
    test?: TestBlock;
    /** Source format 19: the operation Via MCP. */
    mcp?: McpCall;
}
/** A read's input for Test all: per field a value as it is, or one another read of the source gives (format/README.md). */
export interface TestBlock {
    input: Record<string, unknown>;
}
/** A test input's value that another read of the same source gives, at a dotted path of its output. */
export interface TestFrom {
    $from: string;
    path: string;
}
/** Whether a test input's value is taken from another read: an object with `$from`. */
export declare const isTestFrom: (value: unknown) => value is TestFrom;
/**
 * Whether an operation is a read without an account: an open source's, or one a source with an account reads through
 * the fetcher. Its first step is a `fetch`.
 */
export declare const isOpenRead: (op: Operation | OpenOperation) => op is OpenOperation;
/** Every kind of step: a step has exactly one of these keys. */
export declare const STEP_KINDS: readonly ["goto", "wait", "fill", "click", "reveal", "extract"];
export type StepKind = (typeof STEP_KINDS)[number];
export declare const kindOf: (step: Step) => StepKind;
export type Step = {
    goto: string | string[];
    query?: Record<string, string | {
        when: string;
        value: string;
    }>;
} | {
    wait: string;
}
/**
 * `press`: a key pressed in the field after the value, when a value was typed; `entries`: the value split at its
 * commas, each entry typed and followed by `press`; `acts` (source format 23): the press is the action's acting step,
 * `Enter` or `Mod+Enter` only.
 */
 | {
    fill: string;
    value: string;
    press?: "Enter" | "Tab" | "Mod+Enter";
    entries?: true;
    acts?: true;
} | {
    click: string;
    acts?: true;
}
/**
 * A preparing step (source format 25): hovers the element, or right-clicks it to open its context menu, so the
 * controls it hides show. It never acts itself.
 */
 | {
    reveal: string;
    by: "hover" | "right-click";
} | {
    extract: Fields;
    as: string;
};
export type Fields = Record<string, Field | Field[]>;
/** A row matches a selector, or holds a text (in itself, or in the element `css` finds in it). */
export type RowMatch = string | {
    text: string;
    css?: string;
};
export interface Field {
    css?: string;
    up?: string;
    page?: string;
    self?: string;
    each?: Fields;
    skip?: RowMatch;
    only?: RowMatch;
    get?: "text" | "count" | "exists" | `@${string}`;
    without?: string;
    after?: string;
    before?: string;
    /** `picture`: an address the engine takes the picture from; the read gives the picture's id (format/README.md). */
    type?: "text" | "number" | "date" | "url" | "picture" | "markup" | "host";
    default?: string | number | boolean | null;
}
/** source.json of an open source: no account, no sign-in, no browser; its reads go through the fetcher. */
export interface OpenSource {
    id: string;
    name: string;
    kind: "open";
    /** Exact https origins, or a whole-origin or whole-address setting standing for its origin. */
    operationOrigins: string[];
    settings?: JsonSchema;
    /** The contact the service asks for, added to the fetcher's User-Agent. */
    contact?: string;
    credit?: {
        text: string;
        licence: string;
    };
    /** `minRefetchMs`: the least time before one address is asked again when its answer says nothing about freshness. */
    pacing?: {
        minIntervalMs?: number;
        minRefetchMs?: number;
    };
    category: Category;
    /** The countries the source is about (ISO 3166-1 alpha-2); without it, everywhere. */
    countries?: string[];
    /** The https address of the site whose icon the source shows; the gallery's build takes the favicon from there. */
    site?: string;
    /** One sentence for the person on what the source is for (format 15). */
    about?: string;
    /** How it reads, in a few words a client shows after its own word for via, such as RSS or Atom (format 15). */
    via?: string;
    /** Where its pictures may also come from, besides its operationOrigins: exact https origins. */
    pictureOrigins?: string[];
    /** Source format 21: named source interfaces this source satisfies. */
    implements?: string[];
}
/**
 * source.json of an MCP server: a service's own server for assistants. Not a package: a person adds it as one of their
 * MCP servers, by its address, on the app's own screen. From source format 16 it may hold typed operations on its tools.
 */
export interface McpSource {
    id: string;
    name: string;
    kind: "mcp";
    category: Category;
    site: string;
    /** One line on its card: what it connects. */
    about: string;
    /** One line on what using it costs the person, when it does. */
    costs?: string;
    /** One line the Add-a-server screen and the server's own screen show. */
    note?: string;
    /** `tools` (source format 16), `context` (17), `authorize` (19), `needs`/`help`/`scopes`/`account` (20). */
    mcp: {
        url: string;
        tools?: Record<string, "read" | "write">;
        context?: McpContext;
        authorize?: Record<string, string>;
        needs?: "sign-in" | "own-app";
        help?: string;
        scopes?: string[];
        account?: McpAccount;
    };
    /** Source format 21: named source interfaces this source satisfies. */
    implements?: string[];
}
/** Built-in IMAP/SMTP operation commands a `kind: "imap"` package's operations map onto (source format 21; `mail.draft` and `mail.forward` in 24). */
export declare const IMAP_COMMANDS: readonly ["inbox.list", "sent.list", "drafts.list", "folders.list", "search.list", "mail.open", "mail.send", "mail.reply", "mail.archive", "mail.flag", "mail.move", "mail.draft", "mail.forward"];
export type ImapCommand = (typeof IMAP_COMMANDS)[number];
/**
 * How a mail provider preset signs in: a password or app password (source format 21), or OAuth 2.0 with PKCE (RFC 6749,
 * RFC 7636) and SASL OAUTHBEARER (RFC 7628) or XOAUTH2 on IMAP and SMTP (source format 22). `authorize` and `token` are
 * the provider's endpoints as data; `clientId` is a public client without a secret, which a person may replace by their own.
 */
export type MailPresetAuth = {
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
/** One mail provider preset carried as pure data in an IMAP source's `source.json` (source format 21; OAuth in 22). */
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
    auth: MailPresetAuth;
    autoSavesSent?: boolean;
}
/** source.json of a mail source speaking IMAP4 (RFC 9051/3501) and SMTP submission (RFC 5321/6409) (source format 21). */
export interface ImapSource {
    id: string;
    name: string;
    kind: "imap";
    category: Category;
    site?: string;
    about?: string;
    via?: string;
    settings?: JsonSchema;
    pacing?: {
        minIntervalMs?: number;
        actionsPerDay?: number;
        minActionIntervalMs?: number;
    };
    countries?: string[];
    implements?: string[];
    presets?: MailPreset[];
}
/** operations/<id>.json of a `kind: "imap"` source (source format 21). */
export interface ImapOperation {
    id: string;
    title: string;
    description: string;
    effect: "read" | "action";
    command: ImapCommand;
    input: JsonSchema;
    output: JsonSchema;
    sendsOut?: true;
    test?: TestBlock;
}
/**
 * The account a server's tools want named in every call (source format 17), such as Stripe's `stripe_context` and
 * `livemode`: before a typed call the engine calls `tool`, a read tool no operation uses, takes the one item of the list
 * at `list` in its answer (none or several fail before anything is sent) and adds its `take` fields to the arguments.
 */
export interface McpContext {
    tool: string;
    extract: "text-json" | "structured";
    list: string;
    take: string[];
}
/** words.<tag>.json of an MCP server. */
export interface McpWords {
    name?: string;
    about?: string;
    costs?: string;
    note?: string;
    /** Per typed operation (source format 16): its title. */
    operations?: Record<string, {
        title?: string;
    }>;
}
/**
 * operations/<id>.json of an MCP server (source format 16): a typed read or action pinned to one tool and, for a tool that
 * dispatches on a field, to one value of it. The engine sends the input with `call` merged after it (mcpArguments), takes the output
 * from the answer as `extract` says, and checks it against `output`.
 */
export interface McpOperation {
    id: string;
    title: string;
    description: string;
    effect: "read" | "action";
    tool: string;
    /** Fixed fields; under `inputAt` an object of fixed fields merged after the input's. */
    call?: Record<string, string | number | boolean | Record<string, unknown>>;
    /** Source format 17: the argument the input goes in as an object, such as Stripe's `parameters`; the input is the arguments without it. */
    inputAt?: string;
    /**
     * Source format 20: a read's arguments as an `argsTemplate` (may name `{days.<n>.<form>}`); not with `call` or `inputAt`.
     * Source format 26: an action's too, naming only its input, which the approval shows.
     */
    args?: unknown;
    /** Source format 26: lookups first, read tools whose maps find values; with `readBack` an action checks them against its input. */
    before?: McpLookup | McpLookup[];
    /** Source format 26: an action's checks, just before its call, that a lookup found the approved input's value: else nothing is sent. */
    readBack?: McpReadBack[];
    input: JsonSchema;
    output: JsonSchema;
    /** Source format 19: `answer`, the whole answer as one object, which only a map reads. */
    extract: "text-json" | "structured" | "answer";
    /** Source format 19: the output read from the answer, as a package's operation Via MCP reads it; without it the answer is the output. */
    map?: OpenFields;
    /** Source format 19: with map, where the answer names a next page and the argument it goes in. */
    more?: {
        from: string;
        arg: string;
    };
    /** Source format 19: where the answer says it left something out. */
    partial?: string;
    sendsOut?: true;
}
/**
 * words.<tag>.json: a package's texts for a person in one language, under the keys of its English files. Never an
 * operation's or a field's description (for the model), never a credit (verbatim), never an enum value.
 */
export interface Words {
    /** Left out for a brand, which stays as it is. */
    name?: string;
    about?: string;
    via?: string;
    settings?: Record<string, {
        title?: string;
        description?: string;
    }>;
    operations?: Record<string, {
        title?: string;
        sends?: string;
    }>;
    /** Source format 19: per version, its about and limits. */
    versions?: Partial<Record<Version, Partial<VersionWords>>>;
}
export interface OpenOperation {
    id: string;
    title: string;
    description: string;
    effect: "read";
    /** Which input goes to which service, in plain words. */
    sends: string;
    input: JsonSchema;
    output: JsonSchema;
    steps: [FetchStep, OpenExtractStep];
    returns: string;
    limit?: number | string;
    test?: TestBlock;
}
/** A query value: a number of the input cut (not rounded) to at most `decimals` decimals. */
export interface Decimals {
    value: string;
    decimals: number;
}
export interface FetchStep {
    fetch: string;
    query?: Record<string, string | {
        when: string;
        value: string;
    } | Decimals>;
    /** JSON, a feed, a web page that names its feed, which is then read as one, or a calendar (iCalendar). */
    body: "json" | "feed" | "page" | "ics";
    /** The IANA time zone whose days `{days.<n>.<form>}` names, such as the service's; else the engine's. */
    timeZone?: string;
}
export interface OpenExtractStep {
    extract: OpenFields;
    as: string;
}
export type OpenFields = Record<string, OpenField | OpenField[]>;
export interface OpenField {
    path?: string;
    each?: OpenFields;
    type?: "text" | "number" | "date" | "month" | "url" | "picture" | "markup" | "host";
    /** A list's (each) may be [] (source format 19). */
    default?: string | number | boolean | null | [];
    /** A number cut (not rounded) to at most this many decimals. */
    decimals?: number;
    /** A number divided by this before its decimals: cents into euros. */
    divide?: number;
    /** Source format 19: true when the list at `path` holds this value, else false. */
    has?: string | number | boolean;
    /**
     * Source format 19: in the list at `path`, the first entry whose key equals the value at this path from the row, or
     * in an operation's mcp map the input's `{input.<field>}`.
     */
    find?: Record<string, string | {
        has: string | number | boolean;
    }>;
    /** With `find`: the field of the entry found, a path in it. */
    get?: string;
}
