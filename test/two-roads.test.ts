import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { accountCall, beforeOf as mcpBeforeOf, entryCall, loadMcpFiles, loadPackage, mapAnswer, mcpArgs, operationVersions, packageFiles, runsIn, sendsOf, versionsOf, type LoadedOperation } from "../src/format/load.ts";
import { NoValue, pick } from "../src/format/pick.ts";
import { registrableDomain } from "../src/format/rules.ts";
import { days, MCP_DAYS_AHEAD } from "../src/format/templates.ts";
import { MCP_MAP_FORMAT, MCP_OWN_APP_FORMAT, mcpFormatOf, sourceFormatOf } from "../src/bundle.ts";

const WEBMAIL = path.resolve(import.meta.dirname, "fixtures/catalogue/webmail");

const VERSIONS = {
  browser: { about: "Your normal sign-in. Does everything." },
  mcp: {
    about: "The site's own server. Much faster reads.", limits: "A few thousand requests a day.", needs: "own-app",
    help: "https://developers.example.test/mcp", url: "https://mcp.example.test/mcp/v1",
    tools: { search_threads: "read", send_message: "write", get_thread: "read", list_labels: "read", label_thread: "write" }, account: { claim: "email" },
  },
};

const INBOX_MCP = {
  tool: "search_threads", args: { query: "in:inbox", pageSize: 50 }, extract: "structured", more: { from: "nextPageToken", arg: "pageToken" }, partial: "omittedContent",
  map: {
    items: {
      path: "threads", default: [],
      each: {
        id: { path: "id" },
        from: [{ path: "messages.-1.addressDisplayNames", find: { emailAddress: "messages.-1.sender" }, get: "displayName" }, { path: "messages.-1.sender" }],
        subject: { path: "messages.-1.subject", default: "" },
        receivedAt: { path: "messages.-1.date", type: "date" },
        unread: { path: "messages.-1.labelIds", has: "UNREAD", default: false },
      },
    },
  },
};

const SEND_MCP = {
  tool: "send_message", extract: "structured",
  args: { to: { $split: "{input.to}" }, cc: { $split: "{input.cc}" }, subject: "{input.subject}", body: "{input.body}" },
  map: { id: { path: "id" }, to: { path: "toRecipients.0" }, subject: { path: "subject" }, sentAt: { path: "date", type: "date" } },
};

function twoRoads(t: TestContext, change: (files: { source: any; inbox: any; send: any; words?: any }) => void = () => {}): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yc-two-roads-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(WEBMAIL, dir, { recursive: true });
  const read = (f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8"));
  const files = { source: read("source.json"), inbox: read("operations/inbox.list.json"), send: read("operations/mail.send.json"), words: undefined as any };
  files.source.site = "https://mail.example.test";
  files.source.versions = structuredClone(VERSIONS);
  files.inbox.mcp = structuredClone(INBOX_MCP);
  files.send.mcp = structuredClone(SEND_MCP);
  change(files);
  writeFileSync(path.join(dir, "source.json"), JSON.stringify(files.source));
  writeFileSync(path.join(dir, "operations/inbox.list.json"), JSON.stringify(files.inbox));
  writeFileSync(path.join(dir, "operations/mail.send.json"), JSON.stringify(files.send));
  if (files.words) writeFileSync(path.join(dir, "words.nl.json"), JSON.stringify(files.words));
  return dir;
}

test("a source of two versions loads, is of source format 19, and says which version runs each operation", (t) => {
  const pkg = loadPackage(twoRoads(t));
  assert.equal(sourceFormatOf(pkg), 19);
  assert.equal(versionsOf(pkg)?.mcp.url, "https://mcp.example.test/mcp/v1");
  const op = (id: string) => pkg.operations.find((o) => o.id === id)!.manifest;
  assert.deepEqual(operationVersions(op("inbox.list")), ["browser", "mcp"]);
  assert.deepEqual(operationVersions(op("sent.list")), ["browser"]);
  assert.equal(runsIn(op("sent.list"), "mcp"), false, "held on an account Via MCP");
  assert.equal(runsIn(op("sent.list"), "browser"), true);
  assert.equal(sourceFormatOf(loadPackage(WEBMAIL)), 10, "a source of one version keeps its format");
});

test("the rules of two versions refuse a package that breaks them, by name", (t) => {
  const refused = (rule: string, change: Parameters<typeof twoRoads>[1]) => assert.throws(() => loadPackage(twoRoads(t, change)), new RegExp(`\\(${rule}\\)`), rule);
  refused("mcp-address", (f) => { f.source.versions.mcp.url = "https://mcp.elsewhere.test/mcp"; });
  refused("mcp-address", (f) => { f.source.versions.mcp.url = "https://mcp.example.test:8443/mcp"; });
  refused("mcp-version", (f) => { f.inbox.mcp.tool = "list_everything"; });
  refused("mcp-version", (f) => { f.send.mcp.args.meta = { $found: "subject" }; });
  refused("mcp-version", (f) => { f.inbox.mcp.tool = "send_message"; });
  refused("mcp-version", (f) => { f.send.mcp.tool = "get_thread"; });
  refused("mcp-version", (f) => { f.inbox.mcp.args.query = "{input.query}"; });
  refused("mcp-version", (f) => { f.inbox.mcp.args.query = "in:{input.folder}"; });
  refused("mcp-version", (f) => { delete f.inbox.mcp.map.items.each.unread; });
  refused("mcp-version", (f) => { f.inbox.mcp.map.items.each.colour = { path: "colour" }; });
  refused("picture-in-a-read", (f) => { f.send.mcp.map.id = { path: "x", type: "picture", default: null }; });
  refused("mcp-version", (f) => { f.send.mcp.more = { from: "next", arg: "page" }; });
  refused("mcp-version", (f) => { f.inbox.mcp.more.arg = "query"; });
  refused("mcp-version", (f) => { f.source.versions.mcp.account = { tool: "send_message", extract: "answer", path: "json.email" }; });
  refused("schema", (f) => { f.source.versions.mcp.authorize = { client_id: "x" }; });
  refused("mcp-version", (f) => { delete f.source.versions; });
  assert.doesNotThrow(() => loadPackage(twoRoads(t, (f) => { delete f.send.mcp.args.cc; })), "a field Via MCP does not use is not sent, and the approval shows what is");
  refused("versions-both", (f) => { delete f.inbox.mcp; delete f.send.mcp; });
  refused("versions-both", (f) => { f.source.id = "imported.webmail"; });
  refused("words-match-english", (f) => { f.words = { versions: { browser: { limits: "Langzaam." } } }; });
  refused("schema", (f) => { f.source.versions.mcp.about = "x".repeat(121); });
  refused("schema", (f) => { f.inbox.mcp.map.items.each.unread = { path: "messages.-1.labelIds", has: "UNREAD", type: "text" }; });
  assert.doesNotThrow(() => loadPackage(twoRoads(t, (f) => { f.words = { versions: { browser: { about: "Je gewone aanmelding." }, mcp: { about: "Snel.", limits: "Een paar duizend per dag." } } }; })));
});

test("a server is on the site's registrable domain, or an origin the source lists", (t) => {
  assert.equal(registrableDomain("mail.google.com"), "google.com");
  assert.equal(registrableDomain("a.b.example.co.uk"), "example.co.uk");
  assert.doesNotThrow(() => loadPackage(twoRoads(t, (f) => {
    f.source.site = "https://mail.google.com";
    f.source.versions.mcp.url = "https://mcp.mailapis.test/v1";
    f.source.origins = [...f.source.origins, "https://mcp.mailapis.test"];
  })));
});

test("the arguments Via MCP: fixed values, the input's with its type, a list split at commas, an absent field left out", () => {
  assert.deepEqual(mcpArgs(SEND_MCP.args, { input: { to: " ann@mail.test, ,bob@mail.test ", subject: "", body: "Hi" } }),
    { to: ["ann@mail.test", "bob@mail.test"], subject: "", body: "Hi" });
  assert.deepEqual(mcpArgs({ pageSize: "{input.limit}", query: "in:inbox {input.q}", all: false, nested: { list: ["{input.limit}", "{input.none}"], gone: "{input.none}" } }, { input: { limit: 20, q: "from:ann" } }),
    { pageSize: 20, query: "in:inbox from:ann", all: false, nested: { list: [20] } });
  assert.deepEqual(mcpArgs({ query: "in:inbox {input.q}" }, { input: {} }), {}, "a text whose field has no value is left out");
  assert.deepEqual(mcpArgs(undefined, { input: { limit: 20 } }), {});
});

test("an answer Via MCP is read by map into the operation's output, with end from the next page and a cut list", (t) => {
  const pkg = loadPackage(twoRoads(t));
  const inbox = pkg.operations.find((o) => o.id === "inbox.list") as LoadedOperation;
  const thread = (id: string, labels: string[], named = true) => ({
    id, messageCount: 2, messages: [{ sender: "old@mail.test" }, {
      sender: "ann@mail.test", subject: "Lunch", snippet: "Tomorrow?", date: "2026-12-10T14:16:13Z", labelIds: labels,
      addressDisplayNames: [{ displayName: "Bob", emailAddress: "bob@mail.test" }, ...(named ? [{ displayName: "Ann", emailAddress: "ann@mail.test" }] : [])],
    }],
  });
  const answer = (threads: unknown[], next?: string) => ({ content: [], structuredContent: { threads, ...(next ? { nextPageToken: next } : {}) } });
  const got = mapAnswer(inbox.validateOutput, INBOX_MCP as any, answer([thread("1a2b3c", ["UNREAD", "INBOX"]), thread("4d5e6f", ["INBOX"], false)]), { base: VERSIONS.mcp.url, limit: 50 });
  assert.deepEqual(got, {
    ok: true, end: true, partial: false, output: {
      items: [
        { id: "1a2b3c", from: "Ann", subject: "Lunch", receivedAt: "2026-12-10T14:16:13.000Z", unread: true },
        { id: "4d5e6f", from: "ann@mail.test", subject: "Lunch", receivedAt: "2026-12-10T14:16:13.000Z", unread: false },
      ],
    },
  });
  assert.equal((mapAnswer(inbox.validateOutput, INBOX_MCP as any, answer([thread("1a2b3c", [])], "next"), { base: VERSIONS.mcp.url, limit: 50 }) as { end: boolean }).end, false, "a next page");
  const cut = mapAnswer(inbox.validateOutput, INBOX_MCP as any, answer([thread("1a2b3c", []), thread("4d5e6f", [])]), { base: VERSIONS.mcp.url, limit: 1 });
  assert.deepEqual(cut.ok && [(cut.output.items as unknown[]).length, cut.end], [1, false], "a list cut to the limit");
  assert.deepEqual(mapAnswer(inbox.validateOutput, INBOX_MCP as any, { content: [], structuredContent: {} }, { base: VERSIONS.mcp.url, limit: 50 }), { ok: true, end: true, partial: false, output: { items: [] } },
    "an empty list left out of the answer");
  const broken = mapAnswer(inbox.validateOutput, INBOX_MCP as any, answer([{ id: "1a2b3c", messages: [{}] }]), { base: VERSIONS.mcp.url, limit: 50 });
  assert.equal(broken.ok, false);
  assert.match((broken as { why: string }).why, /items\[0\]\.from/);
  const error = mapAnswer(inbox.validateOutput, INBOX_MCP as any, { isError: true, content: [{ type: "text", text: "quota" }] }, { base: VERSIONS.mcp.url, limit: 50 });
  assert.deepEqual(error, { ok: false, error: true, why: "quota" });
});

test("has gives no value without a list, so a default answers for a list left out; a list position may count from the end", () => {
  assert.deepEqual(pick({ a: { path: "l", has: "X" } }, { l: ["X"] }, "https://x.test", 10), { a: true });
  assert.deepEqual(pick({ a: { path: "l", has: "X", default: false } }, {}, "https://x.test", 10), { a: false });
  assert.throws(() => pick({ a: { path: "l", has: "X" } }, { l: "X" }, "https://x.test", 10), /a has no value/);
  assert.deepEqual(pick({ a: { path: "l.-1" }, b: { path: "l.0" } }, { l: [1, 2, 3] }, "https://x.test", 10), { a: 3, b: 1 });
});

test("a before call finds what the call needs, by an input field too; its fields are what {before.x} names", (t) => {
  const label = {
    tool: "label_thread", extract: "structured",
    args: { threadId: "{input.to}", labelIds: ["{before.label}"], note: "{input.subject}", all: "{input.body}", cc: "{input.cc}" },
    before: { tool: "list_labels", extract: "structured", map: { label: { path: "labels", find: { name: "{input.subject}" }, get: "id" } } },
    map: { id: { default: "" }, to: { default: "" }, subject: { default: "" }, sentAt: { default: "2026-12-10T00:00:00Z" } },
  };
  assert.doesNotThrow(() => loadPackage(twoRoads(t, (f) => { f.send.mcp = label; })));
  const refused = (rule: string, change: (m: any) => void) => assert.throws(() => loadPackage(twoRoads(t, (f) => { f.send.mcp = structuredClone(label); change(f.send.mcp); })), new RegExp(`\\(${rule}\\)`), rule);
  refused("mcp-version", (m) => { m.args.labelIds = ["{before.colour}"]; });
  refused("mcp-version", (m) => { m.before.tool = "label_thread"; });
  refused("mcp-version", (m) => { m.before.args = { x: "{before.label}" }; });
  refused("mcp-version", (m) => { m.args.labelIds = ["{before.label.id}"]; });
  refused("mcp-version", (m) => { m.before = [{ ...m.before, args: { x: "{before.later}" } }, { tool: "list_labels", extract: "answer", map: { later: { path: "x" } } }]; });
  assert.doesNotThrow(() => loadPackage(twoRoads(t, (f) => {
    f.send.mcp = structuredClone(label);
    f.send.mcp.before = [label.before, { tool: "get_thread", extract: "structured", args: { threadId: "{input.to}", label: "{before.label}" }, map: { latest: { path: "messages.-1.id" } } }];
    f.send.mcp.args.threadId = "{before.latest}";
  })), "a later lookup names what an earlier one found");
  assert.deepEqual(mcpArgs({ add: { $if: "{input.on}", then: ["{before.label}"] }, remove: { $if: "{input.on}", then: [], else: ["{before.label}"] } }, { input: { on: false }, before: { label: "L1" } }),
    { remove: ["L1"] }, "$if picks by the field; a missing else leaves the key out");
  assert.deepEqual(mcpArgs({ add: { $if: "{input.on}", then: ["{before.label}"] } }, { input: { on: true }, before: { label: "L1" } }), { add: ["L1"] });
  const found = mcpBeforeOf(label.before as any, { structuredContent: { labels: [{ id: "Label_1", name: "Work" }, { id: "Label_2", name: "Home" }] } }, { base: VERSIONS.mcp.url, input: { subject: "Home" } });
  assert.deepEqual(found, { ok: true, values: { label: "Label_2" } });
  assert.equal(mcpBeforeOf(label.before as any, { structuredContent: { labels: [] } }, { base: VERSIONS.mcp.url, input: { subject: "Home" } }).ok, false, "nothing found fails the run");
  assert.deepEqual(mcpArgs(label.args, { input: { to: "1a2b", subject: "Home", body: "x" }, before: { label: "Label_2" } }), { threadId: "1a2b", labelIds: ["Label_2"], note: "Home", all: "x" });
  assert.throws(() => mcpArgs({ labelIds: ["INBOX", "{before.none}"] }, { input: {} }), NoValue, "a missing lookup entry is never left out of a list");
});

test("the one mapper reads any answer: text, several blocks, resources, nothing at all; an error fails with its words", async () => {
  const { answerEnvelope, mapAnswer } = await import("../src/format/load.ts");
  const { compileSchema } = await import("../src/format/schema.ts");
  const answer = { content: [
    { type: "text", text: "{\"total\": 3}" }, { type: "text", text: "second" }, { type: "image", data: "AAAA", mimeType: "image/png" },
    { type: "resource", resource: { uri: "file:///a.txt", mimeType: "text/plain", text: "hello" } }, { type: "resource_link", uri: "https://x.test/b", name: "b" },
  ] };
  const env = answerEnvelope(answer);
  assert.deepEqual([env.json, env.text, (env.content as unknown[]).length, env.resources], [{ total: 3 }, "{\"total\": 3}\nsecond", 5,
    [{ uri: "file:///a.txt", mimeType: "text/plain", text: "hello" }, { uri: "https://x.test/b", name: "b" }]]);
  const validate = compileSchema({ type: "object", properties: { total: { type: "number" }, note: { type: ["string", "null"] }, first: { type: "string" } }, required: ["total", "note", "first"], additionalProperties: false });
  const call = { extract: "answer" as const, map: { total: { path: "json.total", default: 0 }, note: { path: "resources.0.text", default: null }, first: { path: "content.1.text", default: "" } } };
  assert.deepEqual(mapAnswer(validate, call, answer, { base: "https://x.test/", limit: 50 }), { ok: true, end: true, partial: false, output: { total: 3, note: "hello", first: "second" } });
  assert.deepEqual(mapAnswer(validate, call, {}, { base: "https://x.test/", limit: 50 }), { ok: true, end: true, partial: false, output: { total: 0, note: null, first: "" } }, "a write that answers nothing");
  assert.deepEqual(mapAnswer(validate, call, { isError: true, content: [{ type: "text", text: "No such thread." }] }, { base: "https://x.test/", limit: 50 }), { ok: false, error: true, why: "No such thread." });
});

test("an MCP entry's typed operation reads its answer with the same mapper when it has a map", async () => {
  const { outputOf } = await import("../src/format/load.ts");
  const { compileSchema } = await import("../src/format/schema.ts");
  const manifest = { extract: "answer", map: { count: { path: "json.items", has: "x", default: false } }, more: { from: "json.next", arg: "page" } } as any;
  const op = { manifest, validateOutput: compileSchema({ type: "object", properties: { count: { type: "boolean" } }, required: ["count"], additionalProperties: false }) };
  assert.deepEqual(outputOf(op as any, { content: [{ type: "text", text: "{\"items\": [\"x\"], \"next\": \"2\"}" }] }), { ok: true, end: false, partial: false, output: { count: true } });
});

test("pages join their lists up to the limit; a partial answer says so; a form an approval answers by itself", async () => {
  const { joinPages, mapPage, elicitationFill, accountCall } = await import("../src/format/mcp-call.ts");
  const map = { items: { path: "rows", default: [], each: { id: { path: "id" } } }, total: { path: "total", default: 0 } } as any;
  const page = (rows: number[], next?: string, left?: unknown) => mapPage({ extract: "structured", map, more: { from: "next", arg: "page" }, partial: "left" },
    { structuredContent: { rows: rows.map((id) => ({ id })), total: 9, ...(next ? { next } : {}), ...(left !== undefined ? { left } : {}) } }, { base: "about:blank", limit: 3 });
  const one = page([1, 2], "p2", { counts: [] }) as any;
  const two = page([3, 4]) as any;
  assert.deepEqual([one.next, one.partial, two.next, two.partial], ["p2", true, undefined, false]);
  assert.deepEqual(joinPages(map, [one.output, two.output], 3), { items: [{ id: 1 }, { id: 2 }, { id: 3 }], total: 9 });
  assert.equal((page([1], undefined, {}) as any).partial, false, "an empty object left out nothing");
  assert.deepEqual(elicitationFill({ properties: { confirm: { type: "boolean" } } }), { confirm: true });
  assert.equal(elicitationFill({ properties: { confirm: { type: "boolean" }, also: { type: "boolean" } } }), undefined, "several fields go to the person");
  assert.equal(elicitationFill({ properties: { mode: { type: "string", enum: ["send"] } } }), undefined, "a non-boolean field goes to the person");
  assert.deepEqual(elicitationFill({}), {});
  assert.deepEqual(accountCall({ ...VERSIONS, mcp: { ...VERSIONS.mcp, account: { tool: "get_me", extract: "answer", path: "json.login" } } } as any),
    { tool: "get_me", args: {}, extract: "answer", map: { name: { path: "json.login", type: "text" } } });
});

test("a call may choose one of two tools by a field of the input; both are judged", async (t) => {
  const { toolOf } = await import("../src/format/mcp-call.ts");
  const choice = { $if: "{input.subject}", then: "send_message", else: "label_thread" };
  assert.equal(toolOf({ tool: choice }, { subject: "x" }), "send_message");
  assert.equal(toolOf({ tool: choice }, {}), "label_thread");
  assert.doesNotThrow(() => loadPackage(twoRoads(t, (f) => { f.send.mcp.tool = choice; })));
  assert.throws(() => loadPackage(twoRoads(t, (f) => { f.send.mcp.tool = { ...choice, else: "get_thread" }; })), /\(mcp-version\)/);
  assert.throws(() => loadPackage(twoRoads(t, (f) => { f.send.mcp.tool = { ...choice, $if: "{input.colour}" }; })), /\(mcp-version\)/);
});

test("find takes the first entry whose list holds a value, and get reaches into it", () => {
  const row = { messages: [{ labelIds: ["INBOX"], to: ["me@x.test"] }, { labelIds: ["SENT"], to: ["ann@x.test"] }, { labelIds: ["SENT"], to: ["bob@x.test"] }] };
  assert.deepEqual(pick({ to: { path: "messages", find: { labelIds: { has: "SENT" } }, get: "to.0" } }, row, "about:blank", 10), { to: "ann@x.test" });
  assert.throws(() => pick({ to: { path: "messages", find: { labelIds: { has: "DRAFT" } }, get: "to.0" } }, row, "about:blank", 10), /to has no value/);
});

test("what an approval Via MCP shows a lookup's value as is structural: a person's own text that looks like one stays text", () => {
  const call = { args: { to: "{before.address}", subject: "Re: {before.subject}!", body: "{input.body}", ids: ["{before.address}"] }, before: [{ tool: "find", extract: "structured" as const, map: { address: { path: "a" }, subject: { path: "s" } } }] };
  assert.deepEqual(sendsOf(call, { body: "Write {before.subject} here" }), {
    to: { $found: "address" }, subject: { $join: ["Re: ", { $found: "subject" }, "!"] }, body: "Write {before.subject} here", ids: [{ $found: "address" }],
  });
  const literal = sendsOf({ args: { meta: "{input.meta}" } }, { meta: { $found: "address" } });
  assert.deepEqual(literal, { meta: { $literal: { $found: "address" } } }, "an input that looks like a mark is shown as a literal");
});

test("a $split stands alone and a $if has only then and else beside it", (t) => {
  const refused = (args: unknown) => assert.throws(() => loadPackage(twoRoads(t, (f) => { f.send.mcp.args = { ...f.send.mcp.args, x: args }; })), /\(mcp-version\)/);
  refused({ $split: "{input.to}", extra: "{input.subject}" });
  refused({ $if: "{input.subject}", then: 1, other: 2 });
  assert.throws(() => loadPackage(twoRoads(t, (f) => {
    f.send.mcp.before = { tool: "get_thread", extract: "structured", map: { flag: { path: "x" } } };
    f.send.mcp.args = { ...f.send.mcp.args, x: { $if: "{before.flag}", then: 1, else: 2 } };
  })), /\(mcp-version\)/, "a $if never chooses by a lookup's value");
  assert.throws(() => loadPackage(twoRoads(t, (f) => {
    f.send.mcp.before = { tool: "get_thread", extract: "structured", map: { flag: { path: "x" } } };
    f.send.mcp.args = { ...f.send.mcp.args, x: { $split: "{before.flag}" } };
  })), /\(mcp-version\)/, "a $split never splits a lookup's value");
});

test("a lookup substitution never drops or reshapes an argument or list entry the approval showed", () => {
  const call = {
    args: {
      inReplyTo: "{before.messageId}",
      subject: "Re: {before.subject}",
      labelIds: ["INBOX", "{before.label}"],
      optional: { $if: "{input.flag}", then: "{before.messageId}" },
      tagged: "Re: {before.subject} ({input.tag})",
    },
    before: [{ tool: "get_thread", extract: "structured" as const, map: { messageId: { path: "id", default: null }, subject: { path: "s" }, label: { path: "l" } } }],
  };
  assert.deepEqual(sendsOf(call, { flag: true, tag: "work" }), {
    inReplyTo: { $found: "messageId" },
    subject: { $join: ["Re: ", { $found: "subject" }] },
    labelIds: ["INBOX", { $found: "label" }],
    optional: { $found: "messageId" },
    tagged: { $join: ["Re: ", { $found: "subject" }, " (work)"] },
  });
  assert.deepEqual(mcpArgs(call.args, { input: { flag: true, tag: "work" }, before: { messageId: "m-1", subject: "Planning", label: "L1" } }),
    { inReplyTo: "m-1", subject: "Re: Planning", labelIds: ["INBOX", "L1"], optional: "m-1", tagged: "Re: Planning (work)" });
  assert.deepEqual(mcpArgs({ count: "{before.n}", flag: "{before.b}", empty: "{before.e}", note: "n={before.n} b={before.b}" },
    { input: {}, before: { n: 0, b: false, e: "" } }),
  { count: 0, flag: false, empty: "", note: "n=0 b=false" });
  assert.throws(() => mcpArgs({ inReplyTo: "{before.messageId}" }, { input: {}, before: { messageId: null } }), NoValue);
  assert.throws(() => mcpArgs({ labelIds: ["INBOX", "{before.label}"] }, { input: {}, before: { label: null } }), NoValue);
  assert.throws(() => mcpArgs({ optional: { $if: "{input.flag}", then: "{before.messageId}" } }, { input: { flag: true }, before: { messageId: null } }), NoValue);
  assert.deepEqual(mcpArgs({ optional: { $if: "{input.flag}", then: "{before.messageId}" }, tagged: "Re: {before.subject} ({input.tag})" },
    { input: { flag: false }, before: { messageId: null, subject: [{ text: "x" }] } }), {});
  assert.throws(() => mcpArgs({ subject: "Re: {before.subject}" }, { input: {}, before: { subject: [{ text: "Planning" }] } }), NoValue);
  assert.throws(() => mcpArgs({ subject: "Re: {before.subject}" }, { input: {}, before: { subject: { text: "Planning" } } }), NoValue);
  assert.throws(() => mcpArgs({ subject: "Re: {before.subject}" }, { input: {}, before: { subject: null } }), NoValue);
  assert.throws(() => mcpArgs({ notes: ["Re: {before.subject}"] }, { input: {}, before: { subject: [] } }), NoValue);
  assert.throws(() => mcpArgs({ x: { $if: "{before.flag}", then: 1, else: 2 } }, { input: {}, before: { flag: false } }), NoValue);
  assert.throws(() => mcpArgs({ x: { $split: "{before.to}" } }, { input: {}, before: { to: "a,b" } }), NoValue);
});

test("source format 20: an operation in a versioned source may run Only Via MCP (no steps, no returns, no readBack)", (t) => {
  const dir = twoRoads(t, (f) => {
    const labels = {
      id: "labels.list", title: "List labels", description: "Lists the account's labels.", effect: "read",
      input: { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 500, default: 50 } }, additionalProperties: false },
      output: { type: "object", properties: { items: { type: "array", items: { type: "object", properties: { id: { type: "string" } }, required: ["id"], additionalProperties: false } } }, required: ["items"], additionalProperties: false },
      limit: "{input.limit}",
      mcp: { tool: "list_labels", extract: "structured", map: { items: { path: "labels", default: [], each: { id: { path: "id" } } } } },
    };
    const tag = {
      id: "mail.tag", title: "Tag mail", description: "Adds a label to a conversation.", effect: "action",
      input: { type: "object", properties: { id: { type: "string", minLength: 1 } }, required: ["id"], additionalProperties: false },
      output: { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"], additionalProperties: false },
      mcp: { tool: "label_thread", args: { threadId: "{input.id}" }, extract: "answer", map: { ok: { default: true } } },
    };
    f.words = { labels, tag };
  });
  const extras = JSON.parse(readFileSync(path.join(dir, "words.nl.json"), "utf8"));
  rmSync(path.join(dir, "words.nl.json"));
  writeFileSync(path.join(dir, "operations/labels.list.json"), JSON.stringify(extras.labels));
  writeFileSync(path.join(dir, "operations/mail.tag.json"), JSON.stringify(extras.tag));
  const pkg = loadPackage(dir);
  assert.equal(sourceFormatOf(pkg), 20);
  const labels = pkg.operations.find((o) => o.id === "labels.list")! as LoadedOperation;
  const tag = pkg.operations.find((o) => o.id === "mail.tag")! as LoadedOperation;
  assert.deepEqual(operationVersions(labels.manifest), ["mcp"]);
  assert.deepEqual(operationVersions(tag.manifest), ["mcp"]);
  assert.equal(runsIn(labels.manifest, "browser"), false);
  assert.equal(runsIn(labels.manifest, "mcp"), true);
  assert.equal(runsIn(tag.manifest, "browser"), false);
  assert.equal(runsIn(tag.manifest, "mcp"), true);

  const noVersions = mkdtempSync(path.join(os.tmpdir(), "yc-no-ver-"));
  t.after(() => rmSync(noVersions, { recursive: true, force: true }));
  cpSync(dir, noVersions, { recursive: true });
  const src = JSON.parse(readFileSync(path.join(noVersions, "source.json"), "utf8"));
  delete src.versions;
  writeFileSync(path.join(noVersions, "source.json"), JSON.stringify(src));
  assert.throws(() => loadPackage(noVersions), /\(mcp-version\)/);

  const onlyMcp = mkdtempSync(path.join(os.tmpdir(), "yc-only-mcp-"));
  t.after(() => rmSync(onlyMcp, { recursive: true, force: true }));
  cpSync(dir, onlyMcp, { recursive: true });
  for (const name of readdirSync(path.join(onlyMcp, "operations"))) {
    if (!["labels.list.json", "mail.tag.json"].includes(name)) rmSync(path.join(onlyMcp, "operations", name));
  }
  assert.throws(() => loadPackage(onlyMcp), /\(versions-both\)/);
});

test("source format 20: {days.<n>.<form>} in MCP read arguments (0 to 30 days ahead), refused in actions and $if/$split", (t) => {
  const d = days(Date.parse("2026-12-10T12:00:00Z"), "UTC", MCP_DAYS_AHEAD);
  assert.equal(d["0"]!.date, "2026-12-10");
  assert.equal(d["30"]!.date, "2027-01-09");
  const tpl = {
    startTime: { $if: "{input.start}", then: "{input.start}", else: "{days.0.date}T00:00:00" },
    endTime: "{days.30.date}T23:59:59",
  };
  assert.deepEqual(mcpArgs(tpl, { input: {}, days: d }), { startTime: "2026-12-10T00:00:00", endTime: "2027-01-09T23:59:59" });
  assert.deepEqual(mcpArgs(tpl, { input: { start: "2026-12-15T09:00:00" }, days: d }), { startTime: "2026-12-15T09:00:00", endTime: "2027-01-09T23:59:59" });
  assert.throws(() => mcpArgs({ endTime: "{days.30.date}" }, { input: {} }), NoValue);

  const pkg = loadPackage(twoRoads(t, (f) => { f.inbox.mcp.args = { query: "after:{days.0.date} before:{days.30.date}", pageSize: 50 }; }));
  assert.equal(sourceFormatOf(pkg), 20);
  assert.throws(() => loadPackage(twoRoads(t, (f) => { f.inbox.mcp.args = { query: "{days.31.date}" }; })), /\(mcp-version\)/);
  assert.throws(() => loadPackage(twoRoads(t, (f) => { f.send.mcp.args = { ...f.send.mcp.args, subject: "{days.0.date}" }; })), /\(mcp-version\)/);
  assert.throws(() => loadPackage(twoRoads(t, (f) => { f.inbox.mcp.args = { x: { $if: "{days.0.date}", then: 1, else: 2 } }; })), /\(mcp-version\)/);
});

test("source format 20: official kind mcp own-app metadata (needs, help, scopes, account) and read args templates", (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yc-mcp-own-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(path.join(dir, "LICENSE"), "MIT\n");
  const source = {
    id: "gcal-test", name: "Google Calendar", kind: "mcp", category: "work", site: "https://calendarmcp.googleapis.com",
    about: "Read and manage your Google Calendar events.",
    mcp: {
      url: "https://calendarmcp.googleapis.com/mcp/v1",
      tools: { list_events: "read", create_event: "write", who_am_i: "read" },
      needs: "own-app", help: "https://developers.google.com/workspace/guides/configure-mcp-servers",
      scopes: ["https://www.googleapis.com/auth/calendar"],
      authorize: { access_type: "offline", prompt: "consent" },
      account: { claim: "email" },
    },
  };
  writeFileSync(path.join(dir, "source.json"), JSON.stringify(source));
  const opDir = path.join(dir, "operations");
  mkdirSync(opDir);
  writeFileSync(path.join(opDir, "events.list.json"), JSON.stringify({
    id: "events.list", title: "List events", description: "Lists events.", effect: "read", tool: "list_events",
    args: { startTime: { $if: "{input.startTime}", then: "{input.startTime}", else: "{days.0.date}T00:00:00" }, endTime: "{days.30.date}T23:59:59" },
    input: { type: "object", properties: { startTime: { type: "string" } }, additionalProperties: false },
    output: { type: "object", properties: { items: { type: "array", items: { type: "object", properties: { id: { type: "string" } }, required: ["id"], additionalProperties: false } } }, required: ["items"], additionalProperties: false },
    extract: "structured",
    map: { items: { path: "events", default: [], each: { id: { path: "id" } } } },
  }));
  const loaded = loadMcpFiles(packageFiles(dir));
  assert.equal(mcpFormatOf(loaded), MCP_OWN_APP_FORMAT);
  assert.equal(accountCall(loaded.source), undefined);
  const call = entryCall(loaded.operations[0]!.manifest);
  assert.deepEqual(mcpArgs(call.args, { input: {}, days: days(Date.parse("2026-12-10T12:00:00Z"), "UTC", MCP_DAYS_AHEAD) }),
    { startTime: "2026-12-10T00:00:00", endTime: "2027-01-09T23:59:59" });

  const authOnly = { ...source, mcp: { url: source.mcp.url, authorize: { access_type: "offline" } } };
  const dir19 = mkdtempSync(path.join(os.tmpdir(), "yc-mcp-19-"));
  t.after(() => rmSync(dir19, { recursive: true, force: true }));
  writeFileSync(path.join(dir19, "LICENSE"), "MIT\n");
  writeFileSync(path.join(dir19, "source.json"), JSON.stringify(authOnly));
  assert.equal(mcpFormatOf(loadMcpFiles(packageFiles(dir19))), MCP_MAP_FORMAT);

  const noAccountWithScopes = { ...source, mcp: { ...source.mcp, account: undefined } };
  writeFileSync(path.join(dir, "source.json"), JSON.stringify(noAccountWithScopes));
  assert.throws(() => loadMcpFiles(packageFiles(dir)), /mcp\.scopes needs an email claim/);
  const toolWithScopes = { ...source, mcp: { ...source.mcp, account: { tool: "who_am_i", extract: "structured", path: "login" } } };
  writeFileSync(path.join(dir, "source.json"), JSON.stringify(toolWithScopes));
  assert.throws(() => loadMcpFiles(packageFiles(dir)), /mcp\.scopes needs an email claim/);

  const { scopes: _s, ...mcpNoScopes } = source.mcp;
  const byTool = { ...source, mcp: { ...mcpNoScopes, account: { tool: "who_am_i", extract: "structured", path: "login" } } };
  writeFileSync(path.join(dir, "source.json"), JSON.stringify(byTool));
  assert.equal(accountCall(loadMcpFiles(packageFiles(dir)).source)?.tool, "who_am_i");

  const badTool = { ...source, mcp: { ...mcpNoScopes, account: { tool: "create_event", extract: "structured", path: "id" } } };
  writeFileSync(path.join(dir, "source.json"), JSON.stringify(badTool));
  assert.throws(() => loadMcpFiles(packageFiles(dir)), /\(mcp-operation\)/);
});
