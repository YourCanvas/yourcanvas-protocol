import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { FormatError, loadOperation, loadPackage, operationBytes, type SignedInPackage } from "../src/format/load.ts";

const fixtures = path.resolve(import.meta.dirname, "fixtures");
const inbox = "operations/inbox.list.json";
const open = "operations/mail.open.json";

type Json = any;
function edited(t: TestContext, from: string, edits: Record<string, (file: Json) => void>): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yce-tests-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(path.join(fixtures, from), dir, { recursive: true });
  for (const [name, edit] of Object.entries(edits)) {
    const file = path.join(dir, name);
    const value = JSON.parse(readFileSync(file, "utf8"));
    edit(value);
    writeFileSync(file, JSON.stringify(value, null, 2));
  }
  return dir;
}

const chained = { [open]: (o: Json) => (o.test = { input: { id: { $from: "inbox.list", path: "items.0.id" } } }) };

function refusedBy(t: TestContext, from: string, edits: Record<string, (file: Json) => void>): FormatError {
  try {
    loadPackage(edited(t, from, edits));
  } catch (error) {
    if (error instanceof FormatError) return error;
    throw error;
  }
  assert.fail("the package was accepted");
}

test("a read takes its id from another read of the source, and the block is in its digest only", (t) => {
  const before = loadPackage(path.join(fixtures, "sources/gmail"));
  const pkg = loadPackage(edited(t, "sources/gmail", chained));
  const mail = pkg.operations.find((o) => o.id === "mail.open")!;
  assert.deepEqual(mail.manifest.test, { input: { id: { $from: "inbox.list", path: "items.0.id" } } });
  assert.notEqual(mail.digest, before.operations.find((o) => o.id === "mail.open")!.digest);
  assert.equal(pkg.operations.find((o) => o.id === "inbox.list")!.digest, before.operations.find((o) => o.id === "inbox.list")!.digest);
});

test("an open read has values as they are", (t) => {
  const pkg = loadPackage(edited(t, "sources/weather", {
    "operations/forecast.now.json": (o) => (o.test = { input: { lat: 52.37, lon: 4.9 } }),
  }));
  assert.deepEqual(pkg.operations.find((o) => o.id === "forecast.now")!.manifest.test, { input: { lat: 52.37, lon: 4.9 } });
});

const broken: Array<[rule: string, what: string, from: string, edits: Record<string, (file: Json) => void>]> = [
  ["test-only-on-a-read", "an action with a test", "catalogue/webmail", {
    "operations/mail.send.json": (o) => (o.test = { input: { to: "a@example.test", subject: "x", body: "y" } }),
  }],
  ["test-from-same-source", "a value from a read the source does not have", "sources/gmail", {
    [open]: (o) => (o.test = { input: { id: { $from: "sent.list", path: "items.0.id" } } }),
  }],
  ["test-from-same-source", "a value from the read itself", "sources/gmail", {
    [open]: (o) => (o.test = { input: { id: { $from: "mail.open", path: "id" } } }),
  }],
  ["test-from-one-deep", "a value from a read that takes one itself", "sources/gmail", {
    ...chained,
    [inbox]: (o) => {
      o.input = { type: "object", properties: { after: { type: "string", maxLength: 40 } }, additionalProperties: false };
      o.test = { input: { after: { $from: "mail.open", path: "id" } } };
    },
  }],
  ["test-input-fits", "a value that does not fit the field", "sources/weather", {
    "operations/forecast.now.json": (o) => (o.test = { input: { lat: 200, lon: 4.9 } }),
  }],
  ["test-input-fits", "a field the input does not have", "sources/weather", {
    "operations/forecast.now.json": (o) => (o.test = { input: { lat: 52, lon: 4.9, city: "Utrecht" } }),
  }],
  ["test-covers-required", "a required field without a value", "sources/weather", {
    "operations/forecast.now.json": (o) => (o.test = { input: { lat: 52 } }),
  }],
  ["test-from-bounded", "a value from elsewhere into a text with no bounds", "sources/gmail", {
    ...chained,
    [open]: (o) => {
      chained[open](o);
      delete o.input.properties.id.pattern;
    },
  }],
  ["test-from-bounded", "a value from elsewhere into a number with one bound", "sources/weather", {
    "operations/forecast.now.json": (o) => {
      delete o.input.properties.lat.maximum;
      o.test = { input: { lat: { $from: "sun.today", path: "lat" }, lon: 4.9 } };
    },
  }],
  ["schema", "a $from without a path", "sources/gmail", {
    [open]: (o) => (o.test = { input: { id: { $from: "inbox.list" } } }),
  }],
  ["schema", "a path with brackets", "sources/gmail", {
    [open]: (o) => (o.test = { input: { id: { $from: "inbox.list", path: "items[0].id" } } }),
  }],
];

for (const [rule, what, from, edits] of broken) {
  test(`${what} is refused (${rule})`, (t) => {
    assert.equal(refusedBy(t, from, edits).rule, rule);
  });
}

test("a read others take a value from may take values as they are", (t) => {
  const pkg = loadPackage(edited(t, "sources/gmail", {
    ...chained,
    [inbox]: (o) => {
      o.input = { type: "object", properties: { limit: { type: "integer", minimum: 1, maximum: 50 } }, additionalProperties: false };
      o.test = { input: { limit: 5 } };
    },
  }));
  assert.ok(pkg.operations.find((o) => o.id === "inbox.list")!.manifest.test);
});

test("a stored operation with a test block is checked against the package's own", (t) => {
  const pkg = loadPackage(edited(t, "sources/gmail", {})) as SignedInPackage;
  const draft = JSON.parse(readFileSync(path.join(fixtures, "sources/gmail", open), "utf8"));
  draft.id = "mail.peek";
  draft.test = { input: { id: { $from: "nowhere.list", path: "items.0.id" } } };
  assert.throws(() => loadOperation(pkg, operationBytes(draft)), (e: FormatError) => e.rule === "test-from-same-source");
});
