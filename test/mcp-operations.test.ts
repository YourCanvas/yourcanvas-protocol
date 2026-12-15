import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import { checkPackages, makeBundle, MCP_FORMAT, MCP_OPERATIONS_FORMAT, parseBundle, SOURCE_FORMAT } from "../src/bundle.ts";
import { FormatError, loadMcpFiles, outputOf, packageFiles, type PackageFiles } from "../src/format/load.ts";
import { catalogFrom, listed, stepsAgainst } from "../src/widget/steps.ts";
import { parseTask } from "../src/widget/tasks.ts";
import { widgetTask, parseWidget } from "../src/widget/widgets.ts";

const root = path.resolve(import.meta.dirname, "..");
const ENTRY = path.join(root, "test/fixtures/mcp/standin-mcp");
const rule = (name: string) => (error: unknown) => error instanceof FormatError && error.rule === name;
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });

const CARD = object({ id: { type: "string" }, name: { type: "string" }, due: object({ date: { type: ["string", "null"] }, complete: { type: "boolean" } }) });
const READ = {
  id: "cards.board", title: "The cards of a board", description: "Every open card of a board, by list.", effect: "read", tool: "boardRead",
  call: { action: "list_by_board" }, input: object({ board: { type: "string", maxLength: 500 } }), output: object({ lists: { type: "array", items: object({ name: { type: "string" }, cards: { type: "array", items: CARD } }) } }),
  extract: "text-json",
};
const ACTION = {
  id: "card.comment", title: "Comment on a card", description: "Posts a comment on a card.", effect: "action", tool: "cardWrite",
  call: { action: "add_comment" }, input: object({ cardId: { type: "string", maxLength: 500 }, text: { type: "string", minLength: 1, maxLength: 16384 } }), output: { type: "object" },
  extract: "text-json", sendsOut: true,
};
const json = (v: unknown) => Buffer.from(JSON.stringify(v));
const TOOLS = { boardRead: "read", cardWrite: "write" };
const withTools = (files: PackageFiles, tools: Record<string, string> | null = TOOLS) => {
  const source = JSON.parse(files.get("source.json")!.toString("utf8"));
  if (tools) source.mcp.tools = tools;
  else delete source.mcp.tools;
  return new Map(files).set("source.json", json(source));
};
const withOps = (ops: Array<Record<string, unknown>>, files: PackageFiles = withTools(packageFiles(ENTRY))) => {
  const out = new Map(files);
  for (const op of ops) out.set(`operations/${op.id}.json`, json(op));
  return out;
};

test("an MCP server's entry holds typed operations on its tools, each with its digest; its words may title them", () => {
  const server = loadMcpFiles(withOps([READ, ACTION]));
  assert.deepEqual(server.operations.map((o) => [o.id, o.manifest.effect, o.manifest.tool]), [["card.comment", "action", "cardWrite"], ["cards.board", "read", "boardRead"]]);
  assert.match(server.operations[0]!.digest, /^[0-9a-f]{64}$/);
  assert.notEqual(server.operations[0]!.digest, server.operations[1]!.digest);
  assert.ok(server.operations[1]!.validateInput({ board: "https://example.test/b/1" }));
  assert.ok(!server.operations[1]!.validateInput({ board: "x", action: "get" }), "the input takes no other field, the tool's dispatch included");
  const words = withOps([READ], new Map(withTools(packageFiles(ENTRY))).set("words.nl.json", json({ operations: { "cards.board": { title: "De kaarten van een bord" } } })));
  assert.equal(loadMcpFiles(words).words.nl?.operations?.["cards.board"]?.title, "De kaarten van een bord");
  assert.throws(() => loadMcpFiles(new Map(words).set("words.nl.json", json({ operations: { nope: { title: "Nee" } } }))), rule("words-match-english"));
});

test("a typed operation is refused when its file is misnamed, its input takes more, call overlaps it, or a read says it sends out", () => {
  assert.throws(() => loadMcpFiles(new Map(withTools(packageFiles(ENTRY))).set("operations/other.json", json(READ))), rule("id-is-file-name"));
  assert.throws(() => loadMcpFiles(withOps([{ ...READ, input: { type: "object", properties: {} } }])), rule("mcp-operation"));
  assert.throws(() => loadMcpFiles(withOps([{ ...READ, input: object({ action: { type: "string" } }) }])), rule("mcp-operation"));
  assert.throws(() => loadMcpFiles(withOps([{ ...READ, sendsOut: true }])), /schema/);
  assert.throws(() => loadMcpFiles(withOps([{ ...READ, extract: "markdown" }])), /schema/);
  assert.throws(() => loadMcpFiles(withOps([READ], withTools(packageFiles(ENTRY), null))), rule("mcp-operation"), "its tool is judged");
  assert.throws(() => loadMcpFiles(withOps([READ], withTools(packageFiles(ENTRY), { cardWrite: "write" }))), rule("mcp-operation"), "every tool it uses is judged");
  assert.throws(() => loadMcpFiles(withOps([ACTION], withTools(packageFiles(ENTRY), { cardWrite: "read" }))), rule("mcp-operation"), "an action's tool writes");
  assert.doesNotThrow(() => loadMcpFiles(withOps([{ ...READ, tool: "cardWrite", call: { action: "get" } }])), "a typed read may use a tool that can also write");
  assert.throws(() => loadMcpFiles(withTools(packageFiles(ENTRY), { boardRead: "maybe" })), /schema/);
  assert.throws(() => loadMcpFiles(withOps([{ ...READ, call: { action: { nested: true } } }])), rule("mcp-operation"), "only call under inputAt is an object");
});

test("an entry with operations is of format 16, one without stays 13, and an engine before 16 skips the first", () => {
  const bytes = makeBundle({ serial: 1, madeAt: "2026-12-09T12:00:00.000Z", packages: [{ files: withOps([READ]) }], withdrawn: [] });
  assert.deepEqual(JSON.parse(bytes.toString("utf8")).sources.map((s: { format: number }) => s.format), [MCP_OPERATIONS_FORMAT]);
  const plain = makeBundle({ serial: 1, madeAt: "2026-12-09T12:00:00.000Z", packages: [{ files: packageFiles(ENTRY) }], withdrawn: [] });
  assert.deepEqual(JSON.parse(plain.toString("utf8")).sources.map((s: { format: number }) => s.format), [MCP_FORMAT]);
  const judged = makeBundle({ serial: 1, madeAt: "2026-12-09T12:00:00.000Z", packages: [{ files: withTools(packageFiles(ENTRY)) }], withdrawn: [] });
  assert.deepEqual(JSON.parse(judged.toString("utf8")).sources.map((s: { format: number }) => s.format), [MCP_OPERATIONS_FORMAT], "judged tools alone are of format 16");
  const checked = checkPackages(parseBundle(bytes));
  assert.deepEqual(checked.servers[0]!.server.operations.map((o) => o.id), ["cards.board"]);
});

test("a typed output comes from the JSON in the first text block or from structuredContent, checked against output; nothing half", () => {
  const [read] = loadMcpFiles(withOps([READ])).operations;
  const good = { lists: [{ name: "Doing", cards: [{ id: "c1", name: "Send Q4 invoices", due: { date: "2026-12-10T13:00:00.000Z", complete: false } }] }] };
  assert.deepEqual(outputOf(read!, { content: [{ type: "text", text: JSON.stringify(good) }] }), { ok: true, output: good });
  assert.deepEqual(outputOf(read!, { content: [{ type: "text", text: "not json" }] }), { ok: false, error: false, why: "The answer's first text block is not JSON." });
  assert.deepEqual(outputOf(read!, { content: [] }), { ok: false, error: false, why: "The answer has no text block." });
  const changed = outputOf(read!, { content: [{ type: "text", text: JSON.stringify({ lists: [{ name: "Doing", cards: [{ id: "c1", title: "x" }] }] }) }] });
  assert.ok(!changed.ok && !changed.error && changed.why.startsWith("The answer does not fit the operation's output"), JSON.stringify(changed));
  assert.deepEqual(outputOf(read!, { isError: true, content: [{ type: "text", text: '{"error":true,"message":"not enabled"}' }] }), { ok: false, error: true, why: '{"error":true,"message":"not enabled"}' });
  const structured = { ...read!, manifest: { ...read!.manifest, extract: "structured" as const } };
  assert.deepEqual(outputOf(structured, { content: [{ type: "text", text: "{}" }], structuredContent: good }), { ok: true, output: good });
  assert.deepEqual(outputOf(structured, { content: [{ type: "text", text: JSON.stringify(good) }] }), { ok: false, error: false, why: "The answer has no structuredContent." });
});

test("a step that names an entry runs on the MCP server's account that is that entry; a widget binds it the same way", () => {
  const MCP = "8f6e2f4a-0000-4000-8000-000000000001";
  const accounts = [{ id: MCP, source: `mcp:${MCP}`, name: "Trello", settings: { url: "https://mcp.trello.com/v1" }, kind: "mcp", entry: "trello", addedAt: "2026-12-09T20:00:00.000Z" }];
  const operations = [{ source: "trello", id: "cards.board", title: "The cards of a board", description: "", effect: "read", digest: "d", input: READ.input, output: READ.output, on: [MCP] }];
  const catalog = catalogFrom(accounts, operations);
  assert.equal(catalog.operation(MCP, "cards.board")?.title, "The cards of a board");
  assert.equal(catalogFrom([{ ...accounts[0], entry: undefined }], operations).operation(MCP, "cards.board"), undefined, "without the entry it is a plain server");
  const task = parseTask({ name: "t", kind: "fixed run", accounts: [MCP], when: { rrule: "FREQ=HOURLY", timeZone: "UTC" }, what: { steps: [{ id: "b", account: MCP, operation: "cards.board", input: { board: "https://trello.com/b/x" } }] } }, Date.parse("2026-12-09T12:00:00Z"));
  assert.equal(stepsAgainst(task, catalog), undefined);
  assert.equal(typeof listed, "function");
  const file = parseWidget({
    format: 9, id: "board", version: 1, group: "work", wall: "valley-cloud", name: "Board", line: "A board's cards, list by list.", taskName: "Board",
    when: { rrule: "FREQ=MINUTELY;INTERVAL=30" },
    steps: [{ id: "b", source: "trello", operation: "cards.board", input: { board: "https://trello.com/b/x" } }, { id: "cards", list: { from: [{ $from: "b", items: "lists.cards", carry: [{ field: "name", as: "listName" }] }], limit: 30 } }],
    tile: { label: "Board", view: { type: "repeat", items: { $from: "cards", path: "items" }, item: { type: "text", role: "title", value: { $item: "listName" } } } },
    sample: { b: { lists: [{ name: "Doing", cards: [{ id: "c1", name: "Send Q4 invoices", due: { date: null, complete: false } }] }] }, cards: { items: [{ id: "c1", name: "Send Q4 invoices", due: { date: null, complete: false }, listName: "Doing" }] } },
  }, Date.parse("2026-12-09T12:00:00Z"));
  const made = widgetTask(file, { answers: {}, accounts: { trello: MCP }, timeZone: "Europe/Amsterdam" }, accounts, operations, []);
  assert.deepEqual((made.task as { accounts: string[] }).accounts, [MCP]);
});
