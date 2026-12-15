import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { glob } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { FormatError, isMcpFiles, loadMcpFiles, loadPackage, packageFiles } from "../src/format/load.ts";
import { shape } from "../src/format/conversions.ts";
import { compileSchema } from "../src/format/rules.ts";
import type { Operation, Source } from "../src/format/types.ts";

const webmail = path.resolve(import.meta.dirname, "fixtures/catalogue/webmail");

type Json = any;
function edited(t: TestContext, edits: Record<string, (file: Json) => void>): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yce-format-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(webmail, dir, { recursive: true });
  for (const [name, edit] of Object.entries(edits)) {
    const file = path.join(dir, name);
    const value = JSON.parse(readFileSync(file, "utf8"));
    edit(value);
    writeFileSync(file, JSON.stringify(value, null, 2));
  }
  return dir;
}

function refused(t: TestContext, edits: Record<string, (file: Json) => void>): FormatError {
  try {
    loadPackage(edited(t, edits));
  } catch (error) {
    if (error instanceof FormatError) return error;
    throw error;
  }
  assert.fail("the package was accepted");
}

const inbox = "operations/inbox.list.json";
const send = "operations/mail.send.json";

test("the test webmail's package is accepted", () => {
  const pkg = loadPackage(webmail);
  assert.equal(pkg.source.id, "webmail");
  for (const id of ["inbox.list", "sent.list", "mail.send"]) assert.ok(pkg.operations.some((o) => o.id === id), id);
});

test("every package folder in this repo loads, and every MCP server's", async () => {
  const root = path.resolve(import.meta.dirname, "..");
  let count = 0;
  for await (const source of glob("**/source.json", { cwd: root, exclude: (p) => p === "node_modules" })) {
    const files = packageFiles(path.join(root, path.dirname(source)));
    if (isMcpFiles(files)) loadMcpFiles(files);
    else loadPackage(path.join(root, path.dirname(source)));
    count++;
  }
  assert.ok(count >= 1);
});

test("a package's schema is checked against the meta-schema, by one shared Ajv, and compiled by a fresh one, so $ids may repeat", () => {
  assert.throws(() => compileSchema({ type: "nope" }), /^Error: schema is invalid: data\/type must be equal to one of the allowed values/);
  assert.throws(() => compileSchema({ type: "object", properties: { n: { minimum: "one" } } }), /^Error: schema is invalid: /);
  const one = { $id: "https://example.test/same", type: "object", properties: { n: { type: "number" } }, required: ["n"] };
  const a = compileSchema(one);
  const b = compileSchema({ ...one, properties: { n: { type: "string" } } });
  assert.equal(a({ n: 1 }), true);
  assert.equal(a({ n: "1" }), false);
  assert.equal(b({ n: "1" }), true);
  assert.equal(compileSchema({ type: "string", format: "email" })("not an address"), true);
});

test("an open source without a category is refused too", (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yce-format-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(path.resolve(import.meta.dirname, "fixtures/sources/weather"), dir, { recursive: true });
  const file = path.join(dir, "source.json");
  const { category: _, ...source } = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, JSON.stringify(source));
  assert.throws(() => loadPackage(dir), (error: FormatError) => error.rule === "schema" && error.message.includes("category"));
});

const broken: Array<[rule: string, what: string, edits: Record<string, (file: Json) => void>]> = [
  ["first-step-goto", "a read that starts with a wait", { [inbox]: (o) => o.steps.unshift({ wait: "#messages" }) }],
  ["one-acting-click", "an action with two acting clicks", { [send]: (o) => o.steps.splice(5, 0, { click: "#save", acts: true }) }],
  ["one-acting-click", "a read with an acting click", { [inbox]: (o) => o.steps.push({ click: "#x", acts: true }) }],
  ["after-click-only-wait-extract", "a click after the acting click", { [send]: (o) => o.steps.push({ click: "#again" }) }],
  ["after-click-only-wait-extract", "a reveal after the acting click", { [send]: (o) => o.steps.push({ reveal: "#sent-id", by: "right-click" }) }],
  ["every-template-resolves", "a reveal whose selector names an input field that is not there", { [send]: (o) => o.steps.splice(1, 0, { reveal: "#row-{input.nothing}", by: "hover" }) }],
  ["one-acting-click", "an action with an acting press beside its acting click", { [send]: (o) => o.steps.splice(5, 0, { fill: "#body", value: "{input.body}", press: "Enter", acts: true }) }],
  ["one-acting-click", "a read with an acting press", { [inbox]: (o) => o.steps.push({ fill: "#search", value: "x", press: "Enter", acts: true }) }],
  ["read-fill-plain", "a read that presses a key after it fills", { [inbox]: (o) => o.steps.push({ fill: "#search", value: "x", press: "Enter" }) }],
  ["account-open-needs-signed-in", "accountOpen without signedIn", { "source.json": (s) => (s.accountOpen = ["#profile"]) }],
  ["account-open-needs-signed-in", "accountOpen without account", { "source.json": (s) => ((s.signedIn = "#inbox"), (s.accountOpen = [["#profile"]]), delete s.account) }],
  ["signed-in-signal", "a source with neither signedIn nor account", { "source.json": (s) => delete s.account }],
  ["account-check-on-origins", "an accountResponse off origins", {
    "source.json": (s) => (s.accountResponse = [{ origin: "https://api.example.test", path: "/me", name: { path: "name" } }]),
  }],
  ["account-check-on-origins", "an accountStatus off origins", { "source.json": (s) => (s.accountStatus = { url: "https://api.example.test/me" }) }],
  ["storage-needs-signed-in", "a storage value without signedIn", { "source.json": (s) => (s.account = { storage: "last-user" }) }],
  ["account-name-not-secret", "a storage key that looks like a secret", { "source.json": (s) => ((s.signedIn = "#inbox"), (s.account = { storage: "auth_token" })) }],
  ["account-name-not-secret", "a name path through a secret", {
    "source.json": (s) => (s.accountResponse = [{ origin: "{settings.server}", path: "/me", name: { path: "session.user" } }]),
  }],
  ["every-template-resolves", "an accountStatus with an input", { "source.json": (s) => (s.accountStatus = { url: "{settings.server}/me/{input.x}" }) }],
  ["receipt-after-click", "an action whose receipt is read before its acting click", {
    [send]: (o) => (o.steps.splice(1, 0, { extract: { draft: { page: "#body" } }, as: "draft" }), (o.returns = "draft")),
  }],
  ["confirm-names-list-read", "a pair naming no field of the input", { [send]: (o) => (o.confirm.pairs[0] = { row: o.confirm.pairs[0].row, input: "bcc2" }) }],
  ["every-template-resolves", "a selector with a result read later", { [send]: (o) => (o.steps[1].fill = "#{receipt.id}") }],
  ["confirm-names-list-read", "confirm naming an action", { [send]: (o) => (o.confirm.operation = "mail.send") }],
  ["confirm-names-list-read", "confirm naming no operation", { [send]: (o) => (o.confirm.operation = "outbox.list") }],
  ["confirm-names-list-read", "a pair naming no field of the rows", { [send]: (o) => (o.confirm.pairs[0].row = "recipient") }],
  ["confirm-names-list-read", "a pair naming no field of the receipt", { [send]: (o) => (o.confirm.pairs[0].receipt = "recipient") }],
  ["confirm-names-list-read", "a confirm by absence pairing the receipt", { [send]: (o) => (o.confirm.absent = "last") }],
  ["every-template-resolves", "a confirm by absence whose input names a result", {
    [send]: (o) => Object.assign(o.confirm, { absent: "last", input: { q: "{receipt.subject}" }, pairs: [{ row: "subject", input: "subject" }] }),
  }],
  ["readback-names-input", "readBack naming no input field", { [send]: (o) => (o.readBack[1].input = "bcc") }],
  ["more-key-in-row", "more.key naming no field of the row", { "operations/archive.list.json": (o) => (o.more.key = "uid") }],
  ["limit-default", "a limit's default above the ceiling", { "operations/archive.list.json": (o) => (o.input.properties.limit.default = 501) }],
  ["limit-default", "a limit's default that is not a whole number", { "operations/archive.list.json": (o) => (o.input.properties.limit.default = "50") }],
  ["every-template-resolves", "an input field that is not there", { [inbox]: (o) => (o.steps[0].goto = "/message/{input.id}") }],
  ["every-template-resolves", "a result that comes later", { [send]: (o) => (o.steps[1].value = "{receipt.to}") }],
  ["every-template-resolves", "a setting that is not there", { [inbox]: (o) => (o.steps[0].goto = "{settings.host}/inbox") }],
  ["every-template-resolves", "a selector with a result in it", { [send]: (o) => (o.steps[6].wait = "#{receipt.id}") }],
  ["every-template-resolves", "an input in source.json", { "source.json": (s) => (s.signedOut = "#{input.x}") }],
  ["setting-whole-origin", "a whole-origin setting inside the query", { [inbox]: (o) => (o.steps[0].goto = "/out?to={settings.server}") }],
  ["setting-whole-origin", "a whole-origin setting in a fill", { [send]: (o) => (o.steps[1].value = "{settings.server}") }],
  ["setting-whole-origin", "a setting that is not a url as an origin", {
    "source.json": (s) => {
      s.settings.properties.user = { type: "string" };
      s.operationOrigins = ["{settings.user}"];
    },
  }],
  ["login-url-on-origins", "a login.url outside origins", {
    "source.json": (s) => (s.loginOrigins = ["https://login.example.test"], s.login.url = "https://login.example.test/start"),
  }],
  ["login-url-on-origins", "a login.url on another setting than origins", {
    "source.json": (s) => {
      s.settings.properties.auth = { type: "string", format: "url" };
      s.loginOrigins = ["{settings.auth}"];
      s.login.url = "{settings.auth}/login";
    },
  }],
  ["returns-names-a-result", "returns naming no extract", { [inbox]: (o) => (o.returns = "items") }],
  ["list-fields-on-a-list", "empty on a read that returns more than a list", {
    "operations/spam.list.json": (o) => (o.steps[1].extract.count = { page: "li", get: "count" }),
  }],
  ["id-is-file-name", "an id other than the file's name", { [inbox]: (o) => (o.id = "inbox.all") }],
  ["picture-in-a-read", "a picture without default null", { [inbox]: (o) => (o.steps.at(-1).extract.items.each.face = { css: "img", get: "@src", type: "picture" }) }],
  ["picture-in-a-read", "a picture as the account", { "source.json": (s) => (s.account = { ...s.account, type: "picture", default: null }) }],
  ["picture-in-a-read", "a picture in an action's receipt", { [send]: (o) => (o.steps.at(-1).extract.face = { page: "img", get: "@src", type: "picture", default: null }) }],
];

test("a fill may press Enter or Tab after its value, and no other key; a read still fills nothing", (t) => {
  const pkg = loadPackage(edited(t, { [send]: (o) => ((o.steps[1].press = "Enter"), (o.steps[2].press = "Tab")) }));
  assert.deepEqual((pkg.operations.find((o) => o.id === "mail.send")!.manifest as Operation).steps!.slice(1, 3), [
    { fill: "#to", value: "{input.to}", press: "Enter" }, { fill: "#cc", value: "{input.cc}", press: "Tab" },
  ]);
  for (const key of ["Escape", "a", "Enter+Enter", ""]) {
    assert.equal(refused(t, { [send]: (o) => (o.steps[1].press = key) }).rule, "schema", key);
  }
  assert.equal(refused(t, { [send]: (o) => o.steps.splice(1, 0, { press: "Enter" }) }).rule, "schema", "no press without a fill");
});

test("a read back names one element, or entries inside one; an action reads back at least one", (t) => {
  const pkg = loadPackage(edited(t, { [send]: (o) => (o.readBack[0] = { selector: "#to-field", entries: ".chip", input: "to" }) }));
  assert.deepEqual((pkg.operations.find((o) => o.id === "mail.send")!.manifest as Operation).readBack![0], { selector: "#to-field", entries: ".chip", input: "to" });
  assert.equal(refused(t, { [send]: (o) => (o.readBack = []) }).rule, "schema", "an empty readBack");
  assert.equal(refused(t, { [send]: (o) => (o.readBack[0].entries = true) }).rule, "schema", "entries is a selector");
  assert.equal(refused(t, { [send]: (o) => (o.readBack[0].entries = ".chip[data-x='{receipt.id}']") }).rule, "every-template-resolves");
});

test("a fill may type a list one entry at a time, each followed by its key, which it needs (format 6)", (t) => {
  const pkg = loadPackage(edited(t, { [send]: (o) => Object.assign(o.steps[1], { press: "Enter", entries: true }) }));
  assert.deepEqual((pkg.operations.find((o) => o.id === "mail.send")!.manifest as Operation).steps![1], { fill: "#to", value: "{input.to}", press: "Enter", entries: true });
  assert.equal(refused(t, { [send]: (o) => (o.steps[1].entries = true) }).rule, "schema", "entries without press");
  assert.equal(refused(t, { [send]: (o) => Object.assign(o.steps[1], { press: "Enter", entries: false }) }).rule, "schema", "entries is true or left out");
});

test("a read back may read an attribute, of the element or of each entry, or a text without some of its elements (format 6)", (t) => {
  const pkg = loadPackage(edited(t, { [send]: (o) => {
    o.readBack[0] = { selector: "#to-field", entries: ".chip", get: "@data-address", input: "to" };
    o.readBack[3] = { selector: "#body", without: ".signature, .quote", input: "body" };
  } }));
  const readBack = (pkg.operations.find((o) => o.id === "mail.send")!.manifest as Operation).readBack!;
  assert.deepEqual([readBack[0], readBack[3]], [
    { selector: "#to-field", entries: ".chip", get: "@data-address", input: "to" }, { selector: "#body", without: ".signature, .quote", input: "body" },
  ]);
  for (const get of ["data-address", "@", "@a b", "text"]) assert.equal(refused(t, { [send]: (o) => (o.readBack[0].get = get) }).rule, "schema", get);
  assert.equal(refused(t, { [send]: (o) => Object.assign(o.readBack[3], { without: ".signature", get: "@title" }) }).rule, "schema", "without and get");
  assert.equal(refused(t, { [send]: (o) => Object.assign(o.readBack[3], { without: ".signature", entries: ".line" }) }).rule, "schema", "without and entries");
  assert.equal(refused(t, { [send]: (o) => (o.readBack[3].without = ".quote[data-x='{receipt.id}']") }).rule, "every-template-resolves");
});

test("a source no longer says its actions start off: every action starts on, Ask first (owner, 9 December 2026)", (t) => {
  assert.equal(refused(t, { "source.json": (s) => (s.actionsOff = true) }).rule, "schema");
});

test("an action may say it sends to someone else, only as true and never on a read (format 10, V17)", (t) => {
  const pkg = loadPackage(edited(t, { [send]: (o) => (o.sendsOut = true) }));
  assert.equal((pkg.operations.find((o) => o.id === "mail.send")?.manifest as { sendsOut?: true }).sendsOut, true);
  for (const value of [false, "yes", 1]) assert.equal(refused(t, { [send]: (o) => (o.sendsOut = value) }).rule, "schema", String(value));
  assert.equal(refused(t, { "operations/inbox.list.json": (o) => (o.sendsOut = true) }).rule, "schema", "a read");
});

test("a source's pace for actions: from 1 to 100 a day, at most an hour between two", (t) => {
  const pace = (pacing: Record<string, unknown>) => edited(t, { "source.json": (s) => (s.pacing = { minIntervalMs: 0, ...pacing }) });
  assert.deepEqual(loadPackage(pace({ actionsPerDay: 10, minActionIntervalMs: 60_000 })).source.pacing, { minIntervalMs: 0, actionsPerDay: 10, minActionIntervalMs: 60_000 });
  for (const wrong of [{ actionsPerDay: 0 }, { actionsPerDay: 101 }, { actionsPerDay: 1.5 }, { minActionIntervalMs: -1 }, { minActionIntervalMs: 3_600_001 }]) {
    assert.throws(() => loadPackage(pace(wrong)), (e: FormatError) => e.rule === "schema", JSON.stringify(wrong));
  }
});

for (const [rule, what, edits] of broken) {
  test(`${rule}: ${what} is refused by name`, (t) => {
    const error = refused(t, edits);
    assert.equal(error.rule, rule, error.message);
  });
}

const old: Array<[what: string, at: string, edits: Record<string, (file: Json) => void>]> = [
  ["a page function", "/steps/7", { [send]: (o) => (o.steps[7] = { eval: "mail.receipt.js", as: "receipt" }) }],
  ["readsMayPost", "source.json: (top)", { "source.json": (s) => (s.readsMayPost = true) }],
  ["headless", "source.json: (top)", { "source.json": (s) => (s.headless = false) }],
  ["the old login selectors", "/login ", { "source.json": (s) => Object.assign(s.login, { username: "#username", password: "#password", submit: "#login-submit", loggedIn: "[data-signed-in]" }) }],
  ["the old account selector", "/account ", { "source.json": (s) => (s.account = { selector: "#account-email" }) }],
  ["a version", "(top)", { [inbox]: (o) => (o.version = 1) }],
  ["shape and resultPath", "(top)", { [inbox]: (o) => Object.assign(o, { shape: "list", resultPath: "items" }) }],
  ["emptyMarker", "(top)", { [inbox]: (o) => (o.emptyMarker = "#inbox-empty") }],
  ["effect write", "/effect", { [send]: (o) => (o.effect = "write") }],
  ["a frame on a step", "/steps/5", { [send]: (o) => (o.steps[5].frame = "iframe#compose") }],
  ["confirm with itemField and receiptField", "/confirm ", { [send]: (o) => Object.assign(o.confirm, { itemField: "id", receiptField: "id" }) }],
];

for (const [what, at, edits] of old) {
  test(`a package with ${what} is refused`, (t) => {
    const error = refused(t, edits);
    assert.equal(error.rule, "schema");
    assert.ok(error.message.includes(at), `${error.message} is not about ${at}`);
  });
}

const schemaBroken: Array<[what: string, at: string, edits: Record<string, (file: Json) => void>]> = [
  ["an input that is not a JSON Schema", "/input/type", { [inbox]: (o) => (o.input = { type: "box" }) }],
  ["settings that are not an object schema", "/settings", { "source.json": (s) => (s.settings = { type: "string" }) }],
  ["an origin with a path", "/origins/0", { "source.json": (s) => (s.origins = ["https://mail.example.test/inbox"]) }],
  ["an origin whose host ends in a dot", "/origins/1", { "source.json": (s) => s.origins.push("https://mail.example.test.") }],
  ["a sign-in origin whose host ends in a dot", "/loginOrigins/0", { "source.json": (s) => (s.loginOrigins = ["https://accounts.example.test."]) }],
  ["a request's origin whose host ends in a dot", "/requests/0/origin", { "source.json": (s) => (s.requests[0].origin = "https://x.com.") }],
  ["a request list entry for GET", "/requests/0/method", { "source.json": (s) => (s.requests[0].method = "GET") }],
  ["more without a limit", "limit", { "operations/archive.list.json": (o) => delete o.limit }],
  ["a limit over the engine's ceiling", "/limit", { "operations/archive.list.json": (o) => (o.limit = 100000) }],
  ["more with scroll and next", "/more", { "operations/archive.list.json": (o) => (o.more.scroll = "#archive") }],
  ["readBack on a read", "/readBack", { [inbox]: (o) => (o.readBack = []) }],
  ["an action without readBack", "readBack", { [send]: (o) => delete o.readBack }],
  ["an action with empty", "/empty", { [send]: (o) => (o.empty = { text: "Nothing" }) }],
  ["up and page together", "/each/from", { [inbox]: (o) => (o.steps[1].extract.items.each.from = { up: "li", page: ".from" }) }],
  ["a list that also takes a value's key", "/extract/items ", { [inbox]: (o) => (o.steps[1].extract.items.type = "text") }],
  ["skip on a value", "/each/from", { [inbox]: (o) => (o.steps[1].extract.items.each.from.skip = ".ad") }],
  ["count with a type", "/each/unread", { [inbox]: (o) => (o.steps[1].extract.items.each.unread.type = "number") }],
  ["without on an attribute", "/each/id", { [inbox]: (o) => (o.steps[1].extract.items.each.id.without = ".tag") }],
  ["__proto__ as a result name", "/each", { [inbox]: (o) => (o.steps[1].extract.items.each = JSON.parse('{"__proto__": {"css": ".from"}}')) }],
  ["an unknown extract key", "/each/from", { [inbox]: (o) => (o.steps[1].extract.items.each.from.regex = ".+") }],
  ["input as a result name", "/steps/1/as", { [inbox]: (o) => ((o.steps[1].as = "input"), (o.returns = "input")) }],
  ["a country in small letters", "/countries/0", { "source.json": (s) => (s.countries = ["nl"]) }],
  ["a country of three letters", "/countries/0", { "source.json": (s) => (s.countries = ["NLD"]) }],
  ["an empty list of countries", "/countries", { "source.json": (s) => (s.countries = []) }],
  ["a source without a category", "category", { "source.json": (s) => delete s.category }],
  ["a category not on the list", "/category", { "source.json": (s) => (s.category = "games") }],
];

test("a goto may have a # part, as Gmail's addresses of one mail do", (t) => {
  const pkg = loadPackage(edited(t, { [inbox]: (o) => (o.steps[0] = { goto: "/mail/#all/{input.unreadOnly}" }) }));
  assert.deepEqual((pkg.operations.find((o) => o.id === "inbox.list")!.manifest as Operation).steps![0], { goto: "/mail/#all/{input.unreadOnly}" });
  assert.doesNotThrow(() => loadPackage(edited(t, { [inbox]: (o) => (o.steps[0] = { goto: "{settings.server}#inbox" }) })), "right after a whole-origin setting");
});

for (const [what, at, edits] of schemaBroken) {
  test(`the schema refuses ${what}`, (t) => {
    const error = refused(t, edits);
    assert.equal(error.rule, "schema");
    assert.ok(error.message.includes(at), `${error.message} is not about ${at}`);
  });
}

function rewritten(t: TestContext, change: Record<string, (text: string) => string>): string {
  const dir = edited(t, {});
  for (const [name, f] of Object.entries(change)) writeFileSync(path.join(dir, name), f(readFileSync(path.join(webmail, name), "utf8")));
  return dir;
}
const digests = (dir: string) => Object.fromEntries(loadPackage(dir).operations.map((o) => [o.id, o.digest]));

test("each operation has its own digest, the same for the same bytes", (t) => {
  const before = digests(webmail);
  assert.match(before["inbox.list"]!, /^[0-9a-f]{64}$/);
  assert.notEqual(before["inbox.list"], before["sent.list"]);
  assert.deepEqual(digests(edited(t, {})), before);
});

test("one changed byte of source.json changes every operation's digest", (t) => {
  const before = digests(webmail);
  const after = digests(rewritten(t, { "source.json": (s) => s.replace('"minIntervalMs": 0', '"minIntervalMs": 1') }));
  for (const id of Object.keys(before)) assert.notEqual(after[id], before[id], id);
});

test("one changed byte of an operation changes its digest only", (t) => {
  const before = digests(webmail);
  const after = digests(rewritten(t, { [inbox]: (s) => s.replace("List inbox", "List Inbox") }));
  assert.notEqual(after["inbox.list"], before["inbox.list"]);
  for (const id of Object.keys(before).filter((id) => id !== "inbox.list")) assert.equal(after[id], before[id], id);
});

test("bytes moved from source.json to an operation change the digest", (t) => {
  const end = digests(rewritten(t, { "source.json": (s) => `${s} ` }));
  const start = digests(rewritten(t, { [inbox]: (s) => ` ${s}` }));
  assert.notEqual(end["inbox.list"], start["inbox.list"]);
});

test("a picture field is read as an address, absolute against the page", (t) => {
  const dir = edited(t, { [inbox]: (o) => (o.steps.at(-1).extract.items.each.face = { css: "img.face", get: "@src", type: "picture", default: null }) });
  const pkg = loadPackage(dir);
  const fields = ((pkg.operations.find((o) => o.id === "inbox.list")!.manifest as Operation).steps!.at(-1) as Json).extract;
  const at = { url: "https://mail.example.test/inbox", clock: { now: Date.parse("2026-12-01T10:00:00Z"), timeZone: "UTC", locale: "en" } } as Json;
  const row = { id: ["1"], from: ["Anna"], subject: ["Hi"], receivedAt: ["2026-12-01T09:00:00Z"], unread: [false], face: ["//cdn.example.test/a.png"] };
  assert.equal((shape(fields.items.each, row, at, "items[0]") as Json).face, "https://cdn.example.test/a.png");
  assert.equal((shape(fields.items.each, { ...row, face: [null] }, at, "items[0]") as Json).face, null);
});

test("the sign-in check's fields (format 18): account as a list with a storage value, a response, a status address, several click paths, or no account", (t) => {
  const pkg = loadPackage(edited(t, {
    "source.json": (s) => {
      s.signedIn = "#inbox";
      s.account = [{ page: "#account-email" }, { storage: "last-user", after: "\"", before: ":" }];
      s.accountResponse = [{ origin: "{settings.server}", path: "/api/*/me", query: { v: "1" }, name: [{ path: "data.user.name" }, { path: "user" }] }];
      s.accountStatus = { url: "{settings.server}/api/me.json", name: { path: "data.name" }, signedOut: "/login/" };
      s.accountOpen = [["#menu", "#profile"], ["#avatar"]];
    },
  }));
  assert.deepEqual((pkg.source as Source).accountOpen, [["#menu", "#profile"], ["#avatar"]]);
  assert.equal((loadPackage(edited(t, { "source.json": (s) => ((s.signedIn = "#inbox"), delete s.account) })).source as Source).account, undefined);
  assert.equal(refused(t, { "source.json": (s) => ((s.signedIn = "#inbox"), (s.account = { storage: "k", get: "@x" })) }).rule, "schema", "storage with get");
  assert.equal(refused(t, { "source.json": (s) => ((s.signedIn = "#inbox"), (s.account = { storage: "k", page: "#x" })) }).rule, "schema", "storage with page");
  assert.equal(refused(t, { [inbox]: (o) => (o.steps.at(-1).extract.items.each.token = { storage: "token" }) }).rule, "schema", "storage in an operation");
  assert.equal(refused(t, { "source.json": (s) => (s.accountResponse = [{ origin: "{settings.server}", path: "/me", name: { path: "name", default: "x" } }]) }).rule, "schema", "a name with a default");
  assert.equal(refused(t, { "source.json": (s) => (s.accountStatus = { url: "{settings.server}/me", signedOut: "login" }) }).rule, "schema", "signedOut not a path");
  assert.equal(refused(t, { "source.json": (s) => (s.accountOpen = [["#a"], ["#b"], ["#c"], ["#d"]]) }).rule, "schema", "four paths");
});
