import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Plain } from "../src/widget/errors.ts";
import { catalogFrom, stepsAgainst, unfitInput } from "../src/widget/steps.ts";
import { MAX_ACTIONS, MAX_CALLS, MAX_EACH, MAX_STEPS, parseTask, TASK_SCHEMA, type Step, type Task } from "../src/widget/tasks.ts";
import { conditionWords } from "../src/widget/values.ts";
import { parseTile, resolveTile, withSettings, PHOTOS, TONES, UNITS } from "../src/widget/tiles.ts";
import { resolveSettings } from "../src/widget/settings.ts";
import { eleventh, laterThan, widgetFormatOf } from "../src/widget/format.ts";
import { BLOCKS, KINDS, ROLES, SYMBOLS } from "../src/widget/blocks.ts";
import { FORMAT, literalTexts, parseWidget, shortestGap, WIDGET_RULES, WIDGET_SCHEMA, widgetAgainst, widgetTask, type CatalogueEntry, type ReadStep } from "../src/widget/widgets.ts";

const NOW = Date.parse("2026-11-22T08:13:42Z");

const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const list = (item: Record<string, unknown>) => ({ type: "array", items: object(item) });
const op = (source: string, id: string, title: string, input: object, output: object, effect = "read") =>
  ({ source, id, title, description: title, effect, digest: `digest-${source}-${id}`, input, output, on: [] });
const OPERATIONS: Array<Record<string, any>> = [
  op("weather", "forecast.now", "The weather now",
    object({ lat: { type: "number", minimum: -90, maximum: 90 }, lon: { type: "number", minimum: -180, maximum: 180 } }),
    object({ at: { type: "string" }, temperature: { type: "number" }, humidity: { type: "number" } })),
  op("places", "place.lookup", "Look up a place", object({ name: { type: "string", minLength: 1 } }), object({ places: list({ name: { type: "string" } }) })),
  op("gmail", "inbox.list", "List inbox", object({}), object({ items: list({ id: { type: "string" }, subject: { type: "string" }, unread: { type: "boolean" } }) })),
  op("gmail", "mail.send", "Send a mail", object({ to: { type: "string" } }), object({}), "action"),
  op("feeds", "items.list", "The newest items", object({ limit: { type: "integer", minimum: 1, maximum: 50 } }, []), object({ items: list({ title: { type: "string" }, published: { type: ["string", "null"] } }) })),
  op("reddit", "feed.list", "List a feed",
    object({ subreddit: { type: "string", pattern: "^[A-Za-z0-9_]{2,21}$" }, sort: { enum: ["hot", "new", "top", "rising"] }, limit: { type: "integer", minimum: 1, maximum: 100 } }, ["limit"]),
    object({ items: list({ title: { type: "string" }, score: { type: ["number", "null"] } }) })),
  op("x", "home.list", "List your timeline", object({ limit: { type: "integer", minimum: 1, maximum: 100 } }), object({ items: list({ text: { type: "string" }, name: { type: "string" } }) })),
];

const FILES = path.join(import.meta.dirname, "fixtures/widgets");
const WIDGETS: Record<string, any> = Object.fromEntries(readdirSync(FILES).filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(path.join(FILES, f), "utf8"))).map((w) => [w.id, w]));
const copy = (id: string): any => structuredClone(WIDGETS[id]);

const FEED = "https://nos.nl/feeds/nieuws.xml";
const ACCOUNTS = {
  weather: { id: "acc-weather", source: "weather", name: "Weather", settings: {}, addedAt: "2026-11-20T10:00:00.000Z" },
  gmail: { id: "acc-gmail", source: "gmail", name: "anna@example.com", settings: {}, addedAt: "2026-11-20T10:00:00.000Z" },
  feeds: { id: "acc-feed", source: "feeds", name: "nos.nl", settings: { feed: FEED }, addedAt: "2026-11-20T10:00:00.000Z" },
  reddit: { id: "acc-reddit", source: "reddit", name: "u/anna", settings: {}, addedAt: "2026-11-20T10:00:00.000Z" },
  x: { id: "acc-x", source: "x", name: "@anna", settings: {}, addedAt: "2026-11-20T10:00:00.000Z" },
};
const UTRECHT = { name: "Utrecht", region: "Utrecht", country: "Nederland", latitude: 52.0908, longitude: 5.1222 };

const check = (widget: unknown, operations: unknown = OPERATIONS, catalogue?: CatalogueEntry[]) => widgetAgainst(parseWidget(widget, NOW), operations, NOW, catalogue);
function refusal(work: () => unknown): string {
  try {
    work();
  } catch (error) {
    if (!(error instanceof Plain)) throw error;
    assert.equal(error.kind, "invalid", error.message);
    return error.message;
  }
  assert.fail("it was accepted");
}
const no = (widget: unknown, operations?: unknown, catalogue?: CatalogueEntry[]) => refusal(() => check(widget, operations, catalogue));
const changed = (id: string, change: (w: any) => void) => {
  const w = copy(id);
  change(w);
  return w;
};

test("the tests' widget files pass the check, each with what is derived from it", () => {
  const derived = ["weather", "inbox", "news", "subreddit", "timeline"].map((id) => check(WIDGETS[id]));
  assert.deepEqual(derived.map((d) => [d.id, d.version, d.sources.map((s) => s.id), d.reads.map((r) => `${r.source} ${r.operation}`), d.often, d.ai]), [
    ["weather", 1, ["weather", "places"], ["weather forecast.now"], { freq: "hourly", interval: 1 }, false],
    ["inbox", 1, ["gmail"], ["gmail inbox.list"], { freq: "minutely", interval: 15 }, false],
    ["news", 1, ["feeds"], ["feeds items.list"], { freq: "minutely", interval: 30 }, false],
    ["subreddit", 1, ["reddit"], ["reddit feed.list"], { freq: "hourly", interval: 1 }, false],
    ["timeline", 1, ["x"], ["x home.list"], { freq: "hourly", interval: 1 }, false],
  ]);
});

test("a file is checked by itself: its format, its schema, its questions, placeholders, translations and sample, in words", () => {
  const weather = (change: (w: any) => void) => changed("weather", change);
  const by = (widget: unknown) => refusal(() => parseWidget(widget, NOW));
  assert.equal(by(weather((w) => (w.format = 17))), "This widget needs a newer Your Canvas: its file is of format 17, and this one reads format 16.");
  assert.equal(by(weather((w) => (w.account = "acc-weather"))), 'This widget file cannot be used. The file has "account", which a widget file does not have.');
  assert.equal(by(weather((w) => (w.name = "x".repeat(61)))), "This widget file cannot be used. name is at most 60 characters.");
  assert.equal(by(weather((w) => (w.steps[0].input.lat = { $setting: "place", field: "latitude", timeZone: "Europe/Amsterdam" }))),
    'This widget file cannot be used. steps[0].input.lat must be an earlier step\'s output { "$from", "path" }, a setting { "$setting", "field"? }, words built from settings { "$query": [...] }, the text each runs for { "$item": "value" }, or a value as it is: a text of at most 500 characters, a number, true, false, null, or a list or object of at most 20 of these, no key starting with $.');
  assert.equal(by(weather((w) => (w.tile.view.children[1].role = "huge"))), 'This widget file cannot be used. tile.view.children[1].role is one of "display", "figure", "head", "title", "body", "meta", "kicker".');
  assert.equal(by(weather((w) => (w.tile.view.children[1].colour = "red"))), "This widget file cannot be used. tile.view.children[1] is a text, which has no \"colour\": a widget names roles and tones, never a colour, a size, a font or markup.");
  assert.equal(by(changed("news", (w) => (w.asks = { Feed: w.asks.feed }))), "This widget file cannot be used. asks has \"Feed\", a name that must be a short name; not account, which a placeholder uses for an account's name.");
  assert.equal(by(changed("news", (w) => (w.asks.feed.sample.value = "http://example.com/feed"))), "This widget file cannot be used. asks.feed.sample.value must match ^https://[^\\s@#]+$.");
  assert.match(by(weather((w) => (w.tile.view.children[0].value.unit = "kelvin"))), /^This widget file cannot be used\. tile\.view\.children\[0\]\.value is a number whose "unit" is one of "celsius", "fahrenheit", "percent", /);
  assert.equal(by(weather((w) => (w.steps[0].input.lat = { $setting: "town", field: "latitude" }))), 'This widget file cannot be used. steps[0].input.lat takes the setting "town", which is not one of its settings.');
  assert.equal(by(changed("news", (w) => (w.steps[0].settings.feed = { $ask: "town" }))), 'This widget file cannot be used. steps[0].settings.feed takes the answer to "town", which the file does not ask.');
  assert.equal(by(weather((w) => (w.tile.view.children[1].value = "{place.latitude}"))), "This widget file cannot be used. tile.view.children.1.value has {place.latitude}: a place gives {place.name}, {place.region}, {place.country} in words.");
  assert.equal(by(weather((w) => (w.taskName = "Weather in {place.name}"))), "This widget file cannot be used. taskName has {place.name}: a setting never goes into the task's name, which stays when the setting changes.");
  assert.equal(by(weather((w) => (w.tile.view.children[1].value = "{town}"))), 'This widget file cannot be used. tile.view.children.1.value has {town}, and the file asks nothing named "town".');
  assert.equal(by(weather((w) => (w.taskName = "Weather of {account.gmail}"))), "This widget file cannot be used. taskName has {account.gmail}: {account.<source>} names the account of a source its steps read.");
  assert.equal(by(weather((w) => (w.asks = { extra: { kind: "text", label: "Extra", sample: { value: "x" } } }))), "This widget file cannot be used. asks.extra is asked, and no step or text uses its answer.");
  assert.equal(by(weather((w) => (w.i18n.nl.tile = { texts: { "view.children.5.value": "graden" } }))), "This widget file cannot be used. i18n.nl.tile.texts.view.children.5.value translates a fixed text the English does not have.");
  assert.equal(by(weather((w) => (w.i18n.nl.taskName = "Weer in {place.region}"))), "This widget file cannot be used. i18n.nl.taskName has {place.region}, which the English does not have.");
  assert.equal(by(weather((w) => (w.i18n.nl.asks = { town: { label: "Stad" } }))), "This widget file cannot be used. i18n.nl.asks.town translates a question the file does not ask.");
  assert.equal(by(weather((w) => (w.i18n.nl.settings.town = { label: "Stad" }))), "This widget file cannot be used. i18n.nl.settings.town translates a setting the file does not have.");
  assert.equal(by(weather((w) => (w.i18n.en = { name: "Weather" }))), "This widget file cannot be used. i18n.en: the English is the file's own words, on top.");
  assert.equal(by(weather((w) => (w.sample = { now: { temperature: "elf" } }))), "This widget file cannot be used. sample does not fit the tile: it gives no value for tile.view.children[0] of the kind it says.");
  assert.equal(by(weather((w) => (w.sample.later = {}))), "This widget file cannot be used. sample.later is the output of a step the file does not have.");
  assert.equal(by(weather((w) => (w.tile.view.children[0].value.$from = "later"))), 'This widget file cannot be used. tile: view.children[0].value takes the step "later", which the task "widget" has not.');
  assert.equal(by(weather((w) => (w.when.rrule = "FREQ=MINUTELY"))), "This widget file cannot be used. A schedule may run at most every 5 minutes; this one runs 1 minute apart.");
  assert.equal(by(weather((w) => (w.size = { narrow: { w: 2, h: 4 } }))), "This widget file cannot be used. size.narrow: A widget on narrow is at least 4 by 4: one unit.");
  assert.equal(by(weather((w) => (w.size = { wide: { w: 10, h: 4 } }))), "This widget file cannot be used. size.wide: A widget on wide is at most 8 columns wide: 4 units, or the form.");
  assert.equal(parseWidget(weather((w) => (w.size = { wide: { w: 3, h: 5 }, narrow: { w: 8, h: 6 } })), NOW).size?.wide?.w, 3, "any size between one unit and four");
  const across = copy("weather");
  across.steps.push({ id: "posts", source: "reddit", operation: "feed.list", input: { subreddit: { $from: "now", path: "symbol" }, limit: 3 } });
  assert.equal(by(across), "This widget file cannot be used. steps[1].input.subreddit takes what weather gives into a read of reddit: a widget file reads each source apart.");
  const news = copy("news");
  news.asks.other = { kind: "address", label: "Another feed", sample: { value: "https://example.org/other.xml" } };
  news.steps.push({ id: "more", source: "feeds", operation: "items.list", settings: { feed: { $ask: "other" } } });
  assert.equal(by(news), "This widget file cannot be used. The steps that read feeds have different settings: one widget reads a source with one account.");
  const hidden = copy("news");
  hidden.steps[0].settings.feed = "https://example.org/hidden.xml";
  assert.equal(by(hidden), "This widget file cannot be used. steps[0].settings.feed must be an answer { \"$ask\", \"field\"? }: a source's setting is always asked, never in the file.");
  hidden.steps[0].settings.feed = 5;
  assert.equal(by(hidden), "This widget file cannot be used. steps[0].settings.feed must be an answer { \"$ask\", \"field\"? }: a source's setting is always asked, never in the file.");
  assert.notEqual(parseWidget(WIDGETS.weather, NOW), WIDGETS.weather, "a copy, never the file given");
});

test("the check says of each source it needs whether it is added, from the catalogue; one the catalogue lacks is added when its reads are listed", () => {
  const operations = OPERATIONS.filter((o) => o.source !== "places");
  const entry = (id: string, added: boolean): CatalogueEntry => ({ id, name: id, kind: "open", operations: [], added });
  assert.deepEqual(check(WIDGETS.weather, operations, [entry("weather", true), entry("places", false)]).sources, [
    { id: "weather", added: true, signIn: false, checked: "in full" }, { id: "places", added: false, signIn: false, checked: "when added" },
  ]);
  assert.deepEqual(check(WIDGETS.weather, operations).sources, [
    { id: "weather", added: true, signIn: null, checked: "in full" }, { id: "places", added: false, signIn: null, checked: "when added" },
  ]);
});

test("a widget whose source is not added: its reads checked against the catalogue, the rest checked when added", () => {
  const operations = OPERATIONS.filter((o) => o.source === "weather");
  const catalogue: CatalogueEntry[] = [
    { id: "weather", name: "Weather", kind: "open", added: true, operations: [{ id: "forecast.now", title: "The weather now", effect: "read" }] },
    { id: "places", name: "Places", kind: "open", added: false, operations: [{ id: "place.lookup", title: "Look up a place", effect: "read" }] },
    {
      id: "gmail", name: "Gmail", kind: "signed-in", added: false,
      operations: [{ id: "inbox.list", title: "The newest mails in your inbox", effect: "read" }, { id: "mail.send", title: "Send a mail", effect: "action" }],
    },
  ];
  const inbox = (change: (w: any) => void = () => {}) => changed("inbox", change);
  const derived = check(inbox(), operations, catalogue);
  assert.deepEqual([derived.sources, derived.reads], [
    [{ id: "gmail", added: false, signIn: true, checked: "when added" }],
    [{ source: "gmail", operation: "inbox.list", title: "The newest mails in your inbox" }],
  ]);
  assert.deepEqual(check(copy("weather"), operations, catalogue).sources, [
    { id: "weather", added: true, signIn: false, checked: "in full" }, { id: "places", added: false, signIn: false, checked: "when added" },
  ]);
  assert.equal(no(inbox((w) => (w.steps[0].operation = "inbox.week")), operations, catalogue), 'This widget file cannot be used. The step "inbox" reads inbox.week of gmail, which the connection engine does not have.');
  assert.equal(no(inbox((w) => (w.steps[0].operation = "mail.send")), operations, catalogue), 'This widget file cannot be used. The step "inbox" reads mail.send of gmail, which is an action: a widget only reads.');
  assert.equal(no(copy("subreddit"), operations, catalogue), 'This widget file cannot be used. The step "posts" reads feed.list of reddit, which the connection engine does not have.');
  const unknownToNow = inbox((w) => {
    w.steps[0].input = { folder: "Archive" };
    w.tile.view.children[0].value.count.path = "mails";
    w.sample.inbox = { mails: w.sample.inbox.items };
  });
  const unchecked = check(unknownToNow, operations, catalogue);
  assert.equal(unchecked.sources[0]!.checked, "when added");
  assert.deepEqual(unchecked.fixedInputs, [{ source: "gmail", operation: "inbox.list", field: "folder", value: "Archive" }]);
  assert.equal(no(inbox(), operations), 'This widget file cannot be used. The step "inbox" reads inbox.list of gmail, which the connection engine does not have.');
});

test("a file is checked against the operations the connection engine lists: reads of its own sources, inputs and answers that fit, the tile's paths", () => {
  const operations = [...OPERATIONS, { ...OPERATIONS[0], source: "imported.weather" }];
  const weather = (change: (w: any) => void) => changed("weather", change);
  assert.equal(no(weather((w) => (w.steps[0].operation = "forecast.week")), operations), 'This widget file cannot be used. The step "now" reads forecast.week of weather, which the connection engine does not have.');
  assert.equal(no(weather((w) => (w.steps[0].source = "imported.weather")), operations), 'This widget file cannot be used. The step "now" reads forecast.now of imported.weather, a source imported on this machine: a widget stands only on the sources that come with Your Canvas.');
  assert.equal(no(changed("inbox", (w) => (w.steps[0].operation = "mail.send")), operations), 'This widget file cannot be used. The step "inbox" reads mail.send of gmail, which is an action: a widget only reads.');
  assert.equal(no(weather((w) => ((w.tile.view.children[0].value.path = "feelsLike"), (w.sample.now.feelsLike = 9))), operations), 'This widget file cannot be used. tile: view.children[0].value takes "feelsLike" of the step "now", which The weather now of weather does not give.');
  assert.equal(no(weather((w) => (w.steps[0].input.hours = 3)), operations), "This widget file cannot be used. steps[0]: its input does not fit The weather now: must NOT have additional properties.");
  const twice = weather((w) => w.steps.push({ id: "again", source: "weather", operation: "forecast.now", input: { lat: { $from: "now", path: "humidity" }, lon: 999 } }));
  assert.equal(no(twice, operations), "This widget file cannot be used. steps[1]: its input does not fit The weather now: lon must be <= 180.");
  const sub = copy("subreddit");
  sub.settings.subreddit.sample = "r/Utrecht";
  assert.equal(no(sub, operations), 'This widget file cannot be used. steps[0]: its input does not fit List a feed: subreddit must match pattern "^[A-Za-z0-9_]{2,21}$".');
  sub.settings.subreddit.sample = "Utrecht";
  sub.steps[0].input.limit = 0;
  assert.equal(no(sub, operations), "This widget file cannot be used. steps[0]: its input does not fit List a feed: limit must be >= 1.");

  assert.deepEqual(check(weather((w) => (w.when.rrule = "RRULE:freq=minutely;interval=20;byhour=7,8")), operations).often, { freq: "minutely", interval: 20 });
  assert.deepEqual(check(copy("subreddit"), operations).fixedInputs, [
    { source: "reddit", operation: "feed.list", field: "sort", value: "hot" }, { source: "reddit", operation: "feed.list", field: "limit", value: 10 },
  ]);
  assert.deepEqual(check(copy("weather"), operations).fixedInputs, []);
  const listed = weather((w) => w.steps.push({ id: "again", source: "weather", operation: "forecast.now", input: { lat: { $from: "now", path: "humidity" }, lon: 5.1 } }));
  assert.deepEqual(check(listed, operations).fixedInputs, [{ source: "weather", operation: "forecast.now", field: "lon", value: 5.1 }]);
});

test("a place setting is what format 11 added: a file with one is of format 11, one that says an older format is refused; the check adds places to the sources it needs", () => {
  const weather = copy("weather");
  assert.equal(eleventh(weather), "settings.place");
  assert.equal(widgetFormatOf(weather), 11);
  assert.equal(laterThan(weather, 10), "settings.place");
  assert.equal(laterThan(weather, 11), undefined);
  for (const format of [10, 6]) assert.equal(no(changed("weather", (w) => (w.format = format))), `This widget file cannot be used. It is of format ${format}, which has no settings.place.`);
  const plain = changed("weather", (w) => {
    w.format = 10;
    delete w.settings;
    delete w.i18n.nl.settings;
    w.steps[0].input = { lat: 52.09, lon: 5.12 };
    w.tile.view.children[1].value = "Utrecht";
  });
  assert.equal(eleventh(plain), undefined);
  assert.equal(widgetFormatOf(plain), 6);
  const derived = check(plain);
  assert.deepEqual(derived.sources.map((s) => s.id), ["weather"], "places only with a place setting");
  assert.deepEqual(derived.fixedInputs, [{ source: "weather", operation: "forecast.now", field: "lat", value: 52.09 }, { source: "weather", operation: "forecast.now", field: "lon", value: 5.12 }]);
  assert.deepEqual(check(weather).sources.map((s) => s.id), ["weather", "places"]);
  const choice = (n: number) => ({ settings: { area: { kind: "choice", label: "Area", options: Array.from({ length: n }, (_, i) => ({ value: `A${i}`, label: `Area ${i}` })) } } });
  assert.equal(eleventh(choice(21)), "settings.area.options", "a choice of more than 20 options: a task, and a translation's options, held 20 before");
  assert.equal(eleventh(choice(20)), undefined);
  assert.deepEqual(check(weather).fixedInputs, [], "a setting is no fixed input");
  const queried = changed("subreddit", (w) => (w.steps[0].input.subreddit = { $query: ["r", { setting: "subreddit", prefix: "_" }] }));
  assert.deepEqual(check(queried).fixedInputs.map((f) => f.field), ["sort", "limit"], "nor are words built of settings");
});

const make = (widget: unknown, more: Record<string, unknown> = {}, taken: string[] = []) => {
  const file = parseWidget(widget, NOW);
  widgetAgainst(file, OPERATIONS, NOW);
  return widgetTask(file, { answers: {}, lang: "nl", accounts: { weather: ACCOUNTS.weather.id }, timeZone: "Europe/Amsterdam", ...more } as any, Object.values(ACCOUNTS), OPERATIONS, taken);
};
const AT_UTRECHT = { settings: { place: UTRECHT } };

test("making a widget: the person's answers, settings, language and accounts give its task and its tile", () => {
  const made = make(copy("weather"), AT_UTRECHT);
  assert.deepEqual(made, {
    task: {
      name: "Weer", kind: "fixed run", accounts: [ACCOUNTS.weather.id], when: { rrule: "FREQ=HOURLY", timeZone: "Europe/Amsterdam" },
      what: { steps: [{ id: "now", account: ACCOUNTS.weather.id, operation: "forecast.now", input: { lat: { $setting: "place", field: "latitude" }, lon: { $setting: "place", field: "longitude" } } }] },
      settings: { place: { kind: "place", label: "Plaats", value: UTRECHT } },
    },
    tile: { view: { type: "col", gap: "sm", children: [
    { type: "text", role: "figure", value: { $from: "now", path: "temperature", as: "number", unit: "celsius" }, key: "value" },
    { type: "text", role: "meta", value: "{place.name}", key: "detail", lines: 2, priority: "low" },
  ] } },
    look: undefined,
    size: undefined,
  });
  const task = parseTask(made.task, NOW);
  const tile = parseTile({ task: task.name, ...made.tile });
  const drawn = resolveTile(tile, { task: task.name, run: 1, at: NOW, markdown: "", json: { steps: { now: { at: "2026-11-22T08:00:00Z", temperature: 11.4, humidity: 80 } } } }, { settings: task.settings });
  assert.deepEqual((drawn.view as any).children.map((c: any) => c.parts), [[{ value: { as: "number", value: 11.4, unit: "celsius" } }], [{ text: "Utrecht" }]]);
  assert.equal(drawn.hasDetail, false);
  assert.deepEqual((resolveSettings(made.task.what.steps, made.task.settings)[0] as Step).input, { lat: 52.0908, lon: 5.1222 }, "the place's fields go into the read when it runs");

  assert.equal(make(copy("weather"), { ...AT_UTRECHT, lang: "nl-BE" }, ["Weer"]).task.name, "Weer 2");
  const sized = copy("weather");
  sized.size = { wide: { w: 4, h: 2 } };
  sized.look = "glass";
  const third = make(sized, { ...AT_UTRECHT, lang: "pt-BR" }, ["Weer", "Weer 2"]);
  assert.deepEqual([third.task.name, third.look, third.size], ["Weather", "glass", { wide: { w: 4, h: 2 } }]);
  assert.equal(make(copy("weather"), { ...AT_UTRECHT, lang: undefined }, ["Weather"]).task.name, "Weather 2");

  const inbox = make(copy("inbox"), { answers: {}, accounts: { gmail: ACCOUNTS.gmail.id } });
  assert.equal(inbox.task.name, "Inbox van anna@example.com");
  assert.equal((inbox.tile.view as any).children[1].value, "ongelezen");
  assert.equal(make(copy("news"), { answers: { feed: FEED }, accounts: { feeds: ACCOUNTS.feeds.id } }).task.name, "Nieuws van nos.nl");
  const sub = make(copy("subreddit"), { settings: { subreddit: "Utrecht" }, accounts: { reddit: ACCOUNTS.reddit.id } });
  assert.equal(sub.task.name, "A subreddit");
  assert.deepEqual((sub.task.what.steps[0] as Step).input, { subreddit: { $setting: "subreddit" }, sort: "hot", limit: 10 });
  assert.deepEqual((resolveSettings(sub.task.what.steps, sub.task.settings)[0] as Step).input, { subreddit: "Utrecht", sort: "hot", limit: 10 });
});

test("making refuses answers and accounts that do not fit", () => {
  const not = (widget: unknown, more: Record<string, unknown>) => refusal(() => make(widget, more));
  const weather = copy("weather");
  assert.equal(not(weather, {}), 'This widget cannot be made. It needs a value for "Place" (settings.place).');
  assert.equal(not(weather, { ...AT_UTRECHT, answers: { town: "Zeist" } }), 'This widget cannot be made. It asks nothing named "town".');
  assert.equal(not(weather, { answers: { place: UTRECHT } }), 'This widget cannot be made. It asks nothing named "place".');
  assert.equal(not(weather, { settings: { place: { ...UTRECHT, latitude: 91 } } }), 'This widget cannot be made. settings.place is a place as the source places gives it: { "name", "region", "country", "latitude", "longitude" }.');
  assert.equal(not(weather, { settings: { place: "Utrecht" } }), 'This widget cannot be made. settings.place is a place as the source places gives it: { "name", "region", "country", "latitude", "longitude" }.');
  assert.equal(not(weather, { ...AT_UTRECHT, accounts: {} }), "This widget cannot be made. It reads weather: accounts.weather names the account to read it with.");
  assert.equal(not(weather, { ...AT_UTRECHT, accounts: { weather: ACCOUNTS.weather.id, gmail: ACCOUNTS.gmail.id } }), "This widget cannot be made. It reads no gmail: accounts names only the sources its steps read (weather).");
  assert.equal(not(weather, { ...AT_UTRECHT, accounts: { weather: "acc-nope" } }), 'This widget cannot be made. accounts.weather: the connection engine has no account "acc-nope".');
  assert.equal(not(weather, { ...AT_UTRECHT, accounts: { weather: ACCOUNTS.gmail.id } }), 'This widget cannot be made. accounts.weather: the account "acc-gmail" is one of gmail, not of weather.');
  assert.equal(not(copy("news"), { answers: { feed: "https://example.org/other.xml" }, accounts: { feeds: ACCOUNTS.feeds.id } }),
    "This widget cannot be made. accounts.feeds: the account's settings are not the ones the answers give; add a connection with those settings first.");
  assert.equal(not(copy("news"), { answers: { feed: "http://example.org/feed.xml" }, accounts: { feeds: ACCOUNTS.feeds.id } }),
    "This widget cannot be made. answers.feed is a whole https address, with no name, password or # part.");
  assert.equal(not(copy("subreddit"), { settings: { subreddit: "r/Utrecht" }, accounts: { reddit: ACCOUNTS.reddit.id } }),
    'This widget cannot be made. A setting does not fit steps[0].input.subreddit: subreddit must match pattern "^[A-Za-z0-9_]{2,21}$".');
  for (const settings of [{}, { subreddit: "" }, { subreddit: "  " }]) {
    assert.equal(not(copy("subreddit"), { settings, accounts: { reddit: ACCOUNTS.reddit.id } }), 'This widget cannot be made. It needs a value for "Subreddit" (settings.subreddit).', JSON.stringify(settings));
  }
});

test("a secret setting (writeOnly, source format 4) is listed by name only: a widget is made with it, and never put whole into words", () => {
  const secret = { ...ACCOUNTS.feeds, id: "acc-secret", settings: {}, secret: ["feed"] };
  const accounts = [...Object.values(ACCOUNTS), secret];
  const file = parseWidget(copy("news"), NOW);
  const made = widgetTask(file, { answers: { feed: FEED }, lang: "en", accounts: { feeds: secret.id }, timeZone: "UTC" } as any, accounts, OPERATIONS, []);
  assert.deepEqual(made.task.accounts, ["acc-secret"]);
  assert.ok(!JSON.stringify(made).includes(FEED), "the address is in neither the task nor the tile");
  const other = { ...secret, id: "acc-other", secret: ["token"] };
  assert.match(refusal(() => widgetTask(file, { answers: { feed: FEED }, accounts: { feeds: other.id }, timeZone: "UTC" } as any, [other], OPERATIONS, [])) ?? "", /settings are not the ones the answers give/);
  assert.match(no(changed("news", (w) => (w.taskName = "News from {feed}"))) ?? "", /\{feed\}: an address gives \{feed\.host\} in words/);
  assert.ok(check(changed("news", (w) => (w.taskName = "News from {feed.host}"))));
});

test("a connection of a source with an account (kind open) has only its reads without an account, those with sends", () => {
  const ops = [{ source: "videos", id: "channel.feed", effect: "read", sends: "The site sees your address." }, { source: "videos", id: "subscriptions.list", effect: "read" }];
  const catalog = catalogFrom([{ id: "c1", source: "videos", name: "Videos", kind: "open" }, { id: "a1", source: "videos", name: "anna" }], ops);
  assert.deepEqual([!!catalog.operation("c1", "channel.feed"), !!catalog.operation("c1", "subscriptions.list")], [true, false]);
  assert.deepEqual([!!catalog.operation("a1", "channel.feed"), !!catalog.operation("a1", "subscriptions.list")], [true, true]);
});

test("the widget schema names the lists of the checks: the blocks a gallery widget has, their roles, photos, symbols, kinds and units", () => {
  const d = WIDGET_SCHEMA.definitions;
  assert.deepEqual(d.block.properties.type.enum, Object.keys(BLOCKS).filter((t) => t !== "button" && t !== "ask" && t !== "input"), "a gallery widget only reads (W8), and has no text field");
  const others = new Set(Object.entries(BLOCKS).flatMap(([t, b]) => (t === "input" ? [] : Object.keys(b.props))));
  const props = new Set(Object.values(BLOCKS).flatMap((b) => Object.keys(b.props)).filter((k) => others.has(k)));
  assert.deepEqual(Object.keys(d.block.properties).filter((k) => !["type", "slot", "priority", "tap", "when", "grow", "key"].includes(k)).sort(), [...props].sort());
  assert.deepEqual([d.block.properties.role.enum, d.block.properties.symbol.enum, d.kind.enum], [[...ROLES], [...SYMBOLS], [...KINDS]]);
  assert.deepEqual([WIDGET_SCHEMA.properties.wall.enum, d.block.properties.photo.enum], [PHOTOS, PHOTOS]);
  assert.deepEqual(d.unit.enum, UNITS);
  assert.deepEqual(Object.keys(d.tone.properties), [...TONES]);
  assert.equal(WIDGET_SCHEMA.properties.format.const, FORMAT);
  assert.equal(d.stepId.pattern, TASK_SCHEMA.definitions.callStep.properties.id.pattern);
  assert.equal(TASK_SCHEMA.definitions.listStep.properties.id.pattern, TASK_SCHEMA.definitions.callStep.properties.id.pattern);
  assert.equal(WIDGET_SCHEMA.properties.steps.maxItems, TASK_SCHEMA.definitions.steps.maxItems);
});

const MAIL = "8d0c2f4e-1b9a-4c3d-9e7f-0a1b2c3d4e5f";
const REDDIT = "1f2e3d4c-5b6a-4978-8695-a4b3c2d1e0f9";
const account = (id: string, source: string, name: string) => ({ id, source, name, settings: {}, addedAt: "2026-11-20T10:00:00.000Z" });
const read = (source: string, id: string) => ({ source, id, title: id, description: `The ${id} read.`, effect: "read", digest: `digest-of-${id}`, input: { type: "object" }, output: { type: "object" }, on: [] });
const STEP_ACCOUNTS = [account(MAIL, "webmail", "test mailbox"), account(REDDIT, "reddit", "u/tester")];
const STEP_OPERATIONS: Array<Record<string, any>> = [
  { ...read("webmail", "inbox.list"), title: "List inbox", output: object({ items: list({ id: { type: "string" }, from: { type: "string" }, subject: { type: "string" }, unread: { type: "boolean" } }) }, []) },
  { ...read("webmail", "mail.open"), title: "Open a mail", input: object({ id: { type: "string" } }, ["id"]) },
];
function save(given: unknown, operations = STEP_OPERATIONS): string {
  try {
    const wrong = stepsAgainst(parseTask(given, NOW), catalogFrom(STEP_ACCOUNTS, operations));
    return wrong ? `This task cannot be saved. ${wrong}` : "saved";
  } catch (error) {
    if (error instanceof Plain) return error.message;
    throw error;
  }
}

test("a task's steps are checked when it is saved: ids, references backwards, $item with each only, paths, and the caps", () => {
  const task = (steps: object[], over: object = {}) => ({ name: "t", kind: "fixed run", what: { steps }, accounts: [MAIL, REDDIT], when: "by hand", ...over });
  const open = (input: object, each?: object) => ({ id: "open", account: MAIL, operation: "mail.open", input, ...(each ? { each } : {}) });
  const inbox = { id: "inbox", account: MAIL, operation: "inbox.list" };
  const each = { $from: "inbox", items: "items", limit: 2 };
  const refusals: Array<[object, string]> = [
    [task([inbox, { ...inbox }]), 'what.steps[1].id "inbox" is the id of an earlier step too.'],
    [task([open({ id: { $from: "inbox", path: "items" } }), inbox]), 'what.steps[0].input.id.$from names "inbox", which is no earlier step of "open".'],
    [task([inbox, open({ id: { $item: "id" } })]), 'what.steps[1].input.id takes "$item", which only a step with "each" has.'],
    [task([inbox, open({ id: { $from: "inbox", path: "items.0.id" } })]), "what.steps[1].input.id.path must be a dotted path, such as items or data.id."],
    [task([inbox, open({ id: { $from: "inbox", path: "items", default: "x" } })]), 'what.steps[1].input.id must be a reference, { "$from": "<an earlier step\'s id>", "path": "<dotted path>" } or { "$item": "<dotted path>" }, and nothing else.'],
    [task([inbox, open({ id: { $item: "id" } }, each), { id: "again", account: MAIL, operation: "mail.open", input: { id: { $from: "open", path: "id" } } }]),
      'what.steps[2].input.id.$from refers to the step "open", which runs once per item: only a list step takes its output, a list of { item, output }.'],
    [task([inbox, open({ id: { $item: "id" } }, { ...each, $from: "later" })]), 'what.steps[1].each.$from names "later", which is no earlier step of "open".'],
    [task([inbox, open({ id: { $item: "id" } }, { ...each, limit: MAX_EACH + 1 })]), `what.steps[1].each.limit must be at most ${MAX_EACH}.`],
    [task(Array.from({ length: MAX_STEPS + 1 }, (_, i) => ({ ...inbox, id: `inbox${i}` }))), `what.steps must hold at most ${MAX_STEPS} items.`],
    [task([inbox], { name: "task proposal 7" }), 'The name "task proposal 7" is how the engine names the runs of a task proposal.'],
    [task([inbox], { name: "conversation 3" }), 'The name "conversation 3" is how the engine names the runs of a conversation.'],
    [task([inbox], { name: 'try of "parcels"' }), 'The name "try of \\"parcels\\"" is how the engine names a try of a task\'s settings.'],
    [task([inbox, ...[1, 2, 3, 4].map((i) => ({ ...open({ id: { $item: "id" } }, { ...each, limit: MAX_EACH }), id: `open${i}` }))]),
      `Its steps may ask for 41 reads and actions in one run, and a run asks for at most ${MAX_CALLS}: lower a limit of "each", or use fewer steps.`],
    [task([inbox, open({ id: { $from: "inbox", path: "items.id" } })]), 'The step "open" takes "items.id" of the step "inbox", which List inbox on test mailbox does not give.'],
    [task([inbox, open({ id: { $from: "inbox", path: "count" } })]), 'The step "open" takes "count" of the step "inbox", which List inbox on test mailbox does not give.'],
    [task([inbox, open({ id: { $item: "unread" } }, each)]), 'The step "open" puts "items[].unread" of the step "inbox" at "id", which Open a mail on test mailbox takes as another type.'],
    [task([inbox, open({ id: "m1", folder: { $item: "id" } }, each)]), 'The step "open" puts a value at "folder", which Open a mail on test mailbox does not take.'],
    [task([inbox, open({ id: { $item: "id" } }, { ...each, items: "items.subject" })]), 'The step "open" runs for each item at "items.subject" of the step "inbox", which List inbox on test mailbox does not give as a list.'],
  ];
  for (const [given, words] of refusals) assert.equal(save(given), `This task cannot be saved. ${words}`);
  const send = { ...read("webmail", "mail.send"), effect: "action" };
  assert.equal(save(task([inbox, { ...open({ to: "a@example.org" }, { ...each, limit: MAX_ACTIONS + 1 }), operation: "mail.send" }]), [...STEP_OPERATIONS, send]),
    `This task cannot be saved. Its steps may ask for ${MAX_ACTIONS + 1} actions in one run, each waiting for your approval, and a run asks for at most ${MAX_ACTIONS}: lower a limit of "each".`);
  assert.equal(save(task([inbox, open({ id: { $item: "id" } }, each)])), "saved");
  const labels = [...STEP_OPERATIONS, { ...read("webmail", "mail.label"), title: "Label mails", input: object({ ids: { type: "array", items: { type: "string" } } }, []) }];
  const label = (value: object) => task([inbox, { id: "label", account: MAIL, operation: "mail.label", input: { ids: [value] }, each }], { name: "label" });
  assert.equal(save(label({ $item: "unread" }), labels),
    'This task cannot be saved. The step "label" puts "items[].unread" of the step "inbox" at "ids[0]", which Label mails on test mailbox takes as another type.');
  assert.equal(save(label({ $item: "id" }), labels), "saved");
});

test("the caps are small, and the task schema holds the two of them a schema can say", () => {
  assert.deepEqual([MAX_STEPS, MAX_EACH, MAX_CALLS, MAX_ACTIONS], [10, 10, 30, 5]);
});

test("the checks' refusals carry a code for the client and their English for the assistant", () => {
  const refusal = (f: () => unknown) => {
    try {
      f();
    } catch (error) {
      assert.ok(error instanceof Plain);
      return { message: error.message, coded: error.coded };
    }
    assert.fail("not refused");
  };
  const task = refusal(() => parseTask({ name: "x" }, 0));
  assert.equal(task.coded?.code, "task invalid");
  assert.equal(task.message, `This task cannot be saved. ${(task.coded as { detail: string }).detail}`);
  assert.equal(refusal(() => parseTile({}))?.coded?.code, "tile invalid");
  assert.deepEqual(refusal(() => parseWidget({ format: 17 }, 0))?.coded, { code: "widget newer", format: 17, reads: 16 });
  for (const format of [1, 4]) {
    assert.deepEqual(refusal(() => parseWidget({ ...copy("weather"), format }, 0)), {
      message: `This widget file cannot be used. It is of format ${format}, which this Your Canvas no longer reads: it reads format 5 to 16.`,
      coded: { code: "widget invalid", detail: `It is of format ${format}, which this Your Canvas no longer reads: it reads format 5 to 16.` },
    });
  }
});

test("the gallery's published bundle 22 (8 December 2026): a widget that puts an answer into a step's input is refused in words, every other is read as it is", () => {
  const files: Array<{ id: string; format: number; steps: ReadStep[] }> = JSON.parse(readFileSync(path.join(import.meta.dirname, "fixtures/gallery/bundle-22-widgets.json"), "utf8"));
  assert.deepEqual([files.length, files.filter((f) => f.format === 5).length], [49, 25]);
  const answered = (f: { steps: ReadStep[] }) => f.steps.some((s) => Object.values(s.input ?? {}).some((v) => v !== null && typeof v === "object" && Object.hasOwn(v, "$ask")));
  assert.equal(files.filter(answered).length, 23);
  for (const file of files) {
    if (answered(file)) assert.match(refusal(() => parseWidget(file, NOW)), /^This widget file cannot be used\. (steps\[\d\]\.input\.[a-z]+ must be an earlier step's output|asks\.place\.kind must be "address")/, file.id);
    else assert.equal(parseWidget(file, NOW).format, FORMAT, file.id);
  }
});

test("the rules every widget keeps: at most five reads, and no refresh quicker than its sources allow, open ones by the catalogue's kind; each refused with its code", () => {
  const coded = (f: () => unknown) => {
    try {
      f();
    } catch (error) {
      assert.ok(error instanceof Plain && error.kind === "invalid", String(error));
      return { message: error.message, coded: error.coded };
    }
    return undefined;
  };
  const entry = (id: string, kind: "open" | "signed-in"): CatalogueEntry => ({ id, name: id, kind, operations: [], added: true });
  const news = (rrule: string, steps = 1) => changed("news", (w) => {
    w.when.rrule = rrule;
    for (let i = 1; i < steps; i++) w.steps.push({ ...w.steps[0], id: `feed${i}` });
  });
  assert.deepEqual(WIDGET_RULES, { mostReads: 5, leastMinutes: { "signed-in": 15, open: 30 } });

  const many = coded(() => check(news("FREQ=HOURLY", 6), OPERATIONS, [entry("feeds", "open")]));
  assert.deepEqual(many?.coded, { code: "widget against the rules", rule: "reads", limit: 5 });
  assert.equal(many?.message, "This widget breaks a rule of every widget: it has 6 reads, and a widget has at most 5.");
  assert.equal(coded(() => check(news("FREQ=HOURLY", 5), OPERATIONS, [entry("feeds", "open")])), undefined, "five reads");

  const often = coded(() => check(news("FREQ=MINUTELY;INTERVAL=15"), OPERATIONS, [entry("feeds", "open")]));
  assert.deepEqual(often?.coded, { code: "widget against the rules", rule: "often", limit: 30 });
  assert.equal(often?.message, "This widget breaks a rule of every widget: it refreshes every 15 minutes at its quickest, and with its sources the least is 30 minutes.");
  assert.deepEqual(coded(() => check(news("FREQ=HOURLY;BYMINUTE=0,10"), OPERATIONS, [entry("feeds", "open")]))?.coded, { code: "widget against the rules", rule: "often", limit: 30 });
  assert.equal(coded(() => check(news("FREQ=MINUTELY;INTERVAL=30"), OPERATIONS, [entry("feeds", "open")])), undefined, "exactly the least");
  assert.equal(coded(() => check(news("FREQ=MINUTELY;INTERVAL=15"), OPERATIONS, [entry("feeds", "signed-in")])), undefined);
  assert.equal(coded(() => check(news("FREQ=MINUTELY;INTERVAL=15"))), undefined);
  assert.deepEqual(coded(() => check(news("FREQ=MINUTELY;INTERVAL=5")))?.coded, { code: "widget against the rules", rule: "often", limit: 15 });
  assert.deepEqual(coded(() => check(changed("inbox", (w) => (w.when.rrule = "FREQ=MINUTELY;INTERVAL=5")), OPERATIONS, [entry("gmail", "signed-in")]))?.coded, { code: "widget against the rules", rule: "often", limit: 15 });
  const withAccount = (sends: string | undefined): CatalogueEntry[] => [{ id: "feeds", name: "Feeds", kind: "signed-in", added: false, operations: [{ id: "items.list", title: "The newest items", effect: "read", ...(sends ? { sends } : {}) }] }];
  assert.deepEqual(coded(() => check(news("FREQ=MINUTELY;INTERVAL=15"), OPERATIONS, withAccount("The site sees your address.")))?.coded, { code: "widget against the rules", rule: "often", limit: 30 });
  assert.deepEqual(check(news("FREQ=MINUTELY;INTERVAL=30"), OPERATIONS, withAccount("The site sees your address.")).sources.find((x) => x.id === "feeds")?.signIn, false);
  assert.equal(coded(() => check(news("FREQ=MINUTELY;INTERVAL=15"), OPERATIONS, withAccount(undefined))), undefined);
  assert.deepEqual(check(news("FREQ=MINUTELY;INTERVAL=15"), OPERATIONS, withAccount(undefined)).sources.find((x) => x.id === "feeds")?.signIn, true);
  assert.equal(shortestGap("FREQ=YEARLY;UNTIL=20261231T000000Z", NOW), Infinity, "once");
  assert.equal(shortestGap("FREQ=YEARLY;INTERVAL=2;BYMONTH=3;BYMONTHDAY=1;BYHOUR=0;BYMINUTE=0,10", NOW), 10);
  assert.equal(shortestGap("FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=28,29;BYHOUR=23,0;BYMINUTE=55,0", NOW), 5, "a leap day");
});


const bills = (change: (w: any) => void = () => {}) => {
  const w: any = {
    format: FORMAT, id: "bills", version: 1, group: "money", wall: "denali", name: "Bills", line: "The bills in your inbox, the late ones first.",
    taskName: "Bills of {account.gmail}", when: { rrule: "FREQ=HOURLY" },
    steps: [{ id: "inbox", source: "gmail", operation: "inbox.list" }],
    tile: {
      label: "Bills", sub: "{account.gmail}", foot: "Late ones first",
      view: {
        type: "repeat", items: { $from: "inbox", path: "items" }, limit: 5, fill: true, divide: true,
        item: { type: "row", gap: "sm", children: [
          { type: "col", gap: "xs", grow: true, children: [
            { type: "text", role: "title", value: { $item: "subject", as: "text" }, key: "text", lines: 2, tone: { bad: { field: "unread", equals: true }, off: { field: "subject", contains: "paid" } } },
          ] },
          { type: "badge", value: { $item: "id", as: "text" }, tone: "hi", key: "hi" },
        ] },
      },
    },
    sample: { inbox: { items: [{ id: "€ 64", subject: "Eneco", unread: true }, { id: "€ 35", subject: "Odido, paid", unread: false }] } },
    i18n: { nl: { name: "Rekeningen", line: "De rekeningen in je inbox, de late eerst.", tile: { label: "Rekeningen", foot: "Late eerst" } } },
  };
  change(w);
  return w;
};
const subject = (w: any) => w.tile.view.item.children[0].children[0];

test("a widget file: its header in the person's language with placeholders filled, its tones checked against the read, its words listed", () => {
  assert.deepEqual(check(bills()).reads, [{ source: "gmail", operation: "inbox.list", title: "List inbox" }]);
  const made = widgetTask(parseWidget(bills(), NOW), { answers: {}, lang: "nl", accounts: { gmail: ACCOUNTS.gmail.id }, timeZone: "Europe/Amsterdam" }, Object.values(ACCOUNTS), OPERATIONS, []);
  assert.deepEqual([made.tile.label, made.tile.sub, made.tile.foot], ["Rekeningen", "anna@example.com", "Late eerst"]);
  const english = widgetTask(parseWidget(bills(), NOW), { answers: {}, accounts: { gmail: ACCOUNTS.gmail.id }, timeZone: "UTC" }, Object.values(ACCOUNTS), OPERATIONS, []);
  assert.deepEqual([english.tile.label, english.tile.sub, english.tile.foot], ["Bills", "anna@example.com", "Late ones first"]);
  const long = widgetTask(parseWidget(bills(), NOW), { answers: {}, accounts: { gmail: "acc-long" }, timeZone: "UTC" },
    [{ ...ACCOUNTS.gmail, id: "acc-long", name: "a-very-long-address-of-someone@example.com" }], OPERATIONS, []);
  assert.equal(long.tile.sub, "a-very-long-address-of-someone");
  const tile = parseTile({ task: "t", ...made.tile });
  const shown = resolveTile(tile, { task: "t", run: 1, at: NOW, markdown: "", json: { steps: { inbox: { items: [{ id: "x", subject: "Rent", unread: true }] } } } }).view as any;
  assert.deepEqual([shown.total, shown.items[0].block.children[0].children[0].tone], [1, "bad"]);

  assert.equal(no(bills((w) => (w.tile.sub = "{town}"))), 'This widget file cannot be used. tile.sub has {town}, and the file asks nothing named "town".');
  assert.equal(no(bills((w) => (w.tile.label = "x".repeat(31)))), "This widget file cannot be used. tile.label is at most 30 characters.");
  assert.equal(no(bills((w) => delete w.tile.foot)), "This widget file cannot be used. i18n.nl.tile.foot translates a fixed text the English does not have.");
  assert.equal(no(bills((w) => (subject(w).tone = { bad: { field: "late", equals: true } }))),
    "This widget file cannot be used. tile: view.item.children[0].children[0].tone.bad tests \"late\", which the items do not have.");
  assert.equal(no(bills((w) => (subject(w).tone = { red: { field: "unread", equals: true } }))), 'This widget file cannot be used. tile.view.item.children[0].children[0].tone has "red": a tone is one of "bad", "hi", "good", "off".');
  assert.deepEqual(literalTexts(parseWidget(bills(), NOW)).filter((t) => /tile\.(label|sub|foot)|tone/.test(t.at)), [
    { at: "tile.label", text: "Bills" }, { at: "tile.sub", text: "{account.gmail}" }, { at: "tile.foot", text: "Late ones first" },
    { at: "tile.view.item.children[0].children[0].tone.off.contains", text: "paid" },
    { at: "i18n.nl.tile.label", text: "Rekeningen" }, { at: "i18n.nl.tile.foot", text: "Late eerst" },
  ]);
});

test("pictures: an image's or an avatar's picture is drawn only from a picture's id, never an address", () => {
  const id = "a".repeat(63) + "f";
  const tile = parseTile({ task: "t", view: { type: "repeat", items: { $result: "json.items" }, item: { type: "row", children: [{ type: "image", picture: { $item: "thumbnail", as: "picture" } }, { type: "avatar", picture: { $item: "thumbnail", as: "picture" }, name: { $item: "title" } }] } } });
  const shown = resolveTile(tile, { task: "t", run: 1, at: NOW, markdown: "", json: { items: [{ title: "a", thumbnail: id }, { title: "b", thumbnail: "https://b.thumbs.example.test/x.jpg" }, { title: "c", thumbnail: null }, { title: "d", thumbnail: id.toUpperCase() }] } }).view as any;
  assert.deepEqual(shown.items.map((i: any) => [i.block.children[0].picture, i.block.children[1].picture]), [
    [{ as: "picture", value: id }, { as: "picture", value: id }], [null, null], [null, null], [null, null],
  ]);
  const no = (view: unknown) => refusal(() => parseTile({ task: "t", view }));
  assert.equal(no({ type: "image", picture: { $result: "json.p", as: "text" } }), 'This tile cannot be saved. view.picture is a picture: "as" is "picture".');
  assert.equal(no({ type: "text", value: { $result: "json.p", as: "picture" } }), 'This tile cannot be saved. view.value is "as": "picture", which only an image\'s or an avatar\'s picture is.');
  assert.equal(no({ type: "image", picture: { $result: "json.p", as: "picture" }, photo: "denali" }), 'This tile cannot be saved. view is an image: "picture" from the data, or "photo", one of "lake-mcdonald", "sea-of-cloud", "city-blue-hour", "misty-forest", "valley-cloud", "denali"; one of them.');
});

test("a widget file may have a list step: the reads' items in one list, drawn from the reads' samples, made into a task", () => {
  const mixed = () => changed("news", (w) => {
    w.steps.push({ id: "posts", source: "reddit", operation: "feed.list", input: { subreddit: "utrecht", sort: "top", limit: 5 } });
    w.steps.push({ id: "all", list: { from: [{ $from: "feed", items: "items", tag: { source: "News" } }, { $from: "posts", items: "items", tag: { source: "Reddit" } }], limit: 5 } });
    w.tile.view = { type: "repeat", items: { $from: "all", path: "items" }, limit: 4, item: { type: "col", children: [{ type: "text", role: "title", value: { $item: "title" } }, { type: "text", role: "meta", value: { $item: "source" } }] } };
    w.sample.posts = { items: [{ title: "Domplein at night", score: 40 }] };
  });
  const derived = check(mixed());
  assert.deepEqual(derived.reads.map((r) => r.operation), ["items.list", "feed.list"], "a list step reads nothing");
  const texts = literalTexts(parseWidget(changed("news", (w) => {
    w.steps.push({ id: "all", list: { from: [{ $from: "feed", items: "items", tag: { source: "News" } }], where: [{ not: { field: "title", contains: "private matter" } }], limit: 5 } });
  }), NOW)).map((t) => [t.at, t.text]);
  assert.deepEqual(texts.filter(([at]) => at.startsWith("steps[1]")), [["steps[1].list.from[0].tag.source", "News"], ["steps[1].list.where[0].not.contains", "private matter"]]);
  const empty = changed("news", (w) => {
    w.steps.push({ id: "all", list: { from: [{ $from: "feed", items: "items" }], where: [{ field: "title", contains: "nothing like this" }], limit: 5 } });
    w.tile.view.items = { $from: "all", path: "items" };
  });
  assert.equal(no(empty), "This widget file cannot be used. sample does not fit the tile: it gives no value for tile.view.items (a list of at least one item).");
  const into = changed("news", (w) => {
    w.steps.push({ id: "all", list: { from: [{ $from: "feed", items: "items" }], limit: 1 } });
    w.steps.push({ id: "posts", source: "reddit", operation: "feed.list", input: { subreddit: { $from: "all", path: "items" }, limit: 5 } });
  });
  assert.equal(no(into), "This widget file cannot be used. steps[2].input.subreddit takes what feeds gives into a read of reddit: a widget file reads each source apart.");

  const made = widgetTask(parseWidget(mixed(), NOW), { answers: { feed: FEED }, accounts: { feeds: ACCOUNTS.feeds.id, reddit: ACCOUNTS.reddit.id }, timeZone: "Europe/Amsterdam" }, Object.values(ACCOUNTS), OPERATIONS, []);
  assert.deepEqual([made.task.accounts, (made.task.what.steps[2] as unknown as { list: unknown }).list], [[ACCOUNTS.feeds.id, ACCOUNTS.reddit.id], mixed().steps[2].list]);
});

test("opening an item: a read of a source the widget reads, its input from the item, its view with $item and $open; checked and made with the account", () => {
  const OPEN = [...OPERATIONS, op("gmail", "mail.get", "Open a mail", object({ id: { type: "string" } }), object({ body: { type: "string" }, from: { type: "string" } }))];
  const opening = (change: (w: any) => void = () => {}) => changed("inbox", (w) => {
    w.tile.view = { type: "repeat", items: { $from: "inbox", path: "items" }, item: { type: "text", role: "title", value: { $item: "subject" }, tap: "open" } };
    w.tile.detail = { open: { read: { source: "gmail", operation: "mail.get", input: { id: { $item: "id" } } }, view: { type: "col", children: [{ type: "text", role: "head", value: { $item: "subject" } }, { type: "text", value: { $open: "body" } }] } } };
    w.sample.inbox.items = w.sample.inbox.items.map((item: object, i: number) => ({ ...item, id: `m${i}`, subject: `Mail ${i}` }));
    delete w.i18n.nl.tile;
    change(w);
  });
  check(opening(), OPEN);
  assert.equal(no(opening((w) => (w.tile.detail.open.read.source = "weather")), OPEN), "This widget file cannot be used. tile.detail.open.read reads weather, a source the steps do not read: an item opens with a read of a source the widget reads.");
  assert.equal(no(opening((w) => (w.tile.detail.open.read.operation = "mail.send")), OPEN), "This widget file cannot be used. tile: detail.open.read is Send a mail of gmail, an action: opening an item only reads.");
  assert.equal(no(opening((w) => (w.tile.detail.open.view.children[1].value = { $open: "html" })), OPEN), 'This widget file cannot be used. tile: detail.open.view.children[1].value takes "html" of what opening reads, which Open a mail of gmail does not give.');
  assert.equal(no(opening((w) => (w.tile.detail.open.read.input.id = { $item: "uid" })), OPEN), 'This widget file cannot be used. tile: detail.open.read.input.id takes "uid" of the opened item, which the list does not give.');
  assert.equal(no(opening((w) => (w.tile.view.item.value = { $open: "body" })), OPEN), 'This widget file cannot be used. tile.view.item.value takes "$open", which holds only in the view of an opened item (detail.open.view).');
  const made = widgetTask(parseWidget(opening(), NOW), { answers: {}, accounts: { gmail: ACCOUNTS.gmail.id }, timeZone: "UTC" }, Object.values(ACCOUNTS), OPEN, []);
  assert.deepEqual((made.tile.detail as any).open.read, { account: ACCOUNTS.gmail.id, operation: "mail.get", input: { id: { $item: "id" } } });
});

test("review round 1: a tree with a hole is refused in words; making keeps the spaces of a text's words", () => {
  assert.equal(no(changed("weather", (w) => (w.tile.view.children[1] = null))), 'This widget file cannot be used. tile.view.children[1] is a block: { "type": one of "col", "row", "grid", "repeat", "timeline", "thread", "text", "badge", "dot", "delta", "avatar", "image", "pictures", "quote", "icon", "spark", "bars", "meter", "table", "check", "button", "ask", "input", ... }.');
  const spaced = changed("weather", (w) => (w.tile.view.children[1] = { type: "text", parts: [{ $from: "now", path: "temperature", as: "number" }, " · ", "{place.name}"] }));
  const made = make(spaced, AT_UTRECHT);
  assert.deepEqual((made.tile.view as any).children[1].parts.slice(1), [" · ", "{place.name}"]);
  assert.deepEqual((withSettings(made.tile as any, made.task.settings).view as any).children[1].parts.slice(1), [" · ", "Utrecht"]);
});

test("each language's words keep the limits of their places: a text's parts in Dutch past 200 characters together are refused by the check, not when the widget is made", () => {
  const long = (nl: string) => {
    const w = copy("weather");
    w.tile.view = { type: "text", role: "body", parts: ["A".repeat(120), { $from: "now", path: "temperature", as: "number" }, "B".repeat(70)] };
    w.i18n.nl.tile = { texts: { "view.parts.0": nl } };
    return w;
  };
  assert.equal(parseWidget(long("C".repeat(130)), NOW).format, FORMAT);
  const both = long("C".repeat(120));
  both.tile.view.parts = ["A".repeat(60), both.tile.view.parts[1], "B".repeat(60), "D".repeat(10)];
  both.i18n["nl-NL"] = { tile: { texts: { "view.parts.3": "E".repeat(70) } } };
  assert.equal(refusal(() => parseWidget(both, NOW)), "This widget file cannot be used. i18n.nl-NL: tile.view.parts holds 250 characters of fixed words: at most 200.");
  assert.equal(refusal(() => parseWidget(long("C".repeat(140)), NOW)), "This widget file cannot be used. i18n.nl: tile.view.parts holds 210 characters of fixed words: at most 200.");
});

test("parts turned off travel with a widget file (P46): checked in the file, made into the tile; their names listed as literal texts", () => {
  const OPEN = [...OPERATIONS, op("gmail", "mail.get", "Open a mail", object({ id: { type: "string" } }), object({ body: { type: "string" }, from: { type: "string" } }))];
  const named = (change: (w: any) => void = () => {}) => changed("inbox", (w) => {
    w.tile.view = { type: "col", children: [
      { type: "text", role: "kicker", value: "Mijn post", slot: "Kop van Anna" },
      { type: "repeat", items: { $from: "inbox", path: "items" }, item: { type: "text", role: "title", value: { $item: "subject" }, slot: "Onderwerp" } }] };
    w.sample.inbox.items = w.sample.inbox.items.map((item: object, i: number) => ({ ...item, subject: `Mail ${i}` }));
    delete w.i18n.nl.tile;
    w.tile.hidden = ["Kop van Anna"];
    change(w);
  });
  const file = parseWidget(named(), NOW);
  assert.deepEqual(file.tile.hidden, ["Kop van Anna"]);
  assert.equal(no(named((w) => (w.tile.hidden = ["Gezichten"])), OPEN), 'This widget file cannot be used. tile.hidden names "Gezichten", which no block of this tile is: its parts are "Kop van Anna", "Onderwerp".');
  assert.equal(no(named((w) => (w.tile.hidden = ["Kop van Anna", "Onderwerp"])), OPEN), 'This widget file cannot be used. tile.hidden turns off every part of the view: leave one to show.');
  assert.match(no(named((w) => (w.tile.hidden = ["Onderwerp", "Onderwerp"])), OPEN), /^This widget file cannot be used\./);
  assert.match(no(named((w) => (w.tile.view.children[0] = { type: "text", value: { $from: "inbox", path: "title" }, slot: "Kop van Anna" })), OPEN), /sample does not fit the tile/);
  const made = widgetTask(file, { answers: {}, accounts: { gmail: ACCOUNTS.gmail.id }, timeZone: "UTC" }, Object.values(ACCOUNTS), OPEN, []);
  assert.deepEqual(made.tile.hidden, ["Kop van Anna"]);
  assert.ok(!JSON.stringify(resolveTile(parseTile({ task: made.task.name, ...made.tile }), undefined).view).includes("Mijn post"));
  const texts = literalTexts(file);
  assert.ok(texts.some((t) => t.at === "tile.view.children[0].slot" && t.text === "Kop van Anna"), JSON.stringify(texts));
  assert.ok(texts.some((t) => t.text === "Mijn post"));
  assert.ok(texts.some((t) => t.at === "tile.view.children[1].item.slot" && t.text === "Onderwerp"));
});

test("an operation's input is checked in its schema's own dialect: 2020-12 (a source's, and an MCP tool's without $schema), draft-07 where it says so; a schema that cannot be read says so", () => {
  const listed = (input: Record<string, unknown>) => ({ title: "Look up", input });
  const pair = { type: "object", properties: { pair: { type: "array", prefixItems: [{ type: "string" }] } } };
  assert.equal(unfitInput(listed(pair), { pair: [1] }), "its input does not fit Look up: pair.0 must be string");
  const said = { type: "object", properties: { q: { type: "string" } } };
  assert.equal(unfitInput(listed({ $schema: "https://json-schema.org/draft/2020-12/schema", ...said }), { q: 1 }), "its input does not fit Look up: q must be string");
  assert.equal(unfitInput(listed({ $schema: "http://json-schema.org/draft-07/schema#", ...said }), { q: 1 }), "its input does not fit Look up: q must be string");
  assert.equal(unfitInput(listed(said), { q: "Utrecht" }), undefined);
  assert.match(unfitInput(listed({ type: "object", properties: { q: { type: 12 } } }), { q: 1 }) ?? "", /^the input schema of Look up cannot be read: schema is invalid: /);
});

test("an amount's currency from the data is checked as its value is: a step the file lacks is refused (stripe review S5)", () => {
  const bound = (w: any) => {
    const find = (n: any): any => (n && typeof n === "object" ? (typeof n.$from === "string" && typeof n.path === "string" && !("count" in n) ? n : Object.values(n).map(find).find(Boolean)) : undefined);
    return find(w.tile.view);
  };
  const ok = changed("weather", (w) => Object.assign(bound(w), { as: "amount", currency: "EUR", unit: undefined }) && delete bound(w).unit);
  assert.doesNotThrow(() => check(ok));
  const wrong = changed("weather", (w) => (Object.assign(bound(w), { as: "amount", currency: { $from: "nope", path: "currency" }, minor: true }), delete bound(w).unit));
  assert.match(no(wrong), /currency/);
});
