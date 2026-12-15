import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { addressesOf, BUNDLE_FORMAT, BundleNewer, BundleRefused, checkPackages, IMPORTED_PREFIX, makeBundle, makeShared, MAX_SHARED_BYTES, readShared, SOURCE_FORMAT } from "../src/bundle.ts";
import { loadPackageFiles, packageFiles } from "../src/format/load.ts";

const root = path.resolve(import.meta.dirname, "..");
const WEBMAIL = path.join(root, "test/fixtures/catalogue/webmail");
const FEEDS = path.join(root, "test/fixtures/sources/feeds");
const base64Files = (dir: string) => Object.fromEntries([...packageFiles(dir)].map(([n, b]) => [n, b.toString("base64")]));
const shared = (value: unknown) => Buffer.from(JSON.stringify(value));
const refused = (why: RegExp) => (error: unknown) => error instanceof BundleRefused && !(error instanceof BundleNewer) && why.test(error.message);
const shareable = (dir: string) => Object.fromEntries(Object.entries(base64Files(dir)).filter(([n]) => n !== "LICENSE"));
const withSource = (files: Record<string, string>, change: (s: Record<string, unknown>) => Record<string, unknown>) =>
  ({ ...files, "source.json": Buffer.from(JSON.stringify(change(JSON.parse(Buffer.from(files["source.json"]!, "base64").toString("utf8"))))).toString("base64") });

test("a shared source is read under imported. and its id: only source.json's id is new, every operation is there, the same file reads the same", () => {
  const bytes = makeShared(packageFiles(WEBMAIL));
  const read = readShared(bytes);
  assert.equal(read.id, "imported.webmail");
  assert.equal(read.pkg.source.id, "imported.webmail");
  assert.deepEqual(read.pkg.operations.map((o) => o.id), loadPackageFiles(packageFiles(WEBMAIL)).operations.map((o) => o.id));
  const original = packageFiles(WEBMAIL);
  assert.deepEqual([...read.files.keys()].sort(), [...original.keys()].filter((n) => n !== "LICENSE").sort(), "only its source, operations and words");
  for (const [name, b] of read.files) if (name !== "source.json") assert.deepEqual(b, original.get(name), name);
  const before = JSON.parse(original.get("source.json")!.toString("utf8"));
  assert.deepEqual(JSON.parse(read.files.get("source.json")!.toString("utf8")), { ...before, id: "imported.webmail" });
  assert.deepEqual(readShared(bytes).pkg.operations.map((o) => o.digest), read.pkg.operations.map((o) => o.digest), "the same digests each time");
  assert.equal(readShared(makeShared(packageFiles(FEEDS))).pkg.kind, "open", "an open source too");
});

test("a shared file that is not one whole source that loads is refused, each with why; a newer format as newer", () => {
  const webmail = shareable(WEBMAIL);
  const broken = { ...webmail, "operations/inbox.list.json": Buffer.from(readFileSync(path.join(WEBMAIL, "operations/inbox.list.json"), "utf8").replace('"returns": "inbox"', '"returns": "items"')).toString("base64") };
  const cases: Array<[Buffer, RegExp]> = [
    [Buffer.from("{not json"), /^it is not valid JSON$/],
    [shared([]), /^it is not one source with its id, its format and its files$/],
    [shared({ id: "Webmail!", format: SOURCE_FORMAT, files: webmail }), /^it is not one source/],
    [shared({ id: "webmail", files: webmail }), /^it is not one source/],
    [shared({ id: "webmail", format: SOURCE_FORMAT, files: webmail, more: 1 }), /^it is not an id with its format and its files$/],
    [shared({ id: "webmail", format: SOURCE_FORMAT, files: { ...webmail, "../../engine.db": "AAAA" } }), /^its package has a file at a path that is not allowed$/],
    [shared({ id: "webmail", format: SOURCE_FORMAT, files: { ...webmail, "source.json": "not base64!" } }), /not base64$/],
    [shared({ id: "webmail", format: SOURCE_FORMAT, files: broken }), /^its package does not load: .*returns-names-a-result/],
    [shared({ id: "webmail", format: SOURCE_FORMAT, files: shareable(FEEDS) }), /^its package says its id is feeds$/],
    [Buffer.alloc(MAX_SHARED_BYTES + 1, 32), /^it is larger than 256 KB$/],
    [shared({ id: "a".repeat(92), format: SOURCE_FORMAT, files: webmail }), /^its id is longer than 91 characters$/],
    [shared({ id: "webmail", format: SOURCE_FORMAT, files: base64Files(WEBMAIL) }), /^it holds the file LICENSE: a shared source holds only source.json, its operations and its words$/],
    [shared({ id: "webmail", format: SOURCE_FORMAT, files: withSource(webmail, (s) => ({ ...s, signIn: "mail" })) }), /shares a sign-in/],
    [shared({ id: "webmail", format: SOURCE_FORMAT, files: withSource(webmail, (s) => ({ ...s, signedIn: "#inbox", account: { storage: "last-user" } })) }), /page.s storage/],
    [shared({ id: "webmail", format: SOURCE_FORMAT, files: withSource(webmail, (s) => ({ ...s, operationOrigins: ["{settings.server}", "http://plain.example.test"] })) }), /^it reaches http:\/\/plain\.example\.test: a shared source reaches only https addresses$/],
    [shared({ id: "webmail", format: SOURCE_FORMAT, files: withSource(webmail, (s) => ({ ...s, login: { url: "http://plain.example.test/login" }, origins: ["{settings.server}", "http://plain.example.test"] })) }), /^it reaches http:\/\/plain\.example\.test\/login/],
  ];
  for (const [bytes, why] of cases) assert.throws(() => readShared(bytes), refused(why), String(why));
  assert.throws(() => readShared(shared({ id: "webmail", format: SOURCE_FORMAT + 1, files: {} })), (error) => error instanceof BundleNewer && error.format === SOURCE_FORMAT + 1 && error.reads === SOURCE_FORMAT);
});

test("no package of the gallery has an id that begins with imported.: a bundle skips it, the gallery cannot make one, a shared file with one is refused", () => {
  const files = packageFiles(WEBMAIL);
  const renamed = new Map(files).set("source.json", Buffer.from(JSON.stringify({ ...JSON.parse(files.get("source.json")!.toString("utf8")), id: "imported.webmail" })));
  const id = `${IMPORTED_PREFIX}webmail`;
  const checked = checkPackages({ format: BUNDLE_FORMAT, serial: 1, madeAt: "", sources: [{ id, files: renamed }], skipped: [], withdrawn: [], restored: [] });
  assert.deepEqual(checked.sources, []);
  assert.match(checked.skipped[0]!.why, /^its id begins with imported\., which is kept for sources a person imports$/);
  assert.throws(() => makeBundle({ serial: 1, madeAt: "2026-12-08T08:00:00.000Z", packages: [{ files: renamed }], withdrawn: [] }), /would be skipped: its id begins with imported\./);
  assert.throws(() => readShared(shared({ id, format: SOURCE_FORMAT, files: Object.fromEntries([...renamed].filter(([n]) => n !== "LICENSE").map(([n, b]) => [n, b.toString("base64")])) })), refused(/^its id begins with imported\./));
});

test("the tool, by the package's name, writes a folder as a file to share; a package the loader refuses is not written", () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yc-protocol-shared-"));
  try {
    const toolFile = fileURLToPath(import.meta.resolve("@yourcanvas/protocol/bundle/tool"));
    const out = path.join(dir, "webmail.json");
    const made = spawnSync(process.execPath, [toolFile, "share", "--package", WEBMAIL, "--out", out], { encoding: "utf8" });
    assert.equal(made.status, 0, made.stderr);
    assert.equal(readShared(readFileSync(out)).id, "imported.webmail");
    const none = spawnSync(process.execPath, [toolFile, "share", "--package", path.join(dir, "missing"), "--out", path.join(dir, "x.json")], { encoding: "utf8" });
    assert.equal(none.status, 2);
    assert.match(none.stderr, /There is no folder/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an imported source's address settings take https only; the same package under its own id takes any origin as before", () => {
  const imported = readShared(makeShared(packageFiles(WEBMAIL))).pkg;
  assert.match(imported.settingsProblem({ server: "http://192.0.2.1:8080" }) ?? "", /must be an https address/);
  assert.equal(imported.settingsProblem({ server: "https://mail.example.test" }), undefined);
  assert.equal(loadPackageFiles(packageFiles(WEBMAIL)).settingsProblem({ server: "http://192.0.2.1:8080" }), undefined);
});

test("every address a source names, as written: its sign-in, its lists, its requests' origins", () => {
  assert.deepEqual(addressesOf({
    login: { url: "https://a.test/login" }, origins: ["https://a.test", "https://cdn.a.test"], loginOrigins: ["https://id.a.test"],
    operationOrigins: ["https://a.test"], requests: [{ method: "POST", origin: "https://api.a.test", path: "/x" }], pictureOrigins: ["https://img.a.test"],
  }), ["https://a.test/login", "https://a.test", "https://cdn.a.test", "https://id.a.test", "https://api.a.test", "https://img.a.test"]);
});
