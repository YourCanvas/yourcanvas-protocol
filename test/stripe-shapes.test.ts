import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { makeBundle, MCP_CONTEXT_FORMAT, MCP_OPERATIONS_FORMAT, SOURCE_FORMAT } from "../src/bundle.ts";
import { beforeOf, entryCall, FormatError, loadMcpFiles, mcpArgs, packageFiles, type PackageFiles } from "../src/format/load.ts";
import { viewWrong } from "../src/widget/blocks.ts";
import { tenth, widgetFormatOf } from "../src/widget/format.ts";
import { parseTile, resolveTile } from "../src/widget/tiles.ts";
import { asTime, meets } from "../src/widget/values.ts";
import { formatValue } from "../src/view/render.ts";

const root = path.resolve(import.meta.dirname, "..");
const ENTRY = path.join(root, "test/fixtures/mcp/standin-mcp");
const rule = (name: string) => (error: unknown) => error instanceof FormatError && error.rule === name;
const json = (v: unknown) => Buffer.from(JSON.stringify(v));
const object = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const CONTEXT = { tool: "accounts", extract: "structured", list: "accounts", take: ["stripe_context", "livemode"] };
const READ = {
  id: "invoices", title: "Invoices", description: "Your invoices, newest first.", effect: "read", tool: "apiRead",
  call: { stripe_api_operation_id: "GetInvoices", parameters: { expand: ["data.customer"] } }, inputAt: "parameters",
  input: object({ limit: { type: "integer", minimum: 1, maximum: 100 } }), output: { type: "object" }, extract: "structured",
};
const entry = (ops: Array<Record<string, unknown>>, mcp: Record<string, unknown> = { tools: { accounts: "read", apiRead: "read", apiWrite: "write" }, context: CONTEXT }) => {
  const files = packageFiles(ENTRY);
  const source = JSON.parse(files.get("source.json")!.toString("utf8"));
  const out = new Map(files).set("source.json", json({ ...source, mcp: { ...source.mcp, ...mcp } }));
  for (const op of ops) out.set(`operations/${op.id}.json`, json(op));
  return out as PackageFiles;
};

test("an operation's input goes under inputAt with call's fixed fields of it, then call's others and the account's", () => {
  const call = entryCall(READ as never, CONTEXT as never);
  assert.deepEqual(mcpArgs(call.args, { input: { limit: 5 }, before: { stripe_context: "acct_1", livemode: false } }), {
    parameters: { limit: 5, expand: ["data.customer"] }, stripe_api_operation_id: "GetInvoices", stripe_context: "acct_1", livemode: false,
  });
  assert.deepEqual(mcpArgs(entryCall({ tool: "t", input: object({ id: { type: "string" } }), call: { action: "get" } } as never).args, { input: { id: "c1" } }), { id: "c1", action: "get" }, "without inputAt as before");
  assert.deepEqual(mcpArgs(entryCall({ tool: "t", input: object({ id: { type: "string" } }), inputAt: "parameters" } as never).args, { input: { id: "c1" } }), { parameters: { id: "c1" } });
});

test("inputAt and context are checked: call's object only at inputAt, no overlap, the account's tool a read nobody calls", () => {
  assert.equal(loadMcpFiles(entry([READ])).operations.length, 1);
  assert.throws(() => loadMcpFiles(entry([{ ...READ, call: { stripe_api_operation_id: "GetInvoices", other: { a: 1 } } }])), rule("mcp-operation"));
  assert.throws(() => loadMcpFiles(entry([{ ...READ, call: { stripe_api_operation_id: "GetInvoices", parameters: { limit: 3 } } }])), rule("mcp-operation"), "the input has limit");
  assert.throws(() => loadMcpFiles(entry([{ ...READ, inputAt: undefined, call: { stripe_api_operation_id: "GetInvoices", parameters: { a: 1 } } }])), rule("mcp-operation"));
  assert.throws(() => loadMcpFiles(entry([READ], { tools: { accounts: "write", apiRead: "read" }, context: CONTEXT })), rule("mcp-context"));
  assert.throws(() => loadMcpFiles(entry([{ ...READ, tool: "accounts" }])), rule("mcp-context"));
  assert.throws(() => loadMcpFiles(entry([{ ...READ, inputAt: undefined, call: { stripe_api_operation_id: "x" }, input: object({ livemode: { type: "boolean" } }) }])), rule("mcp-context"));
  assert.throws(() => loadMcpFiles(entry([{ ...READ, inputAt: "livemode", call: { stripe_api_operation_id: "GetInvoices" } }])), rule("mcp-context"));
  assert.throws(() => loadMcpFiles(entry([], { tools: { accounts: "read" }, context: { ...CONTEXT, take: [] } })), /schema/);
});

test("an entry with a context or an inputAt is of format 17; one with only operations stays 16", () => {
  assert.ok(SOURCE_FORMAT >= MCP_CONTEXT_FORMAT);
  const format = (files: PackageFiles) => JSON.parse(makeBundle({ serial: 1, madeAt: "2026-12-10T12:00:00.000Z", packages: [{ files }], withdrawn: [] }).toString("utf8")).sources[0].format;
  assert.equal(format(entry([READ])), MCP_CONTEXT_FORMAT);
  assert.equal(format(entry([], { tools: { accounts: "read" }, context: CONTEXT })), MCP_CONTEXT_FORMAT);
  assert.equal(format(entry([{ ...READ, inputAt: undefined, call: { stripe_api_operation_id: "GetInvoices" }, input: object({}) }], { tools: { apiRead: "read" } })), MCP_OPERATIONS_FORMAT);
});

test("the account comes from the one item of the context tool's list; none, several or a missing field is refused in words", () => {
  const answer = (accounts: unknown) => ({ structuredContent: { accounts }, content: [{ type: "text", text: "{}" }] });
  const before = entryCall(READ as never, CONTEXT as never).before![0]!;
  const found = (a: unknown) => beforeOf(before, a as never, { base: "about:blank", input: {} });
  assert.deepEqual(found(answer([{ stripe_context: "acct_1", livemode: false, name: "Shop sandbox" }])), { ok: true, values: { stripe_context: "acct_1", livemode: false } });
  assert.match((found(answer([])) as { why: string }).why, /holds 0 accounts/);
  assert.equal((found(answer([])) as { unclear?: true }).unclear, true);
  assert.equal((found({ isError: true, content: [{ type: "text", text: "Unauthorized" }] }) as { error?: boolean }).error, true);
  assert.match((found(answer([{ stripe_context: "a", livemode: true }, { stripe_context: "b", livemode: false }])) as { why: string }).why, /holds 2 accounts/);
  assert.match((found(answer([{ stripe_context: "a" }])) as { why: string }).why, /livemode has no value/);
  assert.match((found(answer([{ stripe_context: { x: 1 }, livemode: true }])) as { why: string }).why, /stripe_context has no value/);
  assert.match((found({ structuredContent: { other: [] } }) as { why: string }).why, /no list at accounts/);
});

test("an amount's currency may be where the data has it, and minor counts the currency's smallest unit", () => {
  const text = (value: object) => ({ type: "text", value });
  assert.equal(viewWrong(text({ $result: "json.p", as: "amount", currency: { $result: "json.c" }, minor: true })), undefined);
  assert.equal(viewWrong(text({ $result: "json.p", as: "amount", currency: { $result: "json.c", as: "text" } })), 'view.value.currency is where the code is, without "as".');
  const opened = parseTile({ task: "t", view: { type: "text", value: { $from: "p", path: "amount", as: "amount", currency: { $from: "nope", path: "currency" }, minor: true } } });
  assert.ok(opened, "the tree alone takes any step's id; the widget check holds it to the steps");
  assert.equal(viewWrong(text({ $result: "json.p", as: "number", minor: true })), 'view.value has "minor", which only an amount has, as true: the data counts the currency\'s smallest unit (cents).');
  assert.equal(viewWrong(text({ $result: "json.p", as: "amount", currency: "EUR", minor: false })), 'view.value has "minor", which only an amount has, as true: the data counts the currency\'s smallest unit (cents).');
  const tile = parseTile({ task: "t", view: { type: "repeat", items: { $result: "json.rows" }, item: text({ $item: "amount", as: "amount", currency: { $item: "currency" }, minor: true }) } });
  const rows = [{ amount: 1099, currency: "eur" }, { amount: 500, currency: "jpy" }, { amount: 1500, currency: "kwd" }, { amount: 500, currency: "isk" }, { amount: 100, currency: "euro" }, { amount: 100 }, { amount: 100, currency: "zzz" }];
  const drawn = resolveTile(tile, { task: "t", run: 1, at: 0, markdown: "", json: { rows } }) as any;
  const values = drawn.view.items.map((i: any) => i.block.parts?.[0]?.value ?? null);
  assert.deepEqual(values, [
    { as: "amount", value: 10.99, currency: "EUR" }, { as: "amount", value: 500, currency: "JPY" }, { as: "amount", value: 1.5, currency: "KWD" },
    { as: "amount", value: 5, currency: "ISK" }, null, null, null,
  ], "a currency that is no code, an unknown one or none gives no value and never a default");
  assert.equal(formatValue(values[0] as never, { lang: "en" }), "€10.99");
  assert.equal(formatValue(values[1] as never, { lang: "en" }), "¥500");
});

test("a number below 10^11 is a time in seconds, as Stripe writes created; above it milliseconds as before", () => {
  assert.equal(asTime(1796860011), 1796860011000);
  assert.equal(asTime(1796860011000), 1796860011000);
  assert.equal(asTime(-5), -5000);
  assert.equal(meets({ created: 1796860011 }, { field: "created", day: "today" }, { now: 1796860011000, timeZone: "Europe/Amsterdam" }), true);
  const tile = parseTile({ task: "t", view: { type: "text", value: { $result: "json.at", as: "time" } } });
  const drawn = resolveTile(tile, { task: "t", run: 1, at: 0, markdown: "", json: { at: 1796860011 } }) as any;
  assert.equal(drawn.view.parts[0].value.value, 1796860011000, "the client gets milliseconds");
});

test("a widget with an amount whose currency is in the data, or counted in cents, is of format 10", () => {
  const tile = { label: "Payments", view: { type: "text", value: { $from: "p", path: "output.data", first: "amount", as: "amount", currency: "EUR", minor: true } } };
  assert.equal(tenth({ tile }), "tile.view.value.minor");
  assert.equal(widgetFormatOf({ tile }), 10);
  assert.equal(widgetFormatOf({ tile: { label: "x", view: { type: "text", value: { $from: "p", path: "x", as: "amount", currency: "EUR" } } } }), 6);
});

test("on a device without Intl.supportedValuesOf the money module loads and takes a well-formed code (review S11, S12)", () => {
  const code = `delete Intl.supportedValuesOf; const m = await import(${JSON.stringify(path.join(root, "src/widget/money.ts"))}); console.log(m.currencyOf("eur"), m.fromMinor(1099, "EUR"));`;
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8" }).trim();
  assert.equal(out, "EUR 10.99");
});
