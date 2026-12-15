import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { FormatError, isOpenOperation, loadPackage, openPart } from "../src/format/load.ts";

const root = path.resolve(import.meta.dirname, "..");
const webmail = path.join(root, "test/fixtures/catalogue/webmail");
const feeds = path.join(root, "test/fixtures/sources/feeds");

type Json = any;

const NEWS_FEED = JSON.parse(readFileSync(path.join(root, "test/fixtures/with-account/news.feed.json"), "utf8"));

function withOpenRead(t: TestContext, edit: (read: Json, source: Json) => void = () => {}): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yce-open-reads-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(webmail, dir, { recursive: true });
  const read = structuredClone(NEWS_FEED) as Json;
  const source = JSON.parse(readFileSync(path.join(dir, "source.json"), "utf8"));
  edit(read, source);
  writeFileSync(path.join(dir, "source.json"), JSON.stringify(source, null, 2));
  writeFileSync(path.join(dir, `operations/${read.id}.json`), JSON.stringify(read, null, 2));
  return dir;
}

test("a source with an account loads with a read whose first step is a fetch, as a read without an account", (t) => {
  const pkg = loadPackage(withOpenRead(t, (_, source) => (source.pacing = { minIntervalMs: 0, minRefetchMs: 600000 })));
  assert.equal(pkg.kind, "signed-in");
  const news = pkg.operations.find((o) => o.id === "news.feed")!;
  assert.ok(isOpenOperation(news));
  assert.ok(!isOpenOperation(pkg.operations.find((o) => o.id === "inbox.list")!));
  assert.equal(pkg.operations.filter(isOpenOperation).length, 1);
});

test("its open part is an open package of the same id: its reads without an account, its settings and words", (t) => {
  const pkg = loadPackage(withOpenRead(t, (_, source) => Object.assign(source, { contact: "https://yourcanvas.ai", credit: { text: "News from the webmail", licence: "https://example.test/licence" } })));
  const open = openPart(pkg)!;
  assert.equal(open.kind, "open");
  assert.equal(open.source.id, "webmail");
  assert.equal(open.source.kind, "open");
  assert.deepEqual(open.source.operationOrigins, ["{settings.server}"]);
  assert.equal(open.source.contact, "https://yourcanvas.ai");
  assert.deepEqual(open.source.credit, { text: "News from the webmail", licence: "https://example.test/licence" });
  assert.deepEqual(open.operations.map((o) => o.id), ["news.feed"]);
  assert.equal(open.operations[0], pkg.operations.find((o) => o.id === "news.feed"), "the same operation, with its digest");
  assert.equal(open.settingsProblem({ server: "http://127.0.0.1:8080" }), undefined);
  assert.equal(openPart(loadPackage(webmail)), undefined, "a source with an account and no read without one has none");
  const f = loadPackage(feeds);
  assert.equal(openPart(f), f, "an open source is its own open part");
});

const refused = (dir: string) => {
  try {
    loadPackage(dir);
  } catch (error) {
    if (error instanceof FormatError) return error.rule;
    throw error;
  }
  assert.fail("the package was accepted");
};

test("a read without an account keeps the rules of an open read, and an action's confirm never names one", (t) => {
  assert.equal(refused(withOpenRead(t, (read) => (read.steps[0].fetch = "https://elsewhere.example.test/news.xml"))), "fetch-on-origins");
  assert.equal(refused(withOpenRead(t, (read) => delete read.sends)), "schema");
  assert.equal(refused(withOpenRead(t, (read) => (read.effect = "action"))), "schema");
  assert.equal(refused(withOpenRead(t, (read) => (read.steps[0].fetch = "/news.xml?u={settings.missing}"))), "every-template-resolves");
  const dir = withOpenRead(t);
  const send = path.join(dir, "operations/mail.send.json");
  const action = JSON.parse(readFileSync(send, "utf8"));
  action.confirm = { operation: "news.feed", pairs: [{ row: "title", receipt: Object.keys(action.steps.at(-1).extract)[0] }] };
  writeFileSync(send, JSON.stringify(action));
  assert.equal(refused(dir), "confirm-names-list-read");
});
