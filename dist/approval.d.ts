export interface ApprovalFields {
    account: {
        id: string;
        source: string;
        name: string;
    };
    digest: string;
    engine: string;
    /** ISO time after which the approval is refused. */
    expiresAt: string;
    /** SHA-256 of the canonical input, lowercase hex. */
    inputSha256: string;
    /** The one-time number of this pending action. */
    nonce: string;
    /** The operation's id: for an MCP server's tool, the tool's own name, raw. */
    operation: string;
    /**
     * An MCP server's account (source `mcp:<id>`), an account Via MCP (source format 19), or an IMAP/SMTP account
     * (source format 21): where the call goes, the WHATWG `URL.host` of the server's address (`smtp.example:465`,
     * `imap.example:993`, `mcp.example`). Via browser an approval names none.
     */
    host?: string;
    /**
     * An IMAP/SMTP action that sends via SMTP (`host`) and may also read or update the mailbox over IMAP (reply, copy to
     * Sent): the IMAP server's `host:port`, shown and signed beside `host`.
     */
    imapHost?: string;
    /**
     * An account Via MCP only: the arguments the call sends (format/mcp-call.ts `sendsOf`), shown and signed; an object
     * `{"$found": "<field>"}` in them stands for what the call's lookup finds when it runs, `{"$join": [...]}` for a text with one.
     */
    sends?: Record<string, unknown>;
    /** An account Via MCP only: the tool the call goes to (format/mcp-call.ts `toolOf`, a choice by the input made), shown and signed. */
    tool?: string;
    /** An MCP server with workspaces (`mcp.context`): the canonical JSON of the chosen workspace's `take` fields that this approval binds. */
    context?: string;
}
export type Display = {
    ok: true;
    fields: ApprovalFields;
    input: Record<string, unknown>;
} | {
    ok: false;
    reason: string;
};
/**
 * Whether `host` is a URL's host as the WHATWG parser writes it for an https or an http address: a host the parser
 * keeps as it is (no case, path, user, whitespace or control character it would change or drop), with a port only
 * where that scheme does not drop it.
 */
export declare function isUrlHost(host: unknown): host is string;
/**
 * The fields and input to show, decoded from the bytes the engine sent: the fields' bytes (what the device signs)
 * and the canonical input. Refuses bytes that are not canonical JSON and an input whose SHA-256 is not the one in
 * the fields; a device signs nothing that was refused.
 */
export declare function displayApproval(fieldsBytes: Uint8Array, inputBytes: Uint8Array): Promise<Display>;
/**
 * What a device signs to put one action of one account on Without asking (a standing grant): as an approval's fields,
 * without an input, a number or an expiry, and with `kind` and `mode`, so a grant's bytes are never an approval's.
 */
export interface StandingGrantFields {
    kind: "standing";
    engine: string;
    account: {
        id: string;
        source: string;
        name: string;
    };
    operation: string;
    /** The action's digest: a changed action is not granted. */
    digest: string;
    mode: "free";
    /** ISO time the engine made the fields. */
    grantedAt: string;
}
export type GrantDisplay = {
    ok: true;
    fields: StandingGrantFields;
} | {
    ok: false;
    reason: string;
};
/**
 * The fields of a standing grant to show, decoded from the bytes the device signs. Refuses bytes that are not canonical
 * JSON, and fields that are not exactly a standing grant's: a device signs nothing that was refused.
 */
export declare function displayStandingGrant(fieldsBytes: Uint8Array): GrantDisplay;
