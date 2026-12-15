import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { FormatError, loadPackage } from "../src/format/load.ts";
import { ASKED_LANGUAGE, nameIn, operationIn, settingsIn, sourceTextIn, wordsChain } from "../src/format/words.ts";

const root = path.resolve(import.meta.dirname, "..");
const feeds = path.join(root, "test/fixtures/sources/feeds");
const webmail = path.join(root, "test/fixtures/catalogue/webmail");

const DUTCH = {
  name: "Nieuwsfeeds",
  settings: { feed: { description: "Het adres van de feed." } },
  operations: { "items.list": { title: "Het nieuwste", sends: "De engine vraagt de feed op bij de site zelf." } },
};

function copy(t: TestContext, from: string, files: Record<string, unknown>): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yce-words-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(from, dir, { recursive: true });
  for (const [name, value] of Object.entries(files)) {
    if (value === undefined) rmSync(path.join(dir, name));
    else writeFileSync(path.join(dir, name), typeof value === "string" ? value : JSON.stringify(value, null, 2));
  }
  return dir;
}

test("a words file changes no operation's digest, in the test sources too", (t) => {
  const digests = (dir: string) => Object.fromEntries(loadPackage(dir).operations.map((o) => [o.id, o.digest]));
  const before = digests(feeds);
  assert.deepEqual(digests(copy(t, feeds, { "words.nl.json": DUTCH })), before, "adding one");
  assert.deepEqual(digests(copy(t, feeds, { "words.nl.json": { ...DUTCH, name: "Anders" } })), before, "changing one");
  for (const id of readdirSync(path.join(root, "test/fixtures/sources"))) {
    const dir = path.join(root, "test/fixtures/sources", id);
    const words = Object.fromEntries(readdirSync(dir).filter((f) => f.startsWith("words.")).map((f) => [f, undefined]));
    assert.deepEqual(digests(copy(t, dir, words)), digests(dir), id);
  }
});

function refused(t: TestContext, from: string, file: string, value: unknown): FormatError {
  try {
    loadPackage(copy(t, from, { [file]: value }));
  } catch (error) {
    if (error instanceof FormatError) return error;
    throw error;
  }
  assert.fail("the package was accepted");
}

test("a words file is refused for a key the English lacks, a text too long, or a tag that is not another language", (t) => {
  const cases: Array<[rule: string, what: string, from: string, file: string, value: unknown]> = [
    ["words-match-english", "an operation the source has not", feeds, "words.nl.json", { operations: { "items.all": { title: "Alles", sends: "Niets." } } }],
    ["words-match-english", "a setting the source has not", feeds, "words.nl.json", { settings: { address: { description: "Adres." } } }],
    ["words-match-english", "a setting's title the English setting has not", feeds, "words.nl.json", { settings: { feed: { title: "Feed" } } }],
    ["words-match-english", "sends on a read with sign-in, which has none", webmail, "words.nl.json", { operations: { "inbox.list": { title: "Inbox", sends: "Niets." } } }],
    ["words-match-english", "an open read's title without its sends", feeds, "words.nl.json", { operations: { "items.list": { title: "Het nieuwste" } } }],
    ["schema", "a description of an operation, the model's", feeds, "words.nl.json", { operations: { "items.list": { title: "T", sends: "S", description: "D" } } }],
    ["words-match-english", "an about the source has not", feeds, "words.nl.json", { about: "Nieuws uit elke feed." }],
    ["words-match-english", "a via the source has not", webmail, "words.nl.json", { via: "de website" }],
    ["schema", "an about longer than an English about may be", feeds, "words.nl.json", { about: "x".repeat(201) }],
    ["schema", "the credit, which stays as the service wrote it", feeds, "words.nl.json", { credit: { text: "Van" } }],
    ["schema", "a title longer than an English title may be", webmail, "words.nl.json", { operations: { "inbox.list": { title: "x".repeat(101) } } }],
    ["schema", "a name longer than an English name may be", feeds, "words.nl.json", { name: "x".repeat(61) }],
    ["schema", "sends longer than English sends may be", feeds, "words.nl.json", { operations: { "items.list": { title: "T", sends: "x".repeat(501) } } }],
    ["json", "a file that is not JSON", feeds, "words.nl.json", "{"],
    ["words-tag", "English, which the package itself is", webmail, "words.en.json", { name: "Feeds" }],
    ["words-tag", "a tag in capitals", webmail, "words.NL.json", { name: "Feeds" }],
    ["words-tag", "a language's name instead of its tag", webmail, "words.dutch.json", { name: "Feeds" }],
    ["words-tag", "a region in small letters", webmail, "words.pt-br.json", { name: "Feeds" }],
  ];
  for (const [rule, what, from, file, value] of cases) assert.equal(refused(t, from, file, value).rule, rule, what);
  assert.match(refused(t, feeds, "words.nl.json", { operations: { "items.all": { title: "Alles", sends: "Niets." } } }).message, /^words\.nl\.json: operations\.items\.all: /);
});

test("an English title, name or sends over its length is refused too: the words have the English limits", (t) => {
  const edit = (file: string, change: (value: any) => void) => {
    const value = JSON.parse(readFileSync(path.join(feeds, file), "utf8"));
    change(value);
    return value;
  };
  for (const [file, change] of [
    ["source.json", (s: any) => (s.name = "x".repeat(61))],
    ["operations/items.list.json", (o: any) => (o.title = "x".repeat(101))],
    ["operations/items.list.json", (o: any) => (o.sends = "x".repeat(501))],
  ] as const) {
    assert.equal(refused(t, feeds, file, edit(file, change)).rule, "schema", file);
  }
});

test("the words in a language: the exact tag, then its shorter forms, then English; each text from the first that has it", (t) => {
  const { name: _, ...brand } = DUTCH;
  const source = JSON.parse(readFileSync(path.join(feeds, "source.json"), "utf8"));
  source.settings.properties.feed.title = "Feed address";
  const pkg = loadPackage(copy(t, feeds, {
    "words.nl.json": brand,
    "words.pt.json": { name: "Feeds em português", operations: { "items.list": { title: "Os mais novos", sends: "O motor pede o feed ao site." } } },
    "words.pt-BR.json": { name: "Feeds no Brasil" },
    "words.nl-BE.json": { name: "Feeds in België", settings: { feed: { title: "Feedadres" } } },
    "source.json": source,
  }));
  const listed = (language: string | undefined) => {
    const chain = wordsChain(pkg.words, language);
    return { chain, name: nameIn(chain, pkg.source.name), settings: settingsIn(chain, pkg.source.settings!) as any, op: operationIn(chain, "items.list") };
  };

  const belgian = listed("nl-BE");
  assert.deepEqual(belgian.chain.map((c) => c.tag), ["nl-BE", "nl"]);
  assert.equal(belgian.name, "Feeds in België");
  assert.deepEqual([belgian.settings.properties.feed.title, belgian.settings.properties.feed.description], ["Feedadres", "Het adres van de feed."]);
  assert.equal(belgian.settings.properties.feed.format, "address", "only the texts change");
  assert.deepEqual(belgian.op, { tag: "nl", title: "Het nieuwste", sends: "De engine vraagt de feed op bij de site zelf." });
  assert.equal(listed("NL-nl").op?.tag, "nl", "a tag in any case");

  const brazil = listed("pt-BR");
  assert.equal(brazil.name, "Feeds no Brasil");
  assert.equal(brazil.op?.title, "Os mais novos", "the operation from pt, which pt-BR leaves out");

  for (const language of ["de", undefined]) {
    const other = listed(language);
    assert.deepEqual(other.chain, []);
    assert.equal(other.name, "Feeds");
    assert.equal(other.settings, pkg.source.settings, "the English, as it is");
    assert.equal(other.op, undefined);
  }
});

test("a language a client may ask for is a tag in any case; anything else is not one", () => {
  for (const good of ["nl", "nl-NL", "en-us", "zh-Hant-TW"]) assert.match(good, ASKED_LANGUAGE, good);
  for (const bad of ["", "dutch-language-please-x", "nl_NL", "n"]) assert.doesNotMatch(bad, ASKED_LANGUAGE, bad);
});

test("a source's about and via: in its words where the English has them, in the language asked, else English", (t) => {
  const english = { about: "News and posts from any site's RSS or Atom feed.", via: "RSS or Atom" };
  const dir = copy(t, feeds, {});
  const source = JSON.parse(readFileSync(path.join(dir, "source.json"), "utf8"));
  writeFileSync(path.join(dir, "source.json"), JSON.stringify({ ...source, ...english }, null, 2));
  writeFileSync(path.join(dir, "words.nl.json"), JSON.stringify({ ...DUTCH, about: "Nieuws en berichten uit elke RSS- of Atom-feed.", via: "RSS of Atom" }, null, 2));
  const pkg = loadPackage(dir);
  assert.equal(pkg.source.about, english.about);
  const nl = wordsChain(pkg.words, "nl-NL");
  assert.equal(sourceTextIn(nl, "about", pkg.source.about), "Nieuws en berichten uit elke RSS- of Atom-feed.");
  assert.equal(sourceTextIn(nl, "via", pkg.source.via), "RSS of Atom");
  assert.equal(sourceTextIn(wordsChain(pkg.words, "de"), "via", pkg.source.via), "RSS or Atom");
  assert.equal(sourceTextIn(nl, "about", undefined), undefined, "none when the source has none");
  assert.throws(() => loadPackage(copy(t, feeds, { "source.json": { ...source, about: "x".repeat(201) } })), /schema/);
  assert.throws(() => loadPackage(copy(t, feeds, { "source.json": { ...source, via: "" } })), /schema/);
});
