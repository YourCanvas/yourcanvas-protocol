import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { FormatError, loadPackage } from "../src/format/load.ts";
import { secretSettings } from "../src/format/rules.ts";
import { sourceFormatOf } from "../src/bundle.ts";
import { address, cutDecimals, days, isTimeZone } from "../src/format/templates.ts";

const root = path.resolve(import.meta.dirname, "..");
const weather = path.join(root, "test/fixtures/sources/weather");
const feeds = path.join(root, "test/fixtures/sources/feeds");
const webmail = path.join(root, "test/fixtures/catalogue/webmail");
const energy = path.join(root, "test/fixtures/sources/energy-prices");

type Json = any;
function edited(t: TestContext, from: string, edits: Record<string, (file: Json) => void>): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yce-open-format-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(from, dir, { recursive: true });
  for (const [name, edit] of Object.entries(edits)) {
    const file = path.join(dir, name);
    const value = JSON.parse(readFileSync(file, "utf8"));
    edit(value);
    writeFileSync(file, JSON.stringify(value, null, 2));
  }
  return dir;
}

function refused(t: TestContext, from: string, edits: Record<string, (file: Json) => void>): FormatError {
  try {
    loadPackage(edited(t, from, edits));
  } catch (error) {
    if (error instanceof FormatError) return error;
    throw error;
  }
  assert.fail("the package was accepted");
}

const now = "operations/forecast.now.json";
const hours = "operations/electricity.hours.json";
const items = "operations/items.list.json";

test("the weather and feeds packages load as open sources", () => {
  const w = loadPackage(weather);
  assert.equal(w.kind, "open");
  assert.deepEqual(w.operations.map((o) => o.id), ["forecast.hours", "forecast.now", "sun.today"]);
  assert.ok(w.operations.every((o) => o.manifest.effect === "read" && o.manifest.sends.includes("api.met.no")));
  const f = loadPackage(feeds);
  assert.equal(f.kind, "open");
  assert.equal(f.settingsProblem({ feed: "https://news.example.test/feed.rss?lang=nl" }), undefined);
  assert.equal(loadPackage(webmail).kind, "signed-in");
});

test("MET Norway's contact is in one package field", () => {
  const w = loadPackage(weather);
  assert.ok(w.kind === "open");
  assert.equal(w.source.contact, "https://yourcanvas.ai");
  assert.deepEqual(w.source.credit, { text: "Data from MET Norway", licence: "https://api.met.no/doc/License" });
});

test("a feed is a whole https address the person gives; anything else is refused", () => {
  const f = loadPackage(feeds);
  for (const feed of ["http://news.example.test/feed.rss", "https://anna:geheim@news.example.test/feed", "https://news.example.test/feed#top", "feed.rss"]) {
    assert.match(f.settingsProblem({ feed }) ?? "", /whole https address/, String(feed));
  }
  assert.match(f.settingsProblem({}) ?? "", /settings do not fit/);
});

test("a secret setting is a whole address the person gives, which the package marks writeOnly (source format 4)", (t) => {
  const f = loadPackage(edited(t, feeds, { "source.json": (s) => (s.settings.properties.feed.writeOnly = true) }));
  assert.deepEqual(secretSettings(f.source), ["feed"]);
  assert.equal(f.settingsProblem({ feed: "https://calendar.example.test/private-4f9a/basic.ics" }), undefined);
  assert.deepEqual(secretSettings(loadPackage(feeds).source), []);
});

const broken: Array<[rule: string, what: string, from: string, edits: Record<string, (file: Json) => void>]> = [
  ["schema", "an open source with a plain-http origin", weather, { "source.json": (s) => (s.operationOrigins = ["http://api.met.no"]) }],
  ["schema", "an open source with an origin whose host ends in a dot", weather, { "source.json": (s) => (s.operationOrigins = ["https://api.met.no."]) }],
  ["schema", "an open source with a sign-in", weather, { "source.json": (s) => (s.login = { url: "https://api.met.no/" }) }],
  ["schema", "an open source with an action", weather, { [now]: (o) => (o.effect = "action") }],
  ["schema", "an open read without its sends", weather, { [now]: (o) => delete o.sends }],
  ["schema", "an open read that opens a page", weather, { [now]: (o) => (o.steps[0] = { goto: "/" }) }],
  ["schema", "an open read with a third step", weather, { [now]: (o) => o.steps.push({ fetch: "/x", body: "json" }) }],
  ["schema", "an open read's field with a css selector", weather, { [now]: (o) => (o.steps[1].extract.at = { css: "time" }) }],
  ["schema", "a credit without its licence", weather, { "source.json": (s) => (s.credit = { text: "Data from MET Norway" }) }],
  ["schema", "a contact that is no address", weather, { "source.json": (s) => (s.contact = "call us\r\nX-Evil: 1") }],
  ["schema", "decimals on a template that is no single input", weather, { [now]: (o) => (o.steps[0].query.lat = { value: "lat={input.lat}", decimals: 4 }) }],
  ["schema", "decimals on a field that is no number", weather, { [now]: (o) => (o.steps[1].extract.at.decimals = 2) }],
  ["schema", "divide on a field that is no number", weather, { [now]: (o) => (o.steps[1].extract.at.divide = 100) }],
  ["schema", "divide by zero", weather, { [now]: (o) => (o.steps[1].extract.temperature.divide = 0) }],
  ["schema", "a body that is neither JSON, a feed nor a page", feeds, { [items]: (o) => (o.steps[0].body = "html") }],
  ["fetch-time-zone", "a time zone that is an offset", energy, { [hours]: (o) => (o.steps[0].timeZone = "+01:00") }],
  ["fetch-time-zone", "a time zone the engine does not know", energy, { [hours]: (o) => (o.steps[0].timeZone = "Europe/Atlantis") }],
  ["fetch-time-zone", "an alias Intl takes and Temporal does not (PST)", energy, { [hours]: (o) => (o.steps[0].timeZone = "PST") }],
  ["fetch-time-zone", "a time zone on a fetch that names no day", weather, { [now]: (o) => (o.steps[0].timeZone = "Europe/Oslo") }],
  ["schema", "a time zone that is no text", energy, { [hours]: (o) => (o.steps[0].timeZone = 1) }],
  ["fetch-on-origins", "a whole fetch address off the origins", weather, { [now]: (o) => (o.steps[0].fetch = "https://api.example.test/forecast") }],
  ["setting-whole-address", "a feed's address with a path after it", feeds, { [items]: (o) => (o.steps[0].fetch = "{settings.feed}/more") }],
  ["setting-whole-address", "a feed's address inside a query", feeds, { [items]: (o) => (o.steps[0].query = { u: "{settings.feed}" }) }],
  ["setting-whole-address", "a whole-address setting in a source with sign-in", webmail, {
    "source.json": (s) => (s.settings.properties.feed = { type: "string", format: "address" }),
  }],
  ["every-template-resolves", "an open read that names no input", weather, { [now]: (o) => (o.steps[0].query.lat.value = "{input.latitude}") }],
  ["returns-names-a-result", "returns that names nothing", weather, { [now]: (o) => (o.returns = "other") }],
  ["list-fields-on-a-list", "a limit on a read that is no list", weather, { [now]: (o) => (o.limit = 5) }],
  ["id-is-file-name", "an id that is not its file's name", weather, { [now]: (o) => (o.id = "forecast.later") }],
  ["picture-in-a-read", "an open picture without default null", feeds, { [items]: (o) => (o.steps[1].extract.items.each.image = { path: "image", type: "picture" }) }],
  ["secret-is-address", "a secret setting that is no whole address", feeds, {
    "source.json": (s) => (s.settings.properties.token = { type: "string", writeOnly: true }),
  }],
  ["secret-is-address", "a secret whole-origin setting in a source with sign-in", webmail, {
    "source.json": (s) => (s.settings.properties.server.writeOnly = true),
  }],
  ["schema", "a picture origin that is no https origin", weather, { "source.json": (s) => (s.pictureOrigins = ["http://upload.example.test"]) }],
];

for (const [rule, what, from, edits] of broken) {
  test(`${rule}: ${what} is refused by name`, (t) => {
    assert.equal(refused(t, from, edits).rule, rule);
  });
}

test("a number is cut, not rounded, to its decimals, without trailing zeros", () => {
  assert.equal(cutDecimals(52.367891, 4), "52.3678");
  assert.equal(cutDecimals(52.3676, 4), "52.3676", "the decimal the person wrote stays");
  assert.equal(cutDecimals(4.89999999, 4), "4.8999");
  assert.equal(cutDecimals(-0.00001, 4), "0");
  assert.equal(cutDecimals(-33.92584, 4), "-33.9258");
  assert.equal(cutDecimals(5.1, 4), "5.1");
  assert.equal(cutDecimals(10, 4), "10");
});

test("a fetch address puts the cut coordinates in its query, and a feed's address as it is", () => {
  const w = loadPackage(weather);
  assert.equal(w.kind, "open");
  const step = w.operations.find((o) => o.id === "forecast.now")!.manifest.steps[0] as Json;
  assert.equal(
    address({ goto: step.fetch, query: step.query }, { input: { lat: 52.367891, lon: 4.904138 }, settings: {} }, ["https://api.met.no"]),
    "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=52.3678&lon=4.9041",
  );
  const feed = "https://news.example.test/rss/stad.xml?lang=nl&x=a%20b";
  assert.equal(address({ goto: "{settings.feed}" }, { input: {}, settings: { feed } }, ["https://news.example.test"]), feed);
});

test("a path may hold a colon, as SDMX-JSON keys its series (\"0:0:0:0:0\")", (t) => {
  const pkg = loadPackage(edited(t, weather, { [now]: (o) => (o.steps[1].extract.at = { path: "dataSets.0.series.0:0:0:0:0.observations.0.0", type: "number" }) }));
  assert.equal(pkg.kind, "open");
  const field = (pkg.operations.find((o) => o.id === "forecast.now")!.manifest.steps[1] as Json).extract.at;
  assert.deepEqual(field, { path: "dataSets.0.series.0:0:0:0:0.observations.0.0", type: "number" });
});

test("a fetch address may hold today's date, or one some days on, in the engine's time zone", () => {
  const at = Date.parse("2026-11-25T23:30:00Z");
  const step = { goto: "/feed/{days.0.year}/{days.0.month}/{days.0.day}", query: { from: "{days.0.start}", till: "{days.1.end}", on: "{days.7.date}" } };
  assert.equal(
    address(step, { input: {}, settings: {}, days: days(at, "Europe/Amsterdam") }, ["https://x.test"]),
    "https://x.test/feed/2026/11/26?from=2026-11-25T23%3A00%3A00.000Z&till=2026-11-27T22%3A59%3A59.999Z&on=2026-12-03",
  );
  assert.equal(
    address(step, { input: {}, settings: {}, days: days(at, "UTC") }, ["https://x.test"]),
    "https://x.test/feed/2026/11/25?from=2026-11-25T00%3A00%3A00.000Z&till=2026-11-26T23%3A59%3A59.999Z&on=2026-12-02",
  );
  const summer = days(Date.parse("2026-07-01T12:00:00Z"), "Europe/Amsterdam");
  assert.deepEqual(summer["0"], { date: "2026-07-01", year: "2026", month: "07", day: "01", start: "2026-06-30T22:00:00.000Z", end: "2026-07-01T21:59:59.999Z" });
});

const dated: Array<[rule: string, what: string, template: string]> = [
  ["every-template-resolves", "a day further than a week", "/feed/{days.8.date}"],
  ["every-template-resolves", "a day before today", "/feed/{days.-1.date}"],
  ["every-template-resolves", "a day written with a leading zero, which no day is called", "/feed/{days.00.date}"],
  ["every-template-resolves", "a form of a date there is not", "/feed/{days.0.week}"],
  ["every-template-resolves", "a day without its form", "/feed/{days.0}"],
];
for (const [rule, what, template] of dated) {
  test(`${rule}: ${what} in a fetch address is refused by name`, (t) => {
    assert.equal(refused(t, weather, { [now]: (o) => (o.steps[0].fetch = template) }).rule, rule);
  });
}

test("a date in a fetch address loads, in the address and in its query", (t) => {
  assert.doesNotThrow(() => loadPackage(edited(t, weather, { [now]: (o) => {
    o.steps[0].fetch = "/feed/{days.0.year}/{days.0.month}/{days.0.day}";
    o.steps[0].query.from = "{days.1.start}";
  } })));
});

test("a fetch counts the days of its own time zone: Nord Pool's in CET, wherever the home is (source format 10)", (t) => {
  const dir = edited(t, energy, { [hours]: (o) => (o.steps[0].timeZone = "CET") });
  const pkg = loadPackage(dir);
  assert.equal(sourceFormatOf(pkg), 10);
  for (const zone of ["Europe/Amsterdam", "UTC", "America/Argentina/Buenos_Aires", "Etc/GMT-1"]) {
    assert.equal(loadPackage(edited(t, energy, { [hours]: (o) => (o.steps[0].timeZone = zone) })).kind, "open", zone);
  }
  const at = Date.parse("2026-12-07T04:30:00Z");
  assert.equal(days(at, "America/New_York")["0"]!.date, "2026-12-06");
  assert.equal(days(at, "CET")["0"]!.date, "2026-12-07");
  assert.equal(days(at, "CET")["0"]!.start, "2026-12-06T23:00:00.000Z");
});

test("pacing without minIntervalMs is source format 16, which 0.1.109's readers refuse; with it the package stays older", (t) => {
  assert.equal(sourceFormatOf(loadPackage(edited(t, weather, { "source.json": (s) => (s.pacing = { minRefetchMs: 600000 }) }))), 16);
  assert.ok(sourceFormatOf(loadPackage(edited(t, weather, { "source.json": (s) => (s.pacing = { minIntervalMs: 1000, minRefetchMs: 600000 }) }))) < 16);
  assert.ok(sourceFormatOf(loadPackage(edited(t, weather, { "source.json": (s) => delete s.pacing }))) < 16);
});

test("isTimeZone takes IANA names only, the one check for a person's or a task's zone", () => {
  for (const zone of ["Europe/Amsterdam", "America/New_York", "UTC", "CET", "America/Argentina/Buenos_Aires"]) assert.equal(isTimeZone(zone), true, zone);
  for (const zone of ["PST", "+01:00", "UTC+1", "", "Europe/Nowhere", "Europe/Amsterdam/"]) assert.equal(isTimeZone(zone), false, zone);
});
