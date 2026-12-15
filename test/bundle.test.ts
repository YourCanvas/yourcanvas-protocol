import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { generateKeyPairSync } from "node:crypto";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import { loadPackage } from "../src/format/load.ts";
import { BUNDLE_FORMAT, BundleNewer, BundleRefused, INDEX_SIGNATURE_FILE, GALLERY_KEYS, checkPackages, makeBundle, parseBundle, publicKeyOf, signBundle, signedBy, signerOf, SOURCE_FORMAT, trustedKeys, withdrawalsIn } from "../src/bundle.ts";
import { packageFiles } from "../src/format/load.ts";
import { limitDefault, pagesOf } from "../src/format/rules.ts";

const root = path.resolve(import.meta.dirname, "..");
const FEEDS = path.join(root, "test/fixtures/sources/feeds");
const WEBMAIL = path.join(root, "test/fixtures/catalogue/webmail");
const CALENDAR = path.join(root, "test/fixtures/sources/calendar");
const MADE = "2026-11-26T20:00:00.000Z";

const gallery = generateKeyPairSync("ed25519");
const stranger = generateKeyPairSync("ed25519");
const KEYS = [publicKeyOf(gallery.privateKey)];

const bundleOf = (serial: number, folders: string[], withdrawn: Array<{ source: string; reason: string }> = []) =>
  makeBundle({ serial, madeAt: MADE, packages: folders.map((d) => ({ files: packageFiles(d) })), withdrawn });

const base64Files = (dir: string) => Object.fromEntries([...packageFiles(dir)].map(([n, b]) => [n, b.toString("base64")]));

function refusal(value: unknown): string | undefined {
  try {
    checkPackages(parseBundle(Buffer.from(JSON.stringify(value))));
    return undefined;
  } catch (error) {
    assert.ok(error instanceof BundleRefused, String(error));
    return error.message;
  }
}

const refused = (why: RegExp) => (error: unknown) => error instanceof BundleRefused && why.test(error.message);

function folder(t: TestContext): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yc-protocol-bundle-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("a bundle made from packages reads back whole: its serial, when it was made, each source by its id with its files, the withdrawn ones", () => {
  const bytes = bundleOf(3, [WEBMAIL, FEEDS], [{ source: "gmail", reason: "  Gmail changed its pages. " }]);
  const bundle = parseBundle(bytes);
  const checked = checkPackages(bundle);
  const { servers, ...rest } = checked;
  assert.deepEqual({ ...rest, sources: checked.sources.map(({ id, files }) => ({ id, files })) }, bundle);
  assert.deepEqual(servers, [], "no MCP server in it");
  assert.deepEqual(checked.sources.map((s) => s.pkg.source.id), ["webmail", "feeds"], "each with its package as the loader read it");
  assert.equal(bundle.serial, 3);
  assert.equal(bundle.madeAt, MADE);
  assert.deepEqual(bundle.sources.map((s) => s.id), ["webmail", "feeds"]);
  assert.deepEqual(bundle.sources[1]!.files, new Map([...packageFiles(FEEDS)].sort(([a], [b]) => (a < b ? -1 : 1))));
  assert.deepEqual(bundle.withdrawn, [{ source: "gmail", reason: "Gmail changed its pages." }]);
  assert.deepEqual(bundle.skipped, []);
  assert.deepEqual(JSON.parse(bytes.toString("utf8")).sources.map((s: { format: unknown }) => s.format), [10, 10], "the format of each package is written beside it: the oldest that holds it");
});

test("a package without a calendar is of source format 10, the oldest a supported release reads, whatever else it uses; a list's limit may have a default, and a shared sign-in is an id", (t) => {
  assert.equal(SOURCE_FORMAT, 27);
  const dir = mkdtempSync(path.join(os.tmpdir(), "yce-bundle-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(WEBMAIL, dir, { recursive: true });
  const file = path.join(dir, "operations/archive.list.json");
  const archive = JSON.parse(readFileSync(file, "utf8"));
  archive.input.properties.limit.default = 50;
  writeFileSync(file, JSON.stringify(archive));
  const bytes = bundleOf(3, [dir, FEEDS]);
  assert.deepEqual(checkPackages(parseBundle(bytes)).sources.map((s) => s.id), ["webmail", "feeds"]);
  assert.deepEqual(JSON.parse(bytes.toString("utf8")).sources.map((s: { format: unknown }) => s.format), [10, 10]);
  assert.equal(limitDefault(archive), 50);
  assert.equal(limitDefault({ ...archive, limit: 20 }), undefined, "a fixed limit has none");
  const source = path.join(dir, "source.json");
  writeFileSync(source, JSON.stringify({ ...JSON.parse(readFileSync(source, "utf8")), signIn: "Webmail Suite" }));
  assert.throws(() => loadPackage(dir), /signIn/, "an id, in lowercase");
});

test("a package that reads a calendar is of source format 11, so a release that reads format 10 skips it and takes the rest", () => {
  const bytes = bundleOf(3, [FEEDS, CALENDAR]);
  const made = JSON.parse(bytes.toString("utf8"));
  assert.deepEqual(made.sources.map((s: { id: string; format: number }) => [s.id, s.format]), [["feeds", 10], ["calendar", 11]]);
  assert.deepEqual(checkPackages(parseBundle(bytes)).sources.map((s) => s.id), ["feeds", "calendar"]);
});

test("a package with sockets, signedIn, accountOpen, a read that fills, a read before an acting click or a pair with the input is of source format 12", (t) => {
  const edits: Array<[string, (dir: string) => void]> = [
    ["sockets", (dir) => editJson(path.join(dir, "source.json"), (s) => (s.sockets = [{ origin: "wss://mail.example.test", path: "/ws" }]))],
    ["signedIn", (dir) => editJson(path.join(dir, "source.json"), (s) => (s.signedIn = "#inbox"))],
    ["accountOpen", (dir) => editJson(path.join(dir, "source.json"), (s) => ((s.signedIn = "#inbox"), (s.accountOpen = ["#profile"])))],
    ["a read that fills", (dir) => editJson(path.join(dir, "operations/archive.list.json"), (o) => o.steps.splice(1, 0, { fill: "#search", value: "x" }))],
    ["an action that reads before its acting click", (dir) => editJson(path.join(dir, "operations/mail.send.json"), (o) => o.steps.splice(1, 0, { extract: { draft: { page: "#body", default: "" } }, as: "draft" }))],
    ["a selector with a value read earlier", (dir) => editJson(path.join(dir, "operations/archive.list.json"), (o) => o.steps.splice(1, 0, { extract: { first: { page: "h1", default: "x" } }, as: "head" }, { wait: "h1[title='{head.first}']" }))],
    ["a confirm pair with the input", (dir) => editJson(path.join(dir, "operations/mail.send.json"), (o) => o.confirm.pairs.push({ row: o.confirm.pairs[0].row, input: "subject" }))],
  ];
  for (const [what, edit] of edits) {
    const dir = mkdtempSync(path.join(os.tmpdir(), "yce-bundle-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    cpSync(WEBMAIL, dir, { recursive: true });
    edit(dir);
    const made = JSON.parse(bundleOf(3, [dir, FEEDS]).toString("utf8"));
    assert.deepEqual(made.sources.map((s: { format: number }) => s.format), [12, 10], what);
  }
});

test("a package that uses the sign-in check's fields of format 18 is of source format 18, so a release that reads an older format skips it", (t) => {
  const edits: Array<[string, (s: Record<string, any>) => void]> = [
    ["account as a list", (s) => (s.account = [s.account])],
    ["a storage value", (s) => ((s.signedIn = "#inbox"), (s.account = { storage: "last-user" }))],
    ["no account", (s) => ((s.signedIn = "#inbox"), delete s.account)],
    ["accountResponse", (s) => (s.accountResponse = [{ origin: "{settings.server}", path: "/me", name: { path: "name" } }])],
    ["accountStatus", (s) => (s.accountStatus = { url: "{settings.server}/me" })],
    ["several click paths", (s) => ((s.signedIn = "#inbox"), (s.accountOpen = [["#profile"]]))],
  ];
  for (const [what, edit] of edits) {
    const dir = mkdtempSync(path.join(os.tmpdir(), "yce-bundle-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    cpSync(WEBMAIL, dir, { recursive: true });
    editJson(path.join(dir, "source.json"), edit);
    const made = JSON.parse(bundleOf(3, [dir, FEEDS]).toString("utf8"));
    assert.deepEqual(made.sources.map((s: { format: number }) => s.format), [18, 10], what);
  }
});

test("a package with json body matching on requests or accountResponse is of source format 23", (t) => {
  const edits: Array<[string, (s: Record<string, any>) => void]> = [
    ["requests.json", (s) => (s.requests = [{ method: "POST", origin: "{settings.server}", path: "/graphql", json: { operationName: "ListRows" } }])],
    ["accountResponse.json", (s) => (s.accountResponse = [{ method: "POST", origin: "{settings.server}", path: "/graphql", json: { operationName: "WhoAmI" }, name: { path: "data.me" } }])],
  ];
  for (const [what, edit] of edits) {
    const dir = mkdtempSync(path.join(os.tmpdir(), "yce-bundle-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    cpSync(WEBMAIL, dir, { recursive: true });
    editJson(path.join(dir, "source.json"), edit);
    const made = JSON.parse(bundleOf(3, [dir, FEEDS]).toString("utf8"));
    assert.deepEqual(made.sources.map((s: { format: number }) => s.format), [23, 10], what);
  }
  const bad = mkdtempSync(path.join(os.tmpdir(), "yce-bundle-"));
  t.after(() => rmSync(bad, { recursive: true, force: true }));
  cpSync(WEBMAIL, bad, { recursive: true });
  editJson(path.join(bad, "source.json"), (s) => (s.requests = [{ method: "POST", origin: "{settings.server}", path: "/graphql", json: {} }]));
  assert.throws(() => loadPackage(bad), /json/, "empty json map refused");
  editJson(path.join(bad, "source.json"), (s) => (s.requests = [{ method: "POST", origin: "{settings.server}", path: "/graphql", json: { operationName: 123 } }]));
  assert.throws(() => loadPackage(bad), /json/, "non-string json value refused");
});

test("an action whose acting step is a press (Enter or Mod+Enter on its fill) is of source format 23; Tab, entries or Mod+Enter without acts are refused", (t) => {
  const pressing = (step: Record<string, unknown>) => (o: Record<string, any>) => o.steps.splice(4, 2, step);
  const copy = () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "yce-bundle-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    cpSync(WEBMAIL, dir, { recursive: true });
    return dir;
  };
  for (const press of ["Enter", "Mod+Enter"]) {
    const dir = copy();
    editJson(path.join(dir, "operations", "mail.send.json"), pressing({ fill: "#body", value: "{input.body}", press, acts: true }));
    const made = JSON.parse(bundleOf(3, [dir, FEEDS]).toString("utf8"));
    assert.deepEqual(made.sources.map((s: { format: number }) => s.format), [23, 10], press);
  }
  for (const [what, step] of [
    ["Tab", { fill: "#body", value: "{input.body}", press: "Tab", acts: true }],
    ["entries", { fill: "#body", value: "{input.body}", press: "Enter", entries: true, acts: true }],
    ["no press", { fill: "#body", value: "{input.body}", acts: true }],
    ["Mod+Enter without acts", { fill: "#body", value: "{input.body}", press: "Mod+Enter" }],
  ] as const) {
    const dir = copy();
    editJson(path.join(dir, "operations", "mail.send.json"), pressing(step));
    assert.throws(() => loadPackage(dir), Error, what);
  }
});

test("an operation with a reveal step (a hover or a right-click before what it shows) is of source format 25, in an action or a read; one without by, with another by, or that acts is refused", (t) => {
  const copy = () => {
    const dir = mkdtempSync(path.join(os.tmpdir(), "yce-bundle-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    cpSync(WEBMAIL, dir, { recursive: true });
    return dir;
  };
  for (const [file, by] of [["mail.send.json", "right-click"], ["inbox.list.json", "hover"]] as const) {
    const dir = copy();
    editJson(path.join(dir, "operations", file), (o: Record<string, any>) => o.steps.splice(1, 0, { reveal: "#menu", by }));
    const made = JSON.parse(bundleOf(3, [dir, FEEDS]).toString("utf8"));
    assert.deepEqual(made.sources.map((s: { format: number }) => s.format), [25, 10], file);
  }
  for (const [what, step] of [
    ["no by", { reveal: "#menu" }],
    ["another by", { reveal: "#menu", by: "double-click" }],
    ["acts", { reveal: "#menu", by: "right-click", acts: true }],
    ["beside a click", { reveal: "#menu", by: "hover", click: "#menu" }],
  ] as const) {
    const dir = copy();
    editJson(path.join(dir, "operations", "mail.send.json"), (o: Record<string, any>) => o.steps.splice(1, 0, step));
    assert.throws(() => loadPackage(dir), Error, what);
  }
});

test("an action confirmed by absence (confirm.absent) is of source format 27; its pairs name the input", (t) => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yce-bundle-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(WEBMAIL, dir, { recursive: true });
  editJson(path.join(dir, "operations", "mail.send.json"), (o: Record<string, any>) => Object.assign(o.confirm, { absent: "last", pairs: [{ row: "subject", input: "subject" }] }));
  const made = JSON.parse(bundleOf(3, [dir, FEEDS]).toString("utf8"));
  assert.deepEqual(made.sources.map((s: { format: number }) => s.format), [27, 10]);
  editJson(path.join(dir, "operations", "mail.send.json"), (o: Record<string, any>) => (o.confirm.absent = true));
  assert.throws(() => loadPackage(dir), Error);
});

test("a package with a narrow pattern in origins or loginOrigins is of source format 14, so a release that reads an older format skips it", (t) => {
  for (const key of ["origins", "loginOrigins"]) {
    const dir = mkdtempSync(path.join(os.tmpdir(), "yce-bundle-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    cpSync(WEBMAIL, dir, { recursive: true });
    editJson(path.join(dir, "source.json"), (s) => (s[key] = [...(s[key] ?? []), "https://*.cdn.example.test"]));
    const made = JSON.parse(bundleOf(3, [dir, FEEDS]).toString("utf8"));
    assert.deepEqual(made.sources.map((s: { format: number }) => s.format), [14, 10], key);
  }
});

test("a package with an about or a via is of source format 15, so a release that reads an older format skips it", (t) => {
  for (const [key, text] of [["about", "Mail in a webmail you sign in to."], ["via", "the website"]]) {
    const dir = mkdtempSync(path.join(os.tmpdir(), "yce-bundle-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    cpSync(WEBMAIL, dir, { recursive: true });
    editJson(path.join(dir, "source.json"), (s) => (s[key] = text));
    const made = JSON.parse(bundleOf(3, [dir, FEEDS]).toString("utf8"));
    assert.deepEqual(made.sources.map((s: { format: number }) => s.format), [15, 10], key);
  }
});

const editJson = (file: string, edit: (value: any) => void) => {
  const value = JSON.parse(readFileSync(file, "utf8"));
  edit(value);
  writeFileSync(file, JSON.stringify(value));
};

test("a source of a format higher than this version reads is skipped, by its id and format, and the rest is taken", () => {
  const made = JSON.parse(bundleOf(4, [WEBMAIL, FEEDS]).toString("utf8"));
  made.sources[0] = { id: "webmail", format: SOURCE_FORMAT + 1, pages: ["of a form only a later version knows"] };
  const bundle = checkPackages(parseBundle(Buffer.from(JSON.stringify(made))));
  assert.deepEqual(bundle.sources.map((s) => s.id), ["feeds"]);
  assert.deepEqual(bundle.skipped, [{ source: "webmail", why: `its package is of format ${SOURCE_FORMAT + 1}, and this engine reads format ${SOURCE_FORMAT}` }]);
  made.sources.push({ id: "webmail", format: SOURCE_FORMAT, files: base64Files(WEBMAIL) });
  assert.match(refusal(made) ?? "taken", /^it holds the source webmail twice$/, "a skipped one still has its id once");
});

test("a bundle of a format this version does not read is refused as newer, with its format, whatever else is in it; its withdrawals are still read", () => {
  const made = JSON.parse(bundleOf(4, [WEBMAIL], [{ source: "gmail", reason: "Gmail changed its pages." }]).toString("utf8"));
  assert.equal(made.format, BUNDLE_FORMAT, "the build writes the bundle's format");
  const later = { ...made, format: BUNDLE_FORMAT + 1, parts: ["of a form only a later version knows"], sources: "elsewhere" };
  const bytes = Buffer.from(JSON.stringify(later));
  assert.throws(() => parseBundle(bytes), (error) => error instanceof BundleNewer && error instanceof BundleRefused && error.format === BUNDLE_FORMAT + 1
    && error.message === `it is of format ${BUNDLE_FORMAT + 1}, and this engine reads format ${BUNDLE_FORMAT}`);
  assert.deepEqual(withdrawalsIn(bytes).withdrawn, [{ source: "gmail", reason: "Gmail changed its pages." }]);
});

test("a signature by a trusted key verifies; another key, a changed byte, or a file that is no signature does not", () => {
  const bytes = bundleOf(3, [WEBMAIL]);
  const signature = signBundle(bytes, gallery.privateKey);
  assert.match(signature.toString("utf8"), /^[A-Za-z0-9+/]{86}==\n$/);
  assert.ok(signedBy(bytes, signature, KEYS));
  assert.ok(signedBy(bytes, signature, [publicKeyOf(stranger.privateKey), ...KEYS]), "a list: an engine can trust two while the key changes");
  assert.equal(signerOf(bytes, signature, [publicKeyOf(stranger.privateKey), ...KEYS]), KEYS[0], "which of them made it");
  assert.equal(signerOf(bytes, signature, [publicKeyOf(stranger.privateKey)]), undefined);
  assert.equal(signedBy(bytes, signBundle(bytes, stranger.privateKey), KEYS), false);
  const changed = Buffer.from(bytes);
  changed[changed.indexOf("serial") + 9] = "4".charCodeAt(0);
  assert.equal(signedBy(changed, signature, KEYS), false);
  assert.equal(signedBy(bytes, Buffer.from("not base64!\n"), KEYS), false);
  assert.equal(signedBy(bytes, Buffer.from(`${Buffer.alloc(32).toString("base64")}\n`), KEYS), false, "base64 of the wrong length");
  assert.equal(signedBy(bytes, Buffer.alloc(2048, 0x41), KEYS), false, "larger than a signature file");
  assert.equal(signedBy(bytes, signature, ["not a key"]), false);
});

test("once a file of a key is taken, the keys listed before it are no longer trusted; a key not listed changes nothing", () => {
  const reserve = generateKeyPairSync("ed25519");
  const keys = [KEYS[0]!, publicKeyOf(reserve.privateKey)];
  const bytes = bundleOf(3, [WEBMAIL]);
  const leaked = signBundle(bytes, gallery.privateKey);
  assert.equal(signerOf(bytes, leaked, trustedKeys(keys, [])), KEYS[0], "nothing seen: both are trusted");
  assert.equal(signerOf(bytes, leaked, trustedKeys(keys, [KEYS[0]!])), KEYS[0]);
  assert.equal(signerOf(bytes, leaked, trustedKeys(keys, [KEYS[0]!, keys[1]!])), undefined, "the reserve was taken: the first key is refused");
  assert.equal(signerOf(bytes, signBundle(bytes, reserve.privateKey), trustedKeys(keys, [keys[1]!])), keys[1]);
  assert.deepEqual(trustedKeys(keys, [publicKeyOf(stranger.privateKey)]), keys, "a key of an earlier pair: a release that lists a new pair trusts both");
});

test("the gallery's keys are two, the current one and its reserve, each an Ed25519 public key", () => {
  assert.equal(GALLERY_KEYS.length, 2);
  assert.equal(new Set(GALLERY_KEYS).size, 2);
  for (const key of GALLERY_KEYS) assert.equal(Buffer.from(key, "base64url").length, 32, key);
  assert.equal(GALLERY_KEYS[0], "6Z5weDp-fwYtENXYCiIMKtZekIqGLKiyePtw8xdyEU0", "the key the gallery signs with now comes first");
});

test("a source whose package is not whole, does not load or is under another id is skipped with why; the rest is taken", () => {
  const webmail = base64Files(WEBMAIL);
  const broken = { ...webmail, "operations/inbox.list.json": Buffer.from(readFileSync(path.join(WEBMAIL, "operations/inbox.list.json"), "utf8").replace('"returns": "inbox"', '"returns": "items"')).toString("base64") };
  const cases: Array<[Record<string, unknown>, RegExp]> = [
    [{ id: "webmail", files: broken }, /^its package does not load: .*returns-names-a-result/],
    [{ id: "webmail", files: { ...webmail, "../../engine.db": "AAAA" } }, /^its package has a file at a path that is not allowed$/],
    [{ id: "webmail", files: { ...webmail, "source.json/x": "AAAA" } }, /^its package has a file at a path that is not allowed$/],
    [{ id: "webmail", files: { ...webmail, "source.json": "not base64!" } }, /^the file source.json of its package is not base64$/],
    [{ id: "webmail", files: Object.fromEntries(Array.from({ length: 501 }, (_, i) => [`f${i}`, "AAAA"])) }, /^its package has too many files$/],
    [{ id: "webmail", files: webmail, more: 1 }, /^it is not an id with its format and its files$/],
    [{ id: "webmail", files: "AAAA" }, /^it is not an id with its format and its files$/],
    [{ id: "webmail", files: base64Files(FEEDS) }, /^its package says its id is feeds$/],
  ];
  for (const [source, why] of cases) {
    const bytes = Buffer.from(JSON.stringify({ format: BUNDLE_FORMAT, serial: 2, madeAt: MADE, withdrawn: [], restored: [], sources: [{ id: "feeds", format: SOURCE_FORMAT, files: base64Files(FEEDS) }, { format: SOURCE_FORMAT, ...source }] }));
    const bundle = checkPackages(parseBundle(bytes));
    assert.deepEqual(bundle.sources.map((s) => s.id), ["feeds"], String(why));
    assert.equal(bundle.skipped.length, 1, String(why));
    assert.equal(bundle.skipped[0]!.source, "webmail");
    assert.match(bundle.skipped[0]!.why, why);
  }
  assert.throws(() => makeBundle({ serial: 1, madeAt: MADE, packages: [{ files: new Map() }], withdrawn: [] }), refused(/^a package does not load: /));
});

test("a bundle whose shape is wrong is refused whole, each with why", () => {
  const bundle = (over: { sources?: Array<Record<string, unknown>>; [key: string]: unknown }) =>
    ({ format: BUNDLE_FORMAT, serial: 2, madeAt: MADE, withdrawn: [], restored: [], ...over, sources: (over.sources ?? []).map((s) => ({ format: SOURCE_FORMAT, ...s })) });
  const cases: Array<[unknown, RegExp]> = [
    [bundle({ sources: [{ id: "feeds", files: base64Files(FEEDS) }, { id: "feeds", files: base64Files(FEEDS) }] }), /^it holds the source feeds twice$/],
    [bundle({ sources: [{ id: "Feeds!", files: {} }] }), /a source in it is not an id with its format and its files/],
    [bundle({ sources: [{ id: "feeds", format: undefined, files: base64Files(FEEDS) }] }), /a source in it is not an id with its format and its files/],
    [bundle({ sources: [{ id: "feeds", format: 0, files: base64Files(FEEDS) }] }), /a source in it is not an id with its format and its files/],
    [bundle({ withdrawn: [{ source: "feeds", reason: "two\nlines" }] }), /not an id with a reason of one line/],
    [bundle({ run: "this" }), /^it has a field this engine does not know, run$/],
    [bundle({ serial: 0 }), /its serial is not a whole number from 1/],
    [bundle({ format: undefined }), /^its format is not a whole number from 1$/],
    [bundle({ format: "1" }), /^its format is not a whole number from 1$/],
    [bundle({ madeAt: "26 November 2026" }), /its time made is not a UTC time/],
    [[], /^it is not a bundle$/],
  ];
  for (const [value, why] of cases) assert.match(refusal(value) ?? "taken", why, JSON.stringify(value).slice(0, 120));
  assert.throws(() => parseBundle(Buffer.from("{")), refused(/^it is not valid JSON$/));
  assert.throws(() => parseBundle(Buffer.alloc(32 * 1024 * 1024 + 1, 0x20)), refused(/^it is larger than 32 MB$/));
});

test("the withdrawn sources are read on their own, from a bundle refused or of a later form too; an entry not of its form is left out", () => {
  const made = JSON.parse(bundleOf(5, [FEEDS], [{ source: "gmail", reason: "Gmail changed its pages." }]).toString("utf8"));
  made.withdrawn.push({ source: "Not an id", reason: "x" }, { source: "x", reason: "two\nlines" }, "feeds");
  made.later = "a field this version does not know";
  assert.match(refusal(made) ?? "taken", /a field this engine does not know/);
  assert.deepEqual(withdrawalsIn(Buffer.from(JSON.stringify(made))), { serial: 5, withdrawn: [{ source: "gmail", reason: "Gmail changed its pages." }], restored: [] });
  assert.deepEqual(withdrawalsIn(Buffer.from(JSON.stringify({ ...made, serial: "five" }))).serial, undefined);
  assert.deepEqual(withdrawalsIn(Buffer.from("{")), { serial: undefined, withdrawn: [], restored: [] });
  assert.deepEqual(withdrawalsIn(Buffer.from("[]")), { serial: undefined, withdrawn: [], restored: [] });
});

test("a bundle restores sources beside those it withdraws, read back and on their own; a source on both lists refuses it, and is on neither when read on its own", () => {
  const bytes = makeBundle({ serial: 6, madeAt: MADE, packages: [{ files: packageFiles(FEEDS) }], withdrawn: [{ source: "x", reason: "Its pages changed." }], restored: [{ source: "gmail", reason: " Its new version is here. " }] });
  const bundle = parseBundle(bytes);
  assert.deepEqual([bundle.withdrawn, bundle.restored], [[{ source: "x", reason: "Its pages changed." }], [{ source: "gmail", reason: "Its new version is here." }]]);
  assert.deepEqual(withdrawalsIn(bytes), { serial: 6, withdrawn: [{ source: "x", reason: "Its pages changed." }], restored: [{ source: "gmail", reason: "Its new version is here." }] });
  assert.deepEqual(JSON.parse(makeBundle({ serial: 1, madeAt: MADE, packages: [], withdrawn: [] }).toString("utf8")).restored, [], "always written");
  const made = JSON.parse(bytes.toString("utf8"));
  made.restored.push({ source: "x", reason: "Back." }, { source: "Not an id", reason: "x" });
  assert.match(refusal(made) ?? "taken", /a restored source in it is not an id with a reason of one line/);
  made.restored.pop();
  assert.match(refusal(made) ?? "taken", /^it withdraws and restores the source x$/);
  assert.deepEqual(withdrawalsIn(Buffer.from(JSON.stringify(made))), { serial: 6, withdrawn: [], restored: [{ source: "gmail", reason: "Its new version is here." }] });
  assert.match(refusal({ ...made, restored: undefined }) ?? "taken", /its list of restored sources is not a list/);
});

test("the tool, by the package's name, builds a bundle from a folder of packages and signs it; one the loader refuses is not signed", (t) => {
  const dir = folder(t);
  const key = path.join(dir, "gallery-key.pem");
  writeFileSync(key, gallery.privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
  const packages = path.join(dir, "packages");
  cpSync(FEEDS, path.join(packages, "feeds"), { recursive: true });
  cpSync(WEBMAIL, path.join(packages, "webmail"), { recursive: true });
  cpSync(FEEDS, path.join(packages, ".hidden"), { recursive: true });
  const withdrawn = path.join(dir, "withdrawn.json");
  writeFileSync(withdrawn, JSON.stringify([{ source: "gmail", reason: "Gmail changed its pages." }]));
  const restored = path.join(dir, "restored.json");
  writeFileSync(restored, JSON.stringify([{ source: "x", reason: "Its new version is here." }]));
  const out = path.join(dir, "out");
  const toolFile = fileURLToPath(import.meta.resolve("@yourcanvas/protocol/bundle/tool"));
  assert.equal(path.relative(root, toolFile), path.join("dist", "bundle-tool.js"));
  const tool = (...args: string[]) => spawnSync(process.execPath, [toolFile, ...args], { encoding: "utf8" });

  const made = tool("make", "--packages", packages, "--key", key, "--serial", "7", "--withdrawn", withdrawn, "--restored", restored, "--out", out);
  assert.equal(made.status, 0, made.stderr);
  const bytes = readFileSync(path.join(out, "sources-bundle.json"));
  const bundle = parseBundle(bytes);
  assert.deepEqual([bundle.serial, bundle.sources.map((s) => s.id), bundle.withdrawn, bundle.restored], [7, ["feeds", "webmail"], [{ source: "gmail", reason: "Gmail changed its pages." }], [{ source: "x", reason: "Its new version is here." }]]);
  const printed = execFileSync(process.execPath, [toolFile, "public-key", "--key", key], { encoding: "utf8" }).trim();
  assert.deepEqual([printed], KEYS);
  assert.ok(signedBy(bytes, readFileSync(path.join(out, "sources-bundle.sig")), [printed]));
  assert.ok(!made.stdout.includes(readFileSync(key, "utf8").split("\n")[1]!), "the key is never printed");

  const file = path.join(packages, "webmail", "operations", "inbox.list.json");
  writeFileSync(file, readFileSync(file, "utf8").replace('"returns": "inbox"', '"returns": "items"'));
  const refused = tool("make", "--packages", packages, "--key", key, "--serial", "8", "--withdrawn", withdrawn, "--restored", restored, "--out", path.join(dir, "out-2"));
  assert.equal(refused.status, 2);
  assert.match(refused.stderr, /returns-names-a-result/);
  assert.throws(() => readFileSync(path.join(dir, "out-2", "sources-bundle.sig")));
  assert.equal(tool("make", "--packages", packages, "--serial", "8", "--withdrawn", withdrawn, "--restored", restored, "--out", dir).status, 2, "no key");
  const none = tool("make", "--packages", packages, "--key", key, "--serial", "8", "--restored", restored, "--out", path.join(dir, "out-3"));
  assert.equal(none.status, 2, "no file of withdrawn sources");
  assert.match(none.stderr, /--withdrawn <file>/);
  const index = path.join(out, "index.json");
  writeFileSync(index, `${JSON.stringify({ format: 1, serial: 7, widgets: [], sources: [] })}\n`);
  const signedIndex = tool("sign-index", "--index", index, "--key", key);
  assert.equal(signedIndex.status, 0, signedIndex.stderr);
  assert.equal(signerOf(readFileSync(index), readFileSync(path.join(out, INDEX_SIGNATURE_FILE)), KEYS), KEYS[0], "the list of widgets, signed with the same key, beside it");
  writeFileSync(index, `${JSON.stringify({ format: 1, widgets: [], sources: [] })}\n`);
  assert.match(tool("sign-index", "--index", index, "--key", key).stderr, /says no serial/);
  const noRestored = tool("make", "--packages", packages, "--key", key, "--serial", "8", "--withdrawn", withdrawn, "--out", path.join(dir, "out-3"));
  assert.equal(noRestored.status, 2, "no file of restored sources");
  assert.match(noRestored.stderr, /--restored <file>/);
});

test("a list read pages when it has more and its limit is an input field with a maximum: that field, its most and one page (W-PAGE)", () => {
  const more = { next: "button.older", key: "id" };
  const input = (field: Record<string, unknown>) => ({ type: "object", properties: { limit: { type: "integer", minimum: 1, ...field } } });
  assert.deepEqual(pagesOf({ more, limit: "{input.limit}", input: input({ maximum: 500, default: 50 }) }), { input: "limit", most: 500, step: 50, key: "id" }, "Gmail");
  assert.deepEqual(pagesOf({ more, limit: "{input.limit}", input: input({ maximum: 100 }) }), { input: "limit", most: 100, step: 25, key: "id" }, "Reddit and X: no default, a page of 25");
  assert.deepEqual(pagesOf({ more, limit: "{input.limit}", input: input({ maximum: 30, default: 25 }) }), { input: "limit", most: 30, step: 25, key: "id" });
  assert.deepEqual(pagesOf({ more, limit: "{input.limit}", input: input({ maximum: 2000 }) }), { input: "limit", most: 500, step: 25, key: "id" }, "never past 500");
  assert.equal(pagesOf({ more, limit: 20, input: input({ maximum: 500 }) }), undefined, "a fixed limit");
  assert.equal(pagesOf({ limit: "{input.limit}", input: input({ maximum: 500 }) }), undefined, "no more");
  assert.equal(pagesOf({ more, limit: "{input.limit}", input: input({}) }), undefined, "no maximum");
  assert.equal(pagesOf({ more, limit: "{input.count}", input: input({ maximum: 500 }) }), undefined, "a field the input does not have");
});
