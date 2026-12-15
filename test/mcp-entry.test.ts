import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import { checkPackages, makeBundle, makeShared, MCP_FORMAT, MCP_OPERATIONS_FORMAT, mcpFormatOf, parseBundle, readShared, BundleRefused, SOURCE_FORMAT } from "../src/bundle.ts";
import { FormatError, isMcpFiles, loadMcpFiles, loadPackageFiles, packageFiles, type PackageFiles } from "../src/format/load.ts";
import { secretInAddress } from "../src/format/origins.ts";

const root = path.resolve(import.meta.dirname, "..");
const ENTRY = path.join(root, "test/fixtures/mcp/standin-mcp");
const FEEDS = path.join(root, "test/fixtures/sources/feeds");

const withSource = (change: (s: Record<string, unknown>) => void, files: PackageFiles = packageFiles(ENTRY)): PackageFiles => {
  const source = JSON.parse(files.get("source.json")!.toString("utf8"));
  change(source);
  return new Map(files).set("source.json", Buffer.from(JSON.stringify(source)));
};
const rule = (name: string) => (error: unknown) => error instanceof FormatError && error.rule === name;

test("an MCP server's entry loads with its words, and is not a package", () => {
  const files = packageFiles(ENTRY);
  assert.ok(isMcpFiles(files));
  assert.ok(!isMcpFiles(packageFiles(FEEDS)));
  const server = loadMcpFiles(files);
  assert.equal(server.kind, "mcp");
  assert.equal(server.source.mcp.url, "https://mcp.automations.example.test/api/connect");
  assert.deepEqual(Object.keys(server.words), ["nl"]);
  assert.throws(() => loadPackageFiles(files), /it is an MCP server/);
});

test("an MCP server's address is https on its site's domain, with no user, password, query or fragment", () => {
  for (const url of [
    "https://mcp.automations.example.test/api/connect?token=abc",
    "https://mcp.automations.example.test/api/connect?profile=1",
    "https://me:secret@mcp.automations.example.test/api/connect",
    "https://mcp.automations.example.test/api/connect#x",
    "https://mcp.other.example.test/api/connect",
    "https://example.test/mcp",
  ]) {
    assert.throws(() => loadMcpFiles(withSource((s) => void ((s.mcp as { url: string }).url = url))), rule("mcp-address"), url);
  }
  assert.throws(() => loadMcpFiles(withSource((s) => void ((s.mcp as { url: string }).url = "http://mcp.automations.example.test/x"))), /schema/);
  assert.doesNotThrow(() => loadMcpFiles(withSource((s) => void ((s.mcp as { url: string }).url = "https://automations.example.test/mcp"))), "the site's own host");
});

test("an MCP server's folder holds only source.json, words that match it and its operations", () => {
  const files = packageFiles(ENTRY);
  assert.throws(() => loadMcpFiles(new Map(files).set("tests/run.json", Buffer.from("{}"))), rule("mcp-only-files"));
  assert.throws(() => loadMcpFiles(new Map(files).set("operations/run.json", Buffer.from("{}"))), /schema/, "an operation is read by its schema");
  const noNote = withSource((s) => void delete s.note);
  assert.throws(() => loadMcpFiles(noNote), rule("words-match-english"));
  assert.throws(() => loadMcpFiles(new Map(files).set("words.nl.json", Buffer.from(JSON.stringify({ tools: {} })))), /schema/);
  assert.throws(() => loadMcpFiles(withSource((s) => void (s.mcp = { url: "https://mcp.automations.example.test/x", tools: [] }))), /schema/, "per-tool words come with a later format");
});

test("a bundle carries an MCP server at its own format, apart from the packages; a shared file is never one", () => {
  const bytes = makeBundle({ serial: 1, madeAt: "2026-12-09T12:00:00.000Z", packages: [{ files: packageFiles(FEEDS) }, { files: packageFiles(ENTRY) }], withdrawn: [] });
  const written = JSON.parse(bytes.toString("utf8")).sources as Array<{ id: string; format: number }>;
  assert.deepEqual(written.map((s) => [s.id, s.format]), [["feeds", 10], ["standin-mcp", MCP_FORMAT]]);
  assert.ok(MCP_FORMAT <= SOURCE_FORMAT, "this version reads an MCP server");
  const checked = checkPackages(parseBundle(bytes));
  assert.deepEqual(checked.sources.map((s) => s.id), ["feeds"]);
  assert.deepEqual(checked.servers.map((s) => s.server.source.id), ["standin-mcp"]);
  assert.deepEqual(checked.skipped, []);
  const older = JSON.parse(bytes.toString("utf8"));
  older.sources[1].format = SOURCE_FORMAT + 1;
  assert.deepEqual(checkPackages(parseBundle(Buffer.from(JSON.stringify(older)))).skipped.map((s) => s.source), ["standin-mcp"], "an engine before its format skips it");
  assert.throws(() => makeShared(packageFiles(ENTRY)), BundleRefused);
  const shared = Buffer.from(JSON.stringify({ format: MCP_FORMAT, id: "standin-mcp", files: Object.fromEntries([...packageFiles(ENTRY)].map(([n, b]) => [n, b.toString("base64")])) }));
  assert.throws(() => readShared(shared), /it is an MCP server/);
});

test("an address that may hold a secret: a user or password, or a query named for a key or token", () => {
  assert.equal(secretInAddress("https://mcp.example.test/api/connect"), undefined);
  assert.equal(secretInAddress("https://mcp.example.test/api/connect?profile=work"), undefined);
  for (const q of ["token", "api_key", "apiKey", "secret", "auth", "password", "sig", "session_id", "Credential"]) {
    assert.equal(secretInAddress(`https://mcp.example.test/api/connect?${q}=x`), "query", q);
  }
  assert.equal(secretInAddress(" https://me:pw@mcp.example.test/ "), "user");
  assert.equal(secretInAddress("not an address"), undefined);
});

test("an entry whose words translate operations, even none, is format 16: 0.1.109's readers refuse that key", () => {
  assert.equal(mcpFormatOf(loadMcpFiles(packageFiles(ENTRY))), MCP_FORMAT);
  const files = packageFiles(ENTRY);
  const words = JSON.parse(files.get("words.nl.json")!.toString("utf8"));
  const translated = new Map(files).set("words.nl.json", Buffer.from(JSON.stringify({ ...words, operations: {} })));
  assert.equal(mcpFormatOf(loadMcpFiles(translated)), MCP_OPERATIONS_FORMAT);
});
