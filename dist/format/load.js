import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { Ajv2020 } from "ajv/dist/2020.js";
import { addressSettings, checkImapOperation, checkImapSource, checkImplements, checkVersions, checkMcpOperation, checkMcpSource, checkMcpWords, checkOpenOperation, checkOpenSource, checkOperation, checkPackage, checkSource, checkTests, checkWords, checkWordsTag, compileSchema, FormatError, urlSettings } from "./rules.js";
import { isAddress, isOrigin } from "./templates.js";
import { LIST_CEILING } from "./pick.js";
import { answerOf, mapAnswer } from "./mcp-call.js";
import { isOpenRead } from "./types.js";
export { FormatError };
/** Whether a loaded operation is a read without an account: its first step is a `fetch`. */
export const isOpenOperation = (op) => "steps" in op.manifest && isOpenRead(op.manifest);
/** A source with an account as an open source, for its reads without an account: what the fetcher's rules read. */
export function asOpenSource(source) {
    const { id, name, operationOrigins, settings, contact, credit, pacing, category, countries, site, about, via, pictureOrigins } = source;
    return Object.fromEntries(Object.entries({ id, name, kind: "open", operationOrigins, settings, contact, credit, pacing, category, countries, site, about, via, pictureOrigins })
        .filter(([, v]) => v !== undefined));
}
/**
 * The part of a package read without an account, as an open package of the same id: an open source itself, or of a
 * source with an account its reads without an account, with its settings and words; undefined when
 * it has none. A connection of a source with an account is a connection of this part.
 */
export function openPart(pkg) {
    if (pkg.kind === "open")
        return pkg;
    if (pkg.kind === "imap")
        return undefined;
    const operations = pkg.operations.filter(isOpenOperation);
    if (!operations.length)
        return undefined;
    return { sourceBytes: pkg.sourceBytes, words: pkg.words, settingsProblem: pkg.settingsProblem, kind: "open", source: asOpenSource(pkg.source), operations };
}
const schema = JSON.parse(readFileSync(new URL("../../format/package.schema.json", import.meta.url), "utf8"));
const format = new Ajv2020({ strict: true, strictRequired: false, strictTypes: false, logger: false }).addSchema(schema, "package");
const validateSource = format.getSchema("package#/$defs/source");
const validateOperation = format.getSchema("package#/$defs/operation");
const validateOpenSource = format.getSchema("package#/$defs/openSource");
const validateOpenOperation = format.getSchema("package#/$defs/openOperation");
const validateImapSource = format.getSchema("package#/$defs/imapSource");
const validateImapOperation = format.getSchema("package#/$defs/imapOperation");
const validateWords = format.getSchema("package#/$defs/words");
const validateMcpSource = format.getSchema("package#/$defs/mcpSource");
const validateMcpWords = format.getSchema("package#/$defs/mcpWords");
const validateMcpOperation = format.getSchema("package#/$defs/mcpOperation");
/** The innermost error only: the ones after it are the schemas around it failing in turn. */
const schemaError = (errors) => {
    const e = errors?.[0];
    return e ? `${e.instancePath || "(top)"} ${e.message}` : "does not fit the format";
};
/** A package folder's files, by their path inside it, in order; only files and folders, never a link. */
export function packageFiles(dir) {
    const walk = (under) => readdirSync(path.join(dir, under), { withFileTypes: true })
        .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
        .flatMap((e) => {
        const name = path.posix.join(under, e.name);
        if (e.isDirectory())
            return walk(name);
        return e.isFile() ? [[name, readFileSync(path.join(dir, name))]] : [];
    });
    return new Map(walk(""));
}
function readJson(files, where) {
    const bytes = files.get(where);
    if (!bytes)
        throw new FormatError("json", where, "the file is missing");
    try {
        return { bytes, value: JSON.parse(bytes.toString("utf8")) };
    }
    catch {
        throw new FormatError("json", where, "the file is not valid JSON");
    }
}
/** Each part as its name, its length and its bytes, so no content can move from one part to the next. */
export function digestOf(parts) {
    const hash = createHash("sha256");
    for (const [name, bytes] of parts)
        hash.update(`${name}\0${bytes.length}\0`).update(bytes);
    return hash.digest("hex");
}
/** Reads and checks a package folder. Throws `FormatError` naming the broken rule. */
export const loadPackage = (dir) => loadPackageFiles(packageFiles(dir));
/**
 * The beginning of the id of a source a person imported from a file someone shared (bundle.ts `readShared`): kept for
 * those, so no package of the gallery has it.
 */
export const IMPORTED_PREFIX = "imported.";
/** Whether a folder's files are an MCP server's (its source.json's `kind` is `mcp`), not a package's. */
export function isMcpFiles(files) {
    try {
        return JSON.parse(files.get("source.json")?.toString("utf8") ?? "null")?.kind === "mcp";
    }
    catch {
        return false;
    }
}
/** Reads and checks an MCP server's files. Throws `FormatError` naming the broken rule. */
export function loadMcpFiles(files) {
    const { bytes: sourceBytes, value: source } = readJson(files, "source.json");
    if (!validateMcpSource(source))
        throw new FormatError("schema", "source.json", schemaError(validateMcpSource.errors));
    checkMcpSource(source, files.keys());
    const operations = [...files.keys()].filter((n) => /^operations\/[^/]+\.json$/.test(n)).sort().map((where) => {
        const { bytes, value } = readJson(files, where);
        if (!validateMcpOperation(value))
            throw new FormatError("schema", where, schemaError(validateMcpOperation.errors));
        const manifest = value;
        checkMcpOperation(manifest, where, source.mcp.tools, source.mcp.context);
        return { id: manifest.id, manifest, digest: digestOf([["source.json", sourceBytes], [where, bytes]]), validateInput: compileSchema(manifest.input), validateOutput: compileSchema(manifest.output) };
    });
    const words = {};
    for (const file of [...files.keys()].filter((n) => /^words\.[^/]*\.json$/.test(n)).sort()) {
        const tag = file.slice("words.".length, -".json".length);
        checkWordsTag(tag, file);
        const { value } = readJson(files, file);
        if (!validateMcpWords(value))
            throw new FormatError("schema", file, schemaError(validateMcpWords.errors));
        checkMcpWords(source, value, file, operations.map((o) => o.id));
        words[tag] = value;
    }
    return { kind: "mcp", source: source, sourceBytes, words, operations };
}
/** Checks a package from its files. Throws `FormatError` naming the broken rule; an MCP server's files are not a package (`loadMcpFiles`). */
export function loadPackageFiles(files) {
    const { bytes: sourceBytes, value: source } = readJson(files, "source.json");
    const kind = source?.kind;
    if (kind === "mcp")
        throw new FormatError("schema", "source.json", "it is an MCP server, which a person adds as one of their MCP servers, not a package");
    const open = kind === "open";
    const imap = kind === "imap";
    const check = open ? validateOpenSource : imap ? validateImapSource : validateSource;
    if (!check(source))
        throw new FormatError("schema", "source.json", schemaError(check.errors));
    if (open)
        checkOpenSource(source);
    else if (imap)
        checkImapSource(source);
    else
        checkSource(source);
    const names = [...files.keys()].sort();
    const operations = names.filter((n) => /^operations\/[^/]+\.json$/.test(n)).map((where) => {
        const { bytes, value } = readJson(files, where);
        if (open)
            return openOperationOf(source, sourceBytes, where, bytes, value);
        if (imap)
            return imapOperationOf(sourceBytes, where, bytes, value);
        return isOpenRead(value) ? openOperationOf(asOpenSource(source), sourceBytes, where, bytes, value) : operationOf(source, sourceBytes, where, bytes, value);
    });
    checkTests(operations.map((o) => o.manifest));
    checkImplements(source.implements, operations.map((o) => o.manifest));
    const words = {};
    for (const file of names.filter((n) => /^words\.[^/]*\.json$/.test(n))) {
        const tag = file.slice("words.".length, -".json".length);
        checkWordsTag(tag, file);
        const { value } = readJson(files, file);
        if (!validateWords(value))
            throw new FormatError("schema", file, schemaError(validateWords.errors));
        checkWords(source, operations.map((o) => o.manifest), value, file);
        words[tag] = value;
    }
    const settings = source.settings ?? { type: "object", additionalProperties: false };
    const imported = source.id.startsWith(IMPORTED_PREFIX);
    const validateSettings = compileSchema(settings);
    const parts = {
        sourceBytes,
        words,
        settingsProblem(value) {
            if (!validateSettings(value))
                return `The settings do not fit this source: ${schemaError(validateSettings.errors)}.`;
            for (const name of urlSettings(source)) {
                const given = value[name];
                if (given !== undefined && !isOrigin(given))
                    return `The setting ${name} must be a whole origin, such as https://mail.example.test.`;
                if ((open || imported) && given !== undefined && !String(given).startsWith("https://"))
                    return `The setting ${name} must be an https address.`;
            }
            for (const name of addressSettings(source)) {
                const given = value[name];
                if (given !== undefined && !isAddress(given))
                    return `The setting ${name} must be a whole https address, such as https://news.example.test/feed.xml.`;
            }
            return undefined;
        },
    };
    if (open)
        return { ...parts, kind: "open", source: source, operations: operations };
    if (imap)
        return { ...parts, kind: "imap", source: source, operations: operations };
    const all = operations;
    const own = all.filter((o) => !isOpenOperation(o)).map((o) => o.manifest);
    checkPackage(own);
    checkVersions(source, own, imported);
    return { ...parts, kind: "signed-in", source: source, operations: all };
}
function imapOperationOf(sourceBytes, where, bytes, value) {
    if (!validateImapOperation(value))
        throw new FormatError("schema", where, schemaError(validateImapOperation.errors));
    const manifest = value;
    checkImapOperation(manifest, where);
    return {
        id: manifest.id,
        manifest,
        digest: digestOf([["source.json", sourceBytes], [where, bytes]]),
        validateInput: compileSchema(manifest.input),
        validateOutput: compileSchema(manifest.output),
    };
}
function openOperationOf(source, sourceBytes, where, bytes, value) {
    if (!validateOpenOperation(value))
        throw new FormatError("schema", where, schemaError(validateOpenOperation.errors));
    const manifest = value;
    checkOpenOperation(source, manifest, where);
    return {
        id: manifest.id,
        manifest,
        digest: digestOf([["source.json", sourceBytes], [where, bytes]]),
        validateInput: compileSchema(manifest.input),
        validateOutput: compileSchema(manifest.output),
    };
}
function operationOf(source, sourceBytes, where, bytes, value) {
    if (!validateOperation(value))
        throw new FormatError("schema", where, schemaError(validateOperation.errors));
    const manifest = value;
    checkOperation(source, manifest, where);
    return {
        id: manifest.id,
        manifest,
        digest: digestOf([["source.json", sourceBytes], [where, bytes]]),
        validateInput: compileSchema(manifest.input),
        validateOutput: compileSchema(manifest.output),
    };
}
/** The fixed bytes an operation that is not a file yet is stored as. */
export const operationBytes = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`, "utf8");
/**
 * An operation of a package that is not in its folder (a builder's draft, a stored proposal), from its bytes: checked
 * by the same rules as the package's own, together with them, and digested the same way. Throws `FormatError`.
 */
export function loadOperation(pkg, bytes) {
    let value;
    try {
        value = JSON.parse(bytes.toString("utf8"));
    }
    catch {
        throw new FormatError("json", "the operation", "it is not valid JSON");
    }
    const id = value?.id;
    const where = typeof id === "string" && /^[a-z0-9][a-z0-9._-]*$/.test(id) ? `operations/${id}.json` : "the operation";
    const operation = operationOf(pkg.source, pkg.sourceBytes, where, bytes, value);
    const own = [...pkg.operations.filter((o) => !isOpenOperation(o)).map((o) => o.manifest), operation.manifest];
    checkPackage(own);
    checkVersions(pkg.source, own, pkg.source.id.startsWith(IMPORTED_PREFIX));
    checkTests([...pkg.operations.map((o) => o.manifest), operation.manifest]);
    return operation;
}
export * from "./mcp-call.js";
/**
 * The output of a typed operation of an MCP server from one answer: by its map when it has one (mapAnswer, the one
 * mapper), else taken as its `extract` says and checked against its `output`. A failure says why in words.
 */
export function outputOf(op, answer, o = {}) {
    const { map } = op.manifest;
    if (map)
        return mapAnswer(op.validateOutput, { ...op.manifest, map }, answer, { base: o.base ?? "about:blank", limit: o.limit ?? LIST_CEILING });
    const taken = answerOf(answer, op.manifest.extract);
    if (!taken.ok)
        return taken;
    if (!op.validateOutput(taken.output))
        return { ok: false, error: false, why: `The answer does not fit the operation's output: ${schemaError(op.validateOutput.errors)}.` };
    return taken;
}
/** A package's two versions (source format 19), or undefined for a source of one. */
export const versionsOf = (pkg) => (pkg?.kind === "signed-in" ? pkg.source.versions : undefined);
/** The versions an operation of a package runs in: Via browser by its steps, Via MCP by its mcp. */
export const operationVersions = (op) => "command" in op || isOpenRead(op) ? [] : [...(op.steps ? ["browser"] : []), ...(op.mcp ? ["mcp"] : [])];
/** Whether an operation of a package runs in this version. An open read runs in both: it needs no account. */
export const runsIn = (op, version) => "command" in op || isOpenRead(op) || (version === "browser" ? op.steps !== undefined : op.mcp !== undefined);
