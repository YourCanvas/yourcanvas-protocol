import { canonical } from "./canonical.js";
import { sha256hex } from "./signing.js";
function canonicalValue(bytes) {
    try {
        const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        const value = JSON.parse(text);
        return canonical(value) === text ? value : undefined;
    }
    catch {
        return undefined;
    }
}
/**
 * Whether `host` is a URL's host as the WHATWG parser writes it for an https or an http address: a host the parser
 * keeps as it is (no case, path, user, whitespace or control character it would change or drop), with a port only
 * where that scheme does not drop it.
 */
export function isUrlHost(host) {
    if (typeof host !== "string" || !host || /[\s\p{Cc}]/u.test(host))
        return false;
    return ["https", "http"].some((scheme) => {
        try {
            return new URL(`${scheme}://${host}/`).host === host;
        }
        catch {
            return false;
        }
    });
}
const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
/**
 * The fields and input to show, decoded from the bytes the engine sent: the fields' bytes (what the device signs)
 * and the canonical input. Refuses bytes that are not canonical JSON and an input whose SHA-256 is not the one in
 * the fields; a device signs nothing that was refused.
 */
export async function displayApproval(fieldsBytes, inputBytes) {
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
    if (!isObject(input))
        return { ok: false, reason: "The input is not canonical JSON." };
    if ((await sha256hex(inputBytes)) !== fields.inputSha256) {
        return { ok: false, reason: "The input does not match the digest in the approval's fields. Do not approve it." };
    }
    return { ok: true, fields: fields, input };
}
const isText = (v) => typeof v === "string" && v.length > 0;
const hasExactly = (value, keys) => Object.keys(value).length === keys.length && keys.every((k) => Object.hasOwn(value, k));
/**
 * The fields of a standing grant to show, decoded from the bytes the device signs. Refuses bytes that are not canonical
 * JSON, and fields that are not exactly a standing grant's: a device signs nothing that was refused.
 */
export function displayStandingGrant(fieldsBytes) {
    const fields = canonicalValue(fieldsBytes);
    const refused = { ok: false, reason: "These are not the fields of a standing grant. Do not grant it." };
    if (!isObject(fields) || !hasExactly(fields, ["kind", "engine", "account", "operation", "digest", "mode", "grantedAt"]))
        return refused;
    const { kind, engine, account, operation, digest, mode, grantedAt } = fields;
    if (kind !== "standing" || mode !== "free" || ![engine, operation, digest, grantedAt].every(isText))
        return refused;
    if (!isObject(account) || !hasExactly(account, ["id", "source", "name"]) || ![account.id, account.source, account.name].every(isText))
        return refused;
    if (Number.isNaN(Date.parse(grantedAt)))
        return refused;
    if (account.source.startsWith("mcp:"))
        return { ok: false, reason: "A tool of an MCP server is not granted here." };
    return { ok: true, fields: fields };
}
