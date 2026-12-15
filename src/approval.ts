import { canonical } from "./canonical.ts";
import { sha256hex } from "./signing.ts";

export interface ApprovalFields {
  account: { id: string; source: string; name: string };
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

export type Display = { ok: true; fields: ApprovalFields; input: Record<string, unknown> } | { ok: false; reason: string };

function canonicalValue(bytes: Uint8Array): unknown {
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const value = JSON.parse(text);
    return canonical(value) === text ? value : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Whether `host` is a URL's host as the WHATWG parser writes it for an https or an http address: a host the parser
 * keeps as it is (no case, path, user, whitespace or control character it would change or drop), with a port only
 * where that scheme does not drop it.
 */
export function isUrlHost(host: unknown): host is string {
  if (typeof host !== "string" || !host || /[\s\p{Cc}]/u.test(host)) return false;
  return ["https", "http"].some((scheme) => {
    try {
      return new URL(`${scheme}://${host}/`).host === host;
    } catch {
      return false;
    }
  });
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * The fields and input to show, decoded from the bytes the engine sent: the fields' bytes (what the device signs)
 * and the canonical input. Refuses bytes that are not canonical JSON and an input whose SHA-256 is not the one in
 * the fields; a device signs nothing that was refused.
 */
export async function displayApproval(fieldsBytes: Uint8Array, inputBytes: Uint8Array): Promise<Display> {
  const fields = canonicalValue(fieldsBytes);
  if (!isObject(fields) || typeof fields.inputSha256 !== "string") {
    return { ok: false, reason: "The approval's fields are not canonical JSON with an input digest." };
  }
  const account = fields.account;
  if (isObject(account) && typeof account.source === "string" && account.source.startsWith("mcp:") && !isUrlHost(fields.host)) {
    return { ok: false, reason: "The approval of an MCP server's tool does not name the server's host." };
  }
  if (fields.host !== undefined && !isUrlHost(fields.host)) {
    return { ok: false, reason: "The approval's host is not a valid host." };
  }
  if (fields.imapHost !== undefined && (!isUrlHost(fields.imapHost) || !isUrlHost(fields.host))) {
    return { ok: false, reason: "The approval's mail server host is not valid." };
  }
  const input = canonicalValue(inputBytes);
  if (!isObject(input)) return { ok: false, reason: "The input is not canonical JSON." };
  if ((await sha256hex(inputBytes)) !== fields.inputSha256) {
    return { ok: false, reason: "The input does not match the digest in the approval's fields. Do not approve it." };
  }
  return { ok: true, fields: fields as unknown as ApprovalFields, input };
}

/**
 * What a device signs to put one action of one account on Without asking (a standing grant): as an approval's fields,
 * without an input, a number or an expiry, and with `kind` and `mode`, so a grant's bytes are never an approval's.
 */
export interface StandingGrantFields {
  kind: "standing";
  engine: string;
  account: { id: string; source: string; name: string };
  operation: string;
  /** The action's digest: a changed action is not granted. */
  digest: string;
  mode: "free";
  /** ISO time the engine made the fields. */
  grantedAt: string;
}

export type GrantDisplay = { ok: true; fields: StandingGrantFields } | { ok: false; reason: string };

const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const hasExactly = (value: Record<string, unknown>, keys: string[]) =>
  Object.keys(value).length === keys.length && keys.every((k) => Object.hasOwn(value, k));

/**
 * The fields of a standing grant to show, decoded from the bytes the device signs. Refuses bytes that are not canonical
 * JSON, and fields that are not exactly a standing grant's: a device signs nothing that was refused.
 */
export function displayStandingGrant(fieldsBytes: Uint8Array): GrantDisplay {
  const fields = canonicalValue(fieldsBytes);
  const refused = { ok: false as const, reason: "These are not the fields of a standing grant. Do not grant it." };
  if (!isObject(fields) || !hasExactly(fields, ["kind", "engine", "account", "operation", "digest", "mode", "grantedAt"])) return refused;
  const { kind, engine, account, operation, digest, mode, grantedAt } = fields;
  if (kind !== "standing" || mode !== "free" || ![engine, operation, digest, grantedAt].every(isText)) return refused;
  if (!isObject(account) || !hasExactly(account, ["id", "source", "name"]) || ![account.id, account.source, account.name].every(isText)) return refused;
  if (Number.isNaN(Date.parse(grantedAt as string))) return refused;
  if ((account.source as string).startsWith("mcp:")) return { ok: false, reason: "A tool of an MCP server is not granted here." };
  return { ok: true, fields: fields as unknown as StandingGrantFields };
}
