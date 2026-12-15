import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { loadPackage } from "../src/format/load.ts";
import { Plain } from "../src/widget/errors.ts";
import { parseTask } from "../src/widget/tasks.ts";
import { parseTile, resolveTile, withSettings } from "../src/widget/tiles.ts";
import { viewWrong } from "../src/widget/blocks.ts";
import { formatValue } from "../src/view/render.ts";
import { FORMAT, literalTexts, parseWidget, widgetAgainst, widgetTask } from "../src/widget/widgets.ts";

const NOW = Date.parse("2026-11-28T09:00:00Z");
const fixtures = path.join(import.meta.dirname, "fixtures");
const HOLIDAYS = JSON.parse(readFileSync(path.join(fixtures, "widgets", "school-holidays.json"), "utf8"));
const holidays = (change: (w: any) => void = () => {}) => {
  const w = structuredClone(HOLIDAYS);
  change(w);
  return w;
};
const OPERATIONS = ["school-holidays", "reddit"].map((id) => loadPackage(path.join(fixtures, "sources", id))).flatMap((p) => p.operations.map((o) => ({
  source: p.source.id, id: o.id, title: o.manifest.title, effect: (o.manifest as { effect?: string }).effect ?? "read", input: o.manifest.input, output: o.manifest.output,
})));
const ACCOUNTS = [
  { id: "acc-holidays", source: "school-holidays", name: "School holidays", settings: {} },
  { id: "acc-reddit", source: "reddit", name: "u/anna", settings: {} },
];

function refusal(work: () => unknown): string {
  try {
    work();
  } catch (error) {
    if (!(error instanceof Plain)) throw error;
    return error.message.replace(/^This widget file cannot be used\. /, "");
  }
  assert.fail("it was accepted");
}
const check = (w: unknown) => widgetAgainst(parseWidget(w, NOW), OPERATIONS, NOW);
const no = (w: unknown) => refusal(() => check(w));
const make = (w: unknown, settings: Record<string, unknown> | undefined, lang?: string, accounts: Record<string, string> = { "school-holidays": "acc-holidays" }) =>
  widgetTask(parseWidget(w, NOW), { answers: {}, ...(settings ? { settings } : {}), accounts, timeZone: "Europe/Amsterdam", ...(lang ? { lang } : {}) }, ACCOUNTS, OPERATIONS, []);

const posts = (change: (w: any) => void = () => {}) => {
  const w: any = {
    format: 6, id: "posts", version: 1, group: "follow", wall: "denali", name: "A subreddit", line: "Posts of a subreddit.", taskName: "Posts",
    when: { rrule: "FREQ=HOURLY" },
    settings: {
      sort: { kind: "choice", label: "Sort by", options: [{ value: "hot", label: "Hot" }, { value: "new", label: "New" }], default: "hot" },
      limit: { kind: "number", label: "How many", min: 1, max: 20, default: 5 },
      sub: { kind: "text", label: "Subreddit", default: "utrecht" },
    },
    steps: [{ id: "posts", source: "reddit", operation: "feed.list", input: { subreddit: { $setting: "sub" }, sort: { $setting: "sort" }, limit: { $setting: "limit" } } }],
    tile: { view: { type: "repeat", items: { $from: "posts", path: "items" }, item: { type: "text", role: "title", value: { $item: "title" } } } },
    sample: { posts: { items: [{ title: "Domplein at night" }] } },
  };
  change(w);
  return w;
};

test("a file of format 6 is read as it is; one of format 4 is no longer read", () => {
  assert.equal(FORMAT, 16);
  assert.equal(check(HOLIDAYS).id, "school-holidays");
  assert.equal(no({ ...HOLIDAYS, format: 4 }), "It is of format 4, which this Your Canvas no longer reads: it reads format 5 to 16.");
});

test("a widget's settings: each what it is, a value its example is drawn with, taken by a step, translated by the options it has", () => {
  const derived = check(HOLIDAYS);
  assert.deepEqual(derived.sources.map((s) => s.id), ["school-holidays"], "a setting needs no source of its own");
  check(posts());
  assert.equal(no(holidays((w) => (w.settings.region.options = w.settings.region.options.slice(0, 1)))), 'settings.region is a choice: "options" holds 2 to 30 of them.');
  assert.equal(no(posts((w) => (w.settings.sort.options = [...Array(13).keys()].map((i) => ({ value: `s${i}`, label: `S${i}` })), w.settings.sort.default = "s0"))), "It is of format 6, which has no settings.sort.options.");
  assert.equal(no(holidays((w) => (w.settings.region.options[2].value = "noord"))), 'settings.region.options has the value "noord" twice: each option gives a value of its own.');
  assert.equal(no(holidays((w) => (w.settings.region.sample = "oost"))), 'settings.region.sample is one of "noord", "midden", "zuid".');
  assert.equal(no(holidays((w) => delete w.settings.region.sample)), 'settings.region needs "default" or "sample": the value its example is drawn with (one without a default is asked when the widget is added).');
  assert.equal(no(posts((w) => (w.settings.limit.default = 30))), "settings.limit.default is a number from 1 to 20.");
  assert.equal(no(posts((w) => (w.settings.limit.min = 30))), "settings.limit.min is more than its max.");
  assert.equal(no(posts((w) => (w.settings.sub.max = 3))), 'settings.sub has "max", which only a number or a list has.');
  assert.equal(no(posts((w) => (w.settings.extra = { kind: "toggle", label: "Extra", default: false }))), "settings.extra is a setting no step takes.");
  assert.equal(no(posts((w) => (w.steps[0].input.sort = { $setting: "order" }))), 'steps[0].input.sort takes the setting "order", which is not one of its settings.');
  assert.equal(no(holidays((w) => (w.asks = { region: { kind: "text", label: "Region", sample: { value: "x" } } }, w.tile.label = "{region}"))), "settings.region has the name of a question too: name them apart.");
  assert.equal(no(holidays((w) => (w.tile.sub = "{region}"))), "tile.sub has {region}: a choice gives {region.label} in words.");
  assert.equal(no(holidays((w) => (w.taskName = "School holidays {region.label}"))), "taskName has {region.label}: a setting never goes into the task's name, which stays when the setting changes.");
  check(posts((w) => (w.tile.label = "r/{sub}")));
  assert.equal(no(holidays((w) => (w.i18n.nl.settings.place = { label: "Plaats" }))), "i18n.nl.settings.place translates a setting the file does not have.");
  assert.equal(no(holidays((w) => (w.i18n.nl.settings.region.options.oost = { label: "Oost" }))), 'i18n.nl.settings.region.options has "oost", which is none of its options\' values.');
  assert.equal(no(posts((w) => (w.i18n = { nl: { settings: { sort: { pick: "Kies" } } } }))), "i18n.nl.settings.sort.pick translates words the English does not have.");
  assert.equal(no(posts((w) => (w.i18n = { nl: { settings: { sort: { options: { hot: { label: "Populair", hint: "Wat nu leeft" } } } } } }))), "i18n.nl.settings.sort.options.hot.hint translates words the English does not have.");
});

test("a setting's reference: as a read's input value, in the where of a list step, words built of fixed parts; every option a person may pick fits the read", () => {
  assert.match(no(posts((w) => w.settings.sort.options.push({ value: "best", label: "Best" }))), /^steps\[0\]: .*sort.*, with the setting "sort" at "best"\.$/);
  assert.match(no(posts((w) => (w.settings.sub.default = "not a sub!"))), /^steps\[0\]: .*subreddit/);
  check(posts((w) => (w.steps[0].input.subreddit = { $query: ["utrecht", { setting: "sub", prefix: "_" }] })));
  assert.equal(no(posts((w) => (w.steps[0].input.subreddit = { $query: [{ setting: "sub", case: "upper" }] }))), "steps[0].input.subreddit.$query[0] must be a string.");
  assert.equal(no(holidays((w) => (w.steps[1].list.where[0] = { any: [{ field: "region", equals: { $setting: "region" } }] }))), "steps[1].list.where[0].any[0].equals takes a setting, and a setting goes only into a read's input, a step's each (a list), or a list step's where: a condition's equals, contains or in, or the days of its before or after, in the list or under its not.");
  assert.equal(no(holidays((w) => (w.steps[1].list.limit = { $setting: "region" }))), "steps[1].list.limit must be an integer.");
  assert.equal(no(holidays((w) => (w.steps[1].list.where[0] = { field: "region", in: { $setting: "region" } }))), 'steps[1].list.where[0].in takes the setting "region", a choice, and takes only a list there.');
  check(holidays((w) => (w.steps[1].list.where[0] = { not: { field: "region", equals: { $setting: "region" } } })));
  assert.match(no(holidays((w) => (w.tile.view.item.children[0].tone = { hi: { field: "region", equals: { $setting: "region" } } }))), /"equals" a text of at most 200 characters, a number, true, false or null\.$/);
});

test("review round 1 (S2, S3, S5, S6): a list's options and each default fit the reads; the names n and account; inherited names", () => {
  const TAGS = [...OPERATIONS, { source: "reddit", id: "tags.list", title: "Posts by tag", effect: "read", input: { type: "object", properties: { tags: { type: "array", items: { enum: ["news", "photos"] } } }, required: ["tags"], additionalProperties: false }, output: OPERATIONS.find((o) => o.id === "feed.list")!.output }];
  const tagged = (options: string[]) => posts((w) => {
    w.settings = { tags: { kind: "list", label: "Tags", options: options.map((v) => ({ value: v, label: v })), default: ["news"] } };
    w.steps[0] = { id: "posts", source: "reddit", operation: "tags.list", input: { tags: { $setting: "tags" } } };
  });
  widgetAgainst(parseWidget(tagged(["news", "photos"]), NOW), TAGS, NOW);
  assert.match(refusal(() => widgetAgainst(parseWidget(tagged(["news", "photos", "memes"]), NOW), TAGS, NOW)), /^steps\[0\]: .*, with the setting "tags" at \["memes"\]\.$/);
  const ONE = TAGS.map((o: any) => (o.id === "tags.list" ? { ...o, input: { ...o.input, properties: { tags: { ...o.input.properties.tags, maxItems: 1 } } } } : o));
  widgetAgainst(parseWidget(posts((w) => {
    w.settings = { tags: { kind: "list", label: "Tags", options: [{ value: "news", label: "news" }, { value: "photos", label: "photos" }], max: 1, default: ["news"] } };
    w.steps[0] = { id: "posts", source: "reddit", operation: "tags.list", input: { tags: { $setting: "tags" } } };
  }), NOW), ONE, NOW);
  const SHORT = [...OPERATIONS, { source: "reddit", id: "short.list", title: "Short search", effect: "read", input: { type: "object", properties: { q: { type: "string", maxLength: 5 } }, required: ["q"], additionalProperties: false }, output: OPERATIONS.find((o) => o.id === "feed.list")!.output }];
  const short = posts((w) => {
    w.settings = { a: { kind: "text", label: "A", default: "abc", sample: "a" }, b: { kind: "text", label: "B", default: "def", sample: "d" } };
    w.steps[0] = { id: "posts", source: "reddit", operation: "short.list", input: { q: { $query: ["x", { setting: "a" }, { setting: "b" }] } } };
  });
  assert.match(refusal(() => widgetAgainst(parseWidget(short, NOW), SHORT, NOW)), /^steps\[0\]: .*q.*, with the settings at their defaults\.$/);
  assert.match(no(posts((w) => ((w.settings.sub.default = "not a sub!"), (w.settings.sub.sample = "utrecht")))), /^steps\[0\]: .*subreddit.*, with the settings at their defaults\.$/);
  assert.equal(no(posts((w) => ((w.settings.n = w.settings.limit), delete w.settings.limit, (w.steps[0].input.limit = { $setting: "n" })))), 'settings.n: "n" is a name the words of a tile use for something else ({n} a list\'s count, {account.<source>} an account): name it otherwise.');
  assert.equal(no(posts((w) => (w.tile.label = "{constructor}"))), 'tile.label has {constructor}, and the file asks nothing named "constructor".');
  assert.equal(no(posts((w) => (w.steps[0].input.sort = { $setting: "constructor" }))), 'steps[0].input.sort takes the setting "constructor", which is not one of its settings.');
});

test("the example is drawn with the settings' example values: the region's own holidays, and a region with none shows none", () => {
  check(holidays((w) => (w.steps[1].list.where[0].in = [{ $setting: "region" }])));
  assert.equal(no(holidays((w) => {
    w.settings.region.options.push({ value: "caribisch", label: "Caribbean Netherlands" });
    w.settings.region.sample = "caribisch";
    w.steps[1].list.where[0].in = [{ $setting: "region" }];
  })), "sample does not fit the tile: it gives no value for tile.view.items (a list of at least one item).");
});

test("made: the settings go onto the task, in the person's language, with the values given or their defaults; the steps keep their references", () => {
  const north = make(HOLIDAYS, { region: "noord" }, "nl");
  assert.equal(north.task.name, "Schoolvakanties");
  assert.equal(north.tile.sub, "{region.label}", "the tile keeps the setting's place in its words");
  assert.equal(withSettings(north.tile as any, (north.task as any).settings).sub, "Noord", "drawn: the choice's label in the person's language");
  assert.deepEqual((north.task as any).settings, { region: { kind: "choice", label: "Regio", value: "noord", options: [
    { value: "noord", label: "Noord", hint: "Groningen, Friesland, Drenthe, Overijssel, Noord-Holland, Flevoland" },
    { value: "midden", label: "Midden", hint: "Utrecht, Zuid-Holland, het grootste deel van Gelderland" },
    { value: "zuid", label: "Zuid", hint: "Zeeland, Noord-Brabant, Limburg" },
  ] } });
  assert.deepEqual((north.task.what.steps[1] as any).list.where[0], { field: "region", in: [{ $setting: "region" }, "heel Nederland"] });
  const saved = parseTask(north.task, NOW);
  assert.deepEqual((saved.what as any).steps[1].list.where[0].in[0], { $setting: "region" });
  const sub = (made: ReturnType<typeof make>) => withSettings(made.tile as any, (made.task as any).settings).sub;
  assert.equal(sub(make(HOLIDAYS, { region: "zuid" })), "South", "English when no language is given");
  assert.equal(sub(make(HOLIDAYS, { region: "midden" }, "nl-BE")), "Midden", "a shorter tag");
  assert.equal(refusal(() => make(HOLIDAYS, undefined)), 'This widget cannot be made. It needs a value for "Region" (settings.region).');
  assert.equal(refusal(() => make(HOLIDAYS, { region: "oost" })), 'This widget cannot be made. settings.region is one of "noord", "midden", "zuid".');
  assert.equal(refusal(() => make(HOLIDAYS, { region: "noord", town: "Zeist" })), 'This widget cannot be made. It has no setting named "town".');
  const mine = make(posts(), { sub: "Amsterdam" }, undefined, { reddit: "acc-reddit" });
  assert.deepEqual(Object.fromEntries(Object.entries((mine.task as any).settings).map(([k, v]: [string, any]) => [k, v.value])), { sort: "hot", limit: 5, sub: "Amsterdam" });
  assert.deepEqual((mine.task.what.steps[0] as any).input, { subreddit: { $setting: "sub" }, sort: { $setting: "sort" }, limit: { $setting: "limit" } });
  assert.equal(refusal(() => make(posts(), { sub: "r/Amsterdam" }, undefined, { reddit: "acc-reddit" })), 'This widget cannot be made. A setting does not fit steps[0].input.subreddit: subreddit must match pattern "^[A-Za-z0-9_]{2,21}$".');
});

test("a tile's words follow its settings: drawn with them as they are now, the header and the view's texts; the tile kept as it is", () => {
  const made = make(holidays((w) => (w.tile.view.empty = "No school holidays ahead in {region.label}")), { region: "noord" }, "nl");
  const settings = (made.task as any).settings;
  const tile = parseTile({ task: made.task.name, ...made.tile });
  const drawn = (s: typeof settings) => resolveTile(tile, { task: made.task.name, run: 1, at: NOW, markdown: "", json: { steps: { next: { items: [] } } } }, { settings: s }).view as any;
  assert.equal(drawn(settings).empty, "Geen schoolvakanties in zicht", "a translation without the placeholder keeps its own words");
  const en = make(holidays((w) => (w.tile.view.empty = "No school holidays ahead in {region.label}")), { region: "noord" });
  const enTile = parseTile({ task: en.task.name, ...en.tile });
  const enSettings = (en.task as any).settings;
  const empty = (s: typeof enSettings) => (resolveTile(enTile, { task: en.task.name, run: 1, at: NOW, markdown: "", json: { steps: { next: { items: [] } } } }, { settings: s }).view as any).empty;
  assert.equal(empty(enSettings), "No school holidays ahead in North");
  const south = { ...enSettings, region: { ...enSettings.region, value: "zuid" } };
  assert.equal(empty(south), "No school holidays ahead in South");
  assert.equal(withSettings(enTile, south).sub, "South");
  assert.equal(withSettings(tile, { ...settings, region: { ...settings.region, value: "zuid" } }).sub, "Zuid");
  assert.equal(enTile.sub, "{region.label}", "the tile as kept keeps its placeholder");
  const words = withSettings({ view: { type: "text", value: "r/{sub}, {limit} posts" }, label: "{n} of {other}" } as any, { sub: { kind: "text", label: "Sub", value: "utrecht" }, limit: { kind: "number", label: "How many", value: 5 } });
  assert.deepEqual([(words.view as any).value, words.label], ["r/utrecht, 5 posts", "{n} of {other}"]);
  assert.equal(drawn(undefined).empty, "Geen schoolvakanties in zicht", "without settings the tile is drawn as it is");
});

test("a setting's words are literal texts, in each language", () => {
  const texts = literalTexts(parseWidget(HOLIDAYS, NOW)).map((t) => `${t.at}=${t.text}`);
  for (const t of ["settings.region.label=Region", "settings.region.pick=Pick your region", "settings.region.options[0].label=North", "settings.region.options[0].value=noord", "settings.region.sample=noord",
    "i18n.nl.settings.region.pick=Kies je regio", "i18n.nl.settings.region.options.midden.hint=Utrecht, Zuid-Holland, het grootste deel van Gelderland"]) {
    assert.ok(texts.includes(t), t);
  }
  assert.ok(!texts.some((t) => t.includes("$setting")), "a reference is no text");
  const query = literalTexts(parseWidget(posts((w) => (w.steps[0].input.subreddit = { $query: ["utrecht", { setting: "sub", prefix: "_" }] })), NOW)).map((t) => `${t.at}=${t.text}`);
  assert.deepEqual(query.filter((t) => t.startsWith("steps[0]")), ["steps[0].input.subreddit.$query[0]=utrecht", "steps[0].input.subreddit.$query[1].prefix=_"]);
});

test("the sample in a language's own words: checked as the English one is, against the steps and the tile", () => {
  assert.equal(no(holidays((w) => (w.i18n.nl.sample.later = {}))), "i18n.nl.sample.later is the output of a step the file does not have.");
  assert.equal(no(holidays((w) => (w.i18n.nl.sample.holidays.years[0].holidays = []))), "i18n.nl.sample does not fit the tile: it gives no value for tile.view.items (a list of at least one item).");
  assert.equal(no(holidays((w) => (w.i18n.nl.sample.holidays.years[0].holidays[0].name = null))), "i18n.nl.sample does not fit the tile: it gives no value for tile.view.item.children[0] of the kind it says.");
  assert.match(no(holidays((w) => (w.i18n.nl.sample = { holidays: "x".repeat(501) }))), /^i18n\.nl\.sample\.holidays /);
  check(holidays((w) => delete w.i18n.nl.sample));
});

test("decimals: a number or an amount always shows that many, 0 to 4; checked, resolved and written", () => {
  const text = (value: object) => ({ type: "text", value });
  assert.equal(viewWrong(text({ $result: "json.p", as: "amount", currency: "EUR", decimals: 3 })), undefined);
  assert.equal(viewWrong(text({ $result: "json.p", as: "number", unit: "percent", decimals: 0 })), undefined);
  assert.equal(viewWrong(text({ $result: "json.p", as: "text", decimals: 2 })), 'view.value has "decimals", which only a number or an amount has.');
  assert.equal(viewWrong(text({ $result: "json.p", as: "time", decimals: 2 })), 'view.value has "decimals", which only a number or an amount has.');
  assert.equal(viewWrong(text({ $result: "json.p", as: "number", decimals: 5 })), "view.value.decimals is a whole number of 0 to 4: how many decimals it always shows.");
  assert.equal(viewWrong(text({ $result: "json.p", as: "number", decimals: 1.5 })), "view.value.decimals is a whole number of 0 to 4: how many decimals it always shows.");
  const tile = parseTile({ task: "t", view: { type: "col", children: [text({ $result: "json.p", as: "amount", currency: "EUR", decimals: 3 }), text({ $result: "json.n", as: "number", decimals: 2 })] } });
  const drawn = resolveTile(tile, { task: "t", run: 1, at: NOW, markdown: "", json: { p: 0.2, n: 7 } }) as any;
  assert.deepEqual(drawn.view.children.map((c: any) => c.parts[0].value), [{ as: "amount", value: 0.2, currency: "EUR", decimals: 3 }, { as: "number", value: 7, decimals: 2 }]);
  const en = { lang: "en" };
  assert.equal(formatValue({ as: "amount", value: 0.2314, currency: "EUR", decimals: 3 }, en), "€0.231");
  assert.equal(formatValue({ as: "amount", value: 0.2, currency: "EUR", decimals: 3 }, en), "€0.200", "always that many: a column does not jump");
  assert.equal(formatValue({ as: "amount", value: 12, currency: "EUR", decimals: 0 }, en), "€12");
  assert.equal(formatValue({ as: "amount", value: 0.2314, currency: "EUR" }, en), "€0.23", "two for money when it says none");
  assert.equal(formatValue({ as: "number", value: 7, decimals: 2 }, en), "7.00");
  assert.equal(formatValue({ as: "number", value: 7.25, unit: "celsius", decimals: 0 }, en), "7°C");
  assert.equal(formatValue({ as: "number", value: 7.25, unit: "celsius" }, en), "7.3°C", "one with a unit when it says none");
});
