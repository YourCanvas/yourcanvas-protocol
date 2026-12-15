import assert from "node:assert/strict";
import { test } from "node:test";
import { Plain } from "../src/widget/errors.ts";
import { catalogFrom, stepsAgainst } from "../src/widget/steps.ts";
import { parseTask } from "../src/widget/tasks.ts";
import { quotedItem, queryText, resolveSettings, settingRefsWrong, settingValueWrong, settingWords, type SettingDefinition, type TaskSetting } from "../src/widget/settings.ts";
import { meets } from "../src/widget/values.ts";

const NOW = Date.parse("2026-12-07T09:00:00Z");
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const OPERATIONS = [
  { source: "gmail", id: "search.list", title: "Search mail", description: "", effect: "read", digest: "d", on: [],
    input: object({ query: { type: "string", minLength: 1 }, limit: { type: "integer", minimum: 1, maximum: 50 } }, ["query"]),
    output: object({ items: { type: "array", items: object({ from: { type: "string" }, subject: { type: "string" }, score: { type: "number" } }) } }) },
];
const ACCOUNTS = [{ id: "acc-mail", source: "gmail", name: "anna@example.com" }];
const catalog = catalogFrom(ACCOUNTS, OPERATIONS);

const SETTINGS: Record<string, TaskSetting> = {
  senders: { kind: "list", label: "Senders", value: ["PostNL", "DHL"] },
  leave: { kind: "list", label: "Leave out", value: [] },
  days: { kind: "number", label: "Days back", min: 1, max: 60, value: 7 },
  unpaid: { kind: "toggle", label: "Only unpaid", value: true },
  region: { kind: "choice", label: "Region", options: [{ value: "noord", label: "North" }, { value: "zuid", label: "South" }], value: "zuid" },
  word: { kind: "text", label: "Word", value: "" },
};
const parcels = (change: (t: any) => void = () => {}) => {
  const t: any = {
    name: "Parcels", kind: "fixed run", accounts: ["acc-mail"], when: { rrule: "FREQ=HOURLY", timeZone: "Europe/Amsterdam" },
    settings: structuredClone(SETTINGS),
    what: { steps: [
      { id: "mail", account: "acc-mail", operation: "search.list", input: {
        query: { $query: ["in:inbox", { setting: "senders", prefix: " from:(", join: " OR ", suffix: ")", quote: true }, { setting: "days", prefix: " newer_than:", suffix: "d" }, { setting: "unpaid", prefix: " -label:paid" }, { setting: "word", prefix: " " }] },
        limit: { $setting: "days" },
      } },
      { id: "kept", list: { from: [{ $from: "mail", items: "items" }], where: [
        { field: "from", contains: { $setting: "senders" } },
        { not: { field: "subject", contains: { $setting: "leave" } } },
      ], limit: 20 } },
    ] },
  };
  change(t);
  return t;
};
function refusal(work: () => unknown): string {
  try {
    work();
  } catch (error) {
    if (!(error instanceof Plain)) throw error;
    return error.message.replace(/^This task cannot be saved\. /, "");
  }
  assert.fail("it was accepted");
}

test("resolveSettings: a read's input takes each setting's value, and words built of parts leave out a part whose setting is empty", () => {
  const given = parcels();
  const [mail, kept] = resolveSettings(given.what.steps, given.settings) as any[];
  assert.deepEqual(mail.input, { query: 'in:inbox from:("PostNL" OR "DHL") newer_than:7d -label:paid', limit: 7 });
  const none = { ...SETTINGS, senders: { ...SETTINGS.senders, value: [] }, unpaid: { ...SETTINGS.unpaid, value: false }, word: { ...SETTINGS.word, value: "invoice" } };
  assert.equal((resolveSettings(given.what.steps, none)[0] as any).input.query, "in:inbox newer_than:7d invoice");
  assert.deepEqual(kept.list.where, [{ field: "from", contains: ["PostNL", "DHL"] }]);
  const one = (resolveSettings(given.what.steps, { ...SETTINGS, senders: { ...SETTINGS.senders, value: ["PostNL"] }, leave: { ...SETTINGS.leave, value: ["Coolblue"] } })[1] as any).list.where;
  assert.deepEqual(one, [{ field: "from", contains: "PostNL" }, { not: { field: "subject", contains: "Coolblue" } }]);
  assert.equal("where" in (resolveSettings(given.what.steps, none)[1] as any).list, false);
  const where = (c: object, settings = SETTINGS) => (resolveSettings([{ id: "s", list: { from: [], where: [c], limit: 1 } }], settings)[0] as any).list.where;
  assert.deepEqual(where({ field: "region", equals: { $setting: "region" } }), [{ field: "region", equals: "zuid" }]);
  assert.deepEqual(where({ field: "region", in: [{ $setting: "region" }, "heel Nederland"] }), [{ field: "region", in: ["zuid", "heel Nederland"] }]);
  assert.deepEqual(where({ field: "from", in: { $setting: "senders" } }), [{ field: "from", in: ["PostNL", "DHL"] }]);
  assert.equal(where({ field: "subject", equals: { $setting: "word" } }), undefined, "an empty text leaves its condition out");
  assert.deepEqual(given.what.steps[0].input.limit, { $setting: "days" });
});

test("a quoted item loses quotes, backslashes, brackets, braces and line breaks; empty ones are left out", () => {
  assert.equal(quotedItem('Post"NL'), '"Post NL"');
  assert.equal(quotedItem("a\\b (c) {d}\ne"), '"a b c d e"');
  assert.equal(quotedItem(' "() '), "");
  assert.equal(queryText([{ setting: "s", prefix: "from:(", join: " OR ", suffix: ")", quote: true }], () => ['"', "DHL"]), 'from:("DHL")');
  assert.equal(queryText(["a", { setting: "s", prefix: " b" }], () => undefined), "a", "a setting that is not there gives nothing");
});

test("a task with settings: checked with their values in, its references kept; each setting, value and reference refused in words when wrong", () => {
  const saved = parseTask(parcels(), NOW);
  assert.deepEqual((saved.what as any).steps[0].input.limit, { $setting: "days" }, "the task keeps its references");
  assert.equal(stepsAgainst(saved, catalog), undefined);
  assert.equal(stepsAgainst(parseTask(parcels((t) => (t.what.steps[1].list.where[0].field = "score")), NOW), catalog), `The list step "kept"'s where[0] tests "score" with "contains", and it is number, not a text.`);
  assert.equal(refusal(() => parseTask(parcels((t) => (t.what.steps[0].input.limit = { $setting: "count" })), NOW)), 'what.steps[0].input.limit takes the setting "count", which is not one of its settings.');
  assert.equal(refusal(() => parseTask(parcels((t) => delete t.settings), NOW)), 'what.steps[0].input.query.$query[1] takes the setting "senders", which is not there: it has no settings.');
  assert.equal(refusal(() => parseTask(parcels((t) => (t.what.steps[1].list.where[0] = { field: "from", equals: { $setting: "senders" } })), NOW)), 'what.steps[1].list.where[0].equals takes the setting "senders", a list, and takes only a text or a number or a choice or a toggle there.');
  assert.equal(refusal(() => parseTask(parcels((t) => (t.what.steps[1].list.where[0] = { all: [{ field: "from", contains: { $setting: "senders" } }] })), NOW)), "what.steps[1].list.where[0].all[0].contains takes a setting, and a setting goes only into a read's input, a step's each (a list), or a list step's where: a condition's equals, contains or in, or the days of its before or after, in the list or under its not.");
  assert.equal(refusal(() => parseTask(parcels((t) => (t.what.steps[0].each = { $from: "x", items: "items", limit: 2, where: { field: "from", equals: { $setting: "region" } } })), NOW)), "what.steps[0].each.where.equals takes a setting, and a setting goes only into a read's input, a step's each (a list), or a list step's where: a condition's equals, contains or in, or the days of its before or after, in the list or under its not.");
  assert.equal(refusal(() => parseTask(parcels((t) => (t.check = { read: { account: "acc-mail", operation: "search.list", input: { query: { $setting: "word" } } }, items: "items", id: "id", wake: ["new"] })), NOW)), "check takes a setting, and a setting goes only into a step: the check beforehand reads as it is.");
  assert.equal(refusal(() => parseTask(parcels((t) => (t.settings.days.value = 90)), NOW)), "settings.days.value is a number from 1 to 60.");
  assert.equal(refusal(() => parseTask(parcels((t) => (t.settings.region.value = "oost")), NOW)), 'settings.region.value is one of "noord", "zuid".');
  assert.equal(refusal(() => parseTask(parcels((t) => (t.settings.senders.value = [...Array(21).keys()].map(String))), NOW)), "settings.senders.value is a list of at most 20 texts.");
  assert.equal(refusal(() => parseTask(parcels((t) => (t.settings.senders.value = ["DHL", "DHL"])), NOW)), "settings.senders.value has the same item twice.");
  assert.equal(refusal(() => parseTask(parcels((t) => (t.settings.region.options = t.settings.region.options.slice(0, 1))), NOW)), 'settings.region is a choice: "options" holds 2 to 30 of them.');
  assert.equal(refusal(() => parseTask(parcels((t) => (t.settings.word.min = 1)), NOW)), 'settings.word has "min", which only a number has.');
  assert.equal(refusal(() => parseTask(parcels((t) => (t.settings.days.colour = "red")), NOW)), 'settings.days has "colour", which a setting does not have.');
  assert.equal(refusal(() => parseTask(parcels((t) => (t.settings.Days = t.settings.days)), NOW)), "settings has \"Days\", and a setting's name is a short word: a small letter, then small letters, digits or -.");
  assert.equal(refusal(() => parseTask(parcels((t) => delete t.settings.unpaid.value), NOW)), 'settings.unpaid needs "value".');
  assert.equal(settingValueWrong({ kind: "list", label: "Pick", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] }, ["c"]), 'is a list of its options\' values: "a", "b"');
});

test("contains a list: any of its texts, in any case; checked as a condition", () => {
  assert.equal(meets({ from: "PostNL Pakketten" }, { field: "from", contains: ["dhl", "postnl"] }), true);
  assert.equal(meets({ from: "Coolblue" }, { field: "from", contains: ["dhl", "postnl"] }), false);
  assert.equal(meets({ from: "Coolblue" }, { not: { field: "from", contains: ["dhl", "postnl"] } }), true);
  const step = (contains: unknown) => ({ name: "t", kind: "fixed run", accounts: ["acc-mail"], when: "by hand", what: { steps: [
    { id: "mail", account: "acc-mail", operation: "search.list", input: { query: "x" } },
    { id: "kept", list: { from: [{ $from: "mail", items: "items" }], where: [{ field: "from", contains }], limit: 5 } }] } });
  parseTask(step(["a", "b"]), NOW);
  assert.match(refusal(() => parseTask(step([]), NOW)), /"contains" a text of 1 to 200 characters, or a list of 1 to 20 of them/);
  assert.match(refusal(() => parseTask(step(["a", ""]), NOW)), /"contains" a text of 1 to 200 characters, or a list of 1 to 20 of them/);
});

test("review round 1 (S1, S4, S5, S6): a step that is no object, a condition whose setting is empty, the names n and account, inherited names", () => {
  assert.match(refusal(() => parseTask(parcels((t) => (t.what.steps = [null])), NOW)), /^what\.steps\[0\]/);
  const ghost = parseTask(parcels((t) => (t.what.steps[1].list.where[1] = { not: { field: "nosuch", contains: { $setting: "leave" } } })), NOW);
  assert.equal(stepsAgainst(ghost, catalog), `The list step "kept"'s where[1].not tests "nosuch", which the items do not have.`);
  assert.match(refusal(() => parseTask(parcels((t) => (t.what.steps[1].list.where[1] = { field: "subject", contains: { $setting: "leave" }, above: 3 })), NOW)), /where\[1\] has exactly one test/);
  for (const id of ["n", "account"]) {
    assert.equal(refusal(() => parseTask(parcels((t) => (t.settings[id] = { kind: "text", label: "X", value: "x" })), NOW)), `settings has "${id}", a name the words of a tile use for something else ({n} a list's count, {account.<source>} an account): name it otherwise.`);
  }
  assert.equal(refusal(() => parseTask(parcels((t) => ((t.settings = {}), (t.what.steps = [{ id: "mail", account: "acc-mail", operation: "search.list", input: { query: { $setting: "constructor" } } }]))), NOW)), 'what.steps[0].input.query takes the setting "constructor", which is not there: it has no settings.');
  assert.equal(resolveSettings([{ id: "a", account: "x", operation: "y", input: { q: { $setting: "toString" } } }], {})[0]!.input.q, undefined);
});

test("a number setting gives a before's or after's days; empty, the condition is left out; elsewhere, or not a number, it is refused", () => {
  const soon = (change: (t: any) => void = () => {}) => parcels((t) => {
    t.what.steps[1].list.where = [{ field: "subject", contains: "Order" }, { not: { field: "at", after: "now", days: { $setting: "days" } } }];
    change(t);
  });
  const resolved = resolveSettings((parseTask(soon(), NOW).what as any).steps, SETTINGS) as any[];
  assert.deepEqual(resolved[1].list.where[1], { not: { field: "at", after: "now", days: 7 } });
  const empty = resolveSettings((parseTask(soon(), NOW).what as any).steps, { ...SETTINGS, days: { ...SETTINGS.days!, value: "" as unknown as number } }) as any[];
  assert.deepEqual(empty[1].list.where, [{ field: "subject", contains: "Order" }], "an empty number leaves the condition out");
  assert.equal(refusal(() => parseTask(soon((t) => (t.what.steps[1].list.where[1] = { field: "at", after: "now", days: { $setting: "word" } })), NOW)),
    'what.steps[1].list.where[1].days takes the setting "word", a text, and takes only a number there.');
  assert.equal(refusal(() => parseTask(soon((t) => (t.what.steps[1].list.where[1] = { field: "score", above: 2, days: { $setting: "days" } })), NOW)),
    'what.steps[1].list.where[1].days takes a setting, and only a condition with "before" or "after" takes days.');
});

const UTRECHT = { name: "Utrecht", region: "Utrecht", country: "Nederland", latitude: 52.0908, longitude: 5.1222 };

test("a place setting: a read's input takes one of its fields, and the task keeps the reference", () => {
  const steps = [{ id: "now", account: "acc-weather", operation: "forecast.now", input: {
    lat: { $setting: "place", field: "latitude" }, lon: { $setting: "place", field: "longitude" }, near: { $setting: "place", field: "name" }, area: { $setting: "place", field: "region" },
  } }];
  const place: Record<string, TaskSetting> = { place: { kind: "place", label: "Place", value: UTRECHT } };
  assert.deepEqual(resolveSettings(steps, place)[0]!.input, { lat: 52.0908, lon: 5.1222, near: "Utrecht", area: "Utrecht" });
  assert.equal(resolveSettings(steps, { place: { ...place.place!, value: { ...UTRECHT, region: null } } })[0]!.input.area, null, "a place without a region gives null");
  const task = parseTask({ name: "Weather", kind: "fixed run", accounts: ["acc-weather"], when: "by hand", settings: place, what: { steps } }, NOW);
  assert.deepEqual((task.what as any).steps[0].input.lat, { $setting: "place", field: "latitude" });
});

test("a place setting goes only into a read's input, with a field: refused without one, with one on another setting, in words built of parts, and in a condition", () => {
  const defs: Record<string, SettingDefinition> = { place: { kind: "place", label: "Place" }, word: { kind: "text", label: "Word" } };
  const read = (input: object) => [{ id: "now", source: "weather", operation: "forecast.now", input }];
  const where = (c: object) => [read({})[0], { id: "near", list: { from: [{ $from: "now", items: "items" }], where: [c], limit: 5 } }];
  const fields = '"field" one of "latitude", "longitude", "name", "region", "country".';
  assert.equal(settingRefsWrong(read({ lat: { $setting: "place", field: "latitude" }, q: { $setting: "word" } }), defs, "steps"), undefined);
  assert.equal(settingRefsWrong(read({ lat: { $setting: "place" } }), defs, "steps"), `steps[0].input.lat takes the place "place": it gives one of its fields, ${fields}`);
  assert.equal(settingRefsWrong(read({ lat: { $setting: "place", field: "altitude" } }), defs, "steps"), `steps[0].input.lat takes the place "place": it gives one of its fields, ${fields}`);
  assert.equal(settingRefsWrong(read({ q: { $setting: "word", field: "name" } }), defs, "steps"), 'steps[0].input.q has "field", which only a place\'s setting has.');
  assert.equal(settingRefsWrong(read({ lat: { $setting: "place", field: "latitude", round: 2 } }), defs, "steps"), 'steps[0].input.lat is { "$setting": "<a setting\'s name>" }, with "field" for a place, and nothing else.');
  assert.equal(settingRefsWrong(read({ q: { $query: ["near ", { setting: "place" }] } }), defs, "steps"), 'steps[0].input.q.$query[1] takes the setting "place", a place, and takes only a text or a list or a number or a choice or a toggle there.');
  assert.equal(settingRefsWrong(where({ field: "city", equals: { $setting: "place" } }), defs, "steps"), 'steps[1].list.where[0].equals takes the setting "place", a place, and takes only a text or a number or a choice or a toggle there.');
  assert.equal(settingRefsWrong(where({ field: "city", equals: { $setting: "place", field: "name" } }), defs, "steps"), 'steps[1].list.where[0].equals is { "$setting": "<a setting\'s name>" } and nothing else.');
  assert.equal(settingRefsWrong(where({ field: "city", in: [{ $setting: "place" }, "Zeist"] }), defs, "steps"), 'steps[1].list.where[0].in[0] takes the setting "place", a place, and takes only a text or a number or a choice or a list there.');
});

test("a place's value is one as the source places gives it: a name, a region and a country or null, a latitude and a longitude in range", () => {
  const def: SettingDefinition = { kind: "place", label: "Place" };
  const wrong = 'is a place as the source places gives it: { "name", "region", "country", "latitude", "longitude" }';
  assert.equal(settingValueWrong(def, UTRECHT), undefined);
  assert.equal(settingValueWrong(def, { ...UTRECHT, region: null, country: null }), undefined);
  for (const value of ["Utrecht", null, [UTRECHT], { ...UTRECHT, latitude: 91 }, { ...UTRECHT, longitude: -181 }, { ...UTRECHT, latitude: "52.09" }, { ...UTRECHT, name: " " },
    { ...UTRECHT, name: "Utrecht\nZeist" }, { ...UTRECHT, country: "x".repeat(101) }, { ...UTRECHT, height: 5 }, { name: "Utrecht", latitude: 52, longitude: 5 }]) {
    assert.equal(settingValueWrong(def, value), wrong, JSON.stringify(value));
  }
});

test("a tile's words take a place's name, region and country; a field it is not there for empty, another field and the place whole left as they are", () => {
  const settings: Record<string, TaskSetting> = { place: { kind: "place", label: "Place", value: { ...UTRECHT, region: null } } };
  assert.equal(settingWords("{place.name}, {place.country}", settings), "Utrecht, Nederland");
  assert.equal(settingWords("{place.name} ({place.region})", settings), "Utrecht ()");
  assert.equal(settingWords("{place} at {place.latitude}", settings), "{place} at {place.latitude}");
});
