import assert from "node:assert/strict";
import { test } from "node:test";
import { Plain } from "../src/widget/errors.ts";
import { catalogFrom, flowsOf, listed, stepsAgainst } from "../src/widget/steps.ts";
import { parseTask, type ListStep, type Task } from "../src/widget/tasks.ts";
import { parseTile, resolveTile, tileAgainst } from "../src/widget/tiles.ts";
import { conditionWords } from "../src/widget/values.ts";

const NOW = Date.parse("2026-12-01T12:00:00Z");
const AT = { now: NOW, timeZone: "Europe/Amsterdam" };
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [EMERCE, FD, HOLIDAYS, MAIL, WEATHER] = [id(1), id(2), id(3), id(4), id(5)];
const account = (accountId: string, source: string, name: string) => ({ id: accountId, source, name, settings: {}, addedAt: "2026-11-20T10:00:00.000Z" });
const ACCOUNTS = [account(EMERCE, "feeds", "Emerce"), account(FD, "feeds", "FD"), account(HOLIDAYS, "school-holidays", "School holidays"), account(MAIL, "webmail", "test mailbox"), account(WEATHER, "weather", "Weather")];
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const list = (item: Record<string, unknown>) => ({ type: "array", items: object(item) });
const read = (source: string, opId: string, output: unknown, input: unknown = { type: "object" }, effect = "read") =>
  ({ source, id: opId, title: opId, description: "", effect, digest: `d-${opId}`, input, output, on: [] });
const time = { type: "string", format: "date-time" };
const OPERATIONS = [
  read("feeds", "items.list", object({ items: list({ title: { type: "string" }, published: time, link: { type: "string" } }) })),
  read("school-holidays", "holidays.list", object({ years: list({ schoolyear: { type: "string" }, holidays: list({ name: { type: "string" }, regions: list({ region: { type: "string" }, start: time, end: time }) }) }) })),
  read("weather", "forecast.hours", object({ hours: list({ at: time, temperature: { type: "number" }, symbol: { type: ["string", "null"] }, rain: { type: ["number", "null"] } }) })),
  read("webmail", "mail.send", object({ id: { type: "string" } }), object({ to: { type: "string" }, body: { type: "string" } }, []), "action"),
];
const catalog = catalogFrom(ACCOUNTS, OPERATIONS);

const feed = (stepId: string, accountId: string) => ({ id: stepId, account: accountId, operation: "items.list", input: { limit: 3 } });
const news = (over: Partial<ListStep["list"]> = {}) => ({ id: "news", list: { from: [{ $from: "emerce", items: "items", tag: { source: "Emerce" } }, { $from: "fd", items: "items", tag: { source: "FD" } }], orderBy: { field: "published", dir: "desc" }, limit: 4, ...over } });
const task = (steps: object[], accounts = [EMERCE, FD, HOLIDAYS, MAIL, WEATHER]) => ({ name: "t", kind: "fixed run", what: { steps }, accounts, when: { rrule: "FREQ=HOURLY", timeZone: "Europe/Amsterdam" } });

function save(given: unknown): string {
  try {
    const wrong = stepsAgainst(parseTask(given, NOW), catalog);
    return wrong ? `This task cannot be saved. ${wrong}` : "saved";
  } catch (error) {
    if (error instanceof Plain) return error.message;
    throw error;
  }
}

const item = (title: string, minutesAgo: number) => ({ title, published: new Date(NOW - minutesAgo * 60_000).toISOString(), link: `https://example.org/${minutesAgo}` });
const FEEDS = new Map<string, unknown>([
  ["emerce", { items: [item("Bol opens its ad platform", 52), item("Retail media passes TV", 400), item("Coolblue tests same-day delivery", 1300)] }],
  ["fd", { items: [item("Retailers cut ad spend", 18), item("ECB keeps rates on hold", 70), item("Pension funds move billions", 600)] }],
]);
const holiday = (name: string, regions: Array<[string, string, string]>) => ({ name, regions: regions.map(([region, start, end]) => ({ region, start: `${start}T00:00:00+01:00`, end: `${end}T00:00:00+01:00` })) });
const HOLIDAY_DATA = { years: [
  { schoolyear: "2026-2027", holidays: [
    holiday("Herfstvakantie", [["noord", "2026-10-17", "2026-10-25"], ["zuid", "2026-10-10", "2026-10-18"]]),
    holiday("Kerstvakantie", [["heel Nederland", "2026-12-19", "2027-01-03"]]),
    holiday("Voorjaarsvakantie", [["noord", "2027-02-20", "2027-02-28"], ["zuid", "2027-02-06", "2027-02-14"]]),
    holiday("Meivakantie", [["heel Nederland", "2027-04-24", "2027-05-02"]]),
  ] },
  { schoolyear: "2027-2028", holidays: [holiday("Herfstvakantie", [["zuid", "2027-10-16", "2027-10-24"]])] },
] };
const NEXT = { id: "next", list: {
  from: [{ $from: "holidays", items: "years.holidays.regions", carry: ["name", "schoolyear"] }],
  where: [{ field: "region", in: ["zuid", "heel Nederland"] }, { field: "end", after: "now" as const }],
  orderBy: { field: "start", dir: "asc" as const }, limit: 3,
} };

test("a list step merges lists with their tags, then where, then sorts, then keeps the first few, always in that order", () => {
  const steps = [feed("emerce", EMERCE), feed("fd", FD), news()];
  assert.equal(save(task(steps)), "saved");
  const step = (parseTask(task(steps), NOW).what as { steps: ListStep[] }).steps[2]!;
  assert.deepEqual((listed(step, FEEDS, AT).items as Array<{ title: string; source: string }>).map((i) => [i.source, i.title]),
    [["FD", "Retailers cut ad spend"], ["Emerce", "Bol opens its ad platform"], ["FD", "ECB keeps rates on hold"], ["Emerce", "Retail media passes TV"]]);
  const lastDay = { ...step, list: { limit: 4, orderBy: step.list.orderBy, where: [{ field: "published", after: "now" as const, days: -0.5 }], from: step.list.from } };
  assert.equal(listed(lastDay, FEEDS, AT).items.length, 4);
  assert.deepEqual(listed({ ...lastDay, list: { ...lastDay.list, limit: 50 } }, FEEDS, AT).items.length, 5, "the last 12 hours: the item of 900 minutes ago is out");
  assert.deepEqual((listed({ ...step, list: { from: step.list.from, limit: 2 } }, FEEDS, AT).items as Array<{ title: string }>).map((i) => i.title), ["Bol opens its ad platform", "Retail media passes TV"]);
  assert.equal(Object.hasOwn((FEEDS.get("emerce") as { items: object[] }).items[0]!, "source"), false);
});

test("a list step reaches into lists of lists and carries the outer fields it names: the next school holidays in the south", () => {
  const steps = [{ id: "holidays", account: HOLIDAYS, operation: "holidays.list" }, NEXT];
  assert.equal(save(task(steps)), "saved");
  const got = listed(NEXT, new Map([["holidays", HOLIDAY_DATA]]), AT).items as Array<Record<string, string>>;
  assert.deepEqual(got.map((h) => [h.name, h.region, h.start.slice(0, 10), h.schoolyear]), [
    ["Kerstvakantie", "heel Nederland", "2026-12-19", "2026-2027"],
    ["Voorjaarsvakantie", "zuid", "2027-02-06", "2026-2027"],
    ["Meivakantie", "heel Nederland", "2027-04-24", "2026-2027"],
  ]);
  const during = Date.parse("2026-12-24T12:00:00Z");
  assert.equal((listed(NEXT, new Map([["holidays", HOLIDAY_DATA]]), { ...AT, now: during }).items[0] as { name: string }).name, "Kerstvakantie");
  const own = { ...NEXT, list: { ...NEXT.list, from: [{ $from: "holidays", items: "years.holidays", carry: ["schoolyear"] }], where: undefined, orderBy: undefined } };
  assert.equal((listed(own, new Map([["holidays", HOLIDAY_DATA]]), AT).items[0] as { name: string; schoolyear: string }).schoolyear, "2026-2027");
  assert.throws(() => listed(NEXT, new Map([["holidays", { years: "none" }]]), AT), (e: unknown) => e instanceof Plain && e.message === 'the step "holidays" gave no list at "years.holidays.regions"');
  assert.deepEqual(listed(NEXT, new Map([["holidays", { years: [] }]]), AT).items, [], "an empty list is a list");
});

test("a list step is refused in words when its shape, its lists, its conditions or its order do not fit", () => {
  const holidays = { id: "holidays", account: HOLIDAYS, operation: "holidays.list" };
  const withWhere = (where: unknown[]) => task([holidays, { ...NEXT, list: { ...NEXT.list, where } }]);
  const refusals: Array<[object, string]> = [
    [task([news()]), 'what.steps[0].list.from[0].$from names "emerce", which is no earlier step of "news".'],
    [task([feed("emerce", EMERCE), feed("fd", FD), { id: "news", list: { from: [{ $from: "emerce", items: "items" }] } }]), 'what.steps[2].list needs "limit".'],
    [task([feed("emerce", EMERCE), feed("fd", FD), news({ limit: 51 })]), "what.steps[2].list.limit must be at most 50."],
    [task([holidays, { ...NEXT, list: { ...NEXT.list, from: [{ $from: "holidays", items: "years.0.holidays" }] } }]), "what.steps[1].list.from[0].items must be a dotted path, such as items or years.holidays."],
    [task([holidays, { ...NEXT, list: { ...NEXT.list, from: [{ $from: "holidays", items: "years", carry: ["a.b"] }] } }]), 'what.steps[1].list.from[0].carry names fields of the outer items by their names, such as name or { "field": "name", "as": "listName" }: "a.b" is not one.'],
    [withWhere([{ field: "region", or: ["zuid"] }]), `what.steps[1].list.where[0] has "or", which a condition has not: a condition is ${conditionWords(true)}; no expression.`],
    [withWhere([{ field: "end", after: "now", before: "now" }]), 'what.steps[1].list.where[0] has exactly one test of "equals", "in", "above", "below", "contains", "matches", "after", "before", "day", "weekday", and it has 2: "after", "before"; combine tests with "all", "any" or "not".'],
    [withWhere([{ field: "price > 5", equals: true }]), 'what.steps[1].list.where[0] has the expression "price > 5" as its field: write the test as a key, such as { "field": "price", "above": 5 }.'],
    [withWhere([{ field: "region", equals: "> 5" }]), 'what.steps[1].list.where[0] has the expression "> 5": write the test as a key, such as { "field": "price", "above": 5 }.'],
    [withWhere([{ field: "end", after: "2026-12-01" }]), 'what.steps[1].list.where[0] "after" is "now" (with "days" to move it), not a date: the condition is judged when the task runs.'],
    [withWhere([{ field: "region", equals: "zuid", days: 2 }]), 'what.steps[1].list.where[0] has "days", which only "after" or "before" takes.'],
    [withWhere([1, 2, 3, 4, 5].map(() => ({ field: "region", equals: "zuid" }))), "what.steps[1].list.where must hold at most 4 items."],
    [task([holidays, { ...NEXT, list: { ...NEXT.list, from: [{ $from: "holidays", items: "years.schoolyear" }] } }]), 'The list step "next" takes the list at "years.schoolyear" of the step "holidays", which holidays.list on School holidays does not give as a list.'],
    [task([holidays, { ...NEXT, list: { ...NEXT.list, from: [{ $from: "holidays", items: "years.holidays.regions", carry: ["colour"] }] } }]), 'The list step "next" carries "colour" onto the items of "years.holidays.regions", and no item around them has it.'],
    [task([feed("emerce", EMERCE), feed("fd", FD), news({ from: [{ $from: "emerce", items: "items", tag: { title: "Emerce" } }] })]), 'The list step "news" tags the items of the step "emerce" with "title", which they have already: name the tag another field, such as source.'],
    [withWhere([{ field: "colour", equals: "red" }]), 'The list step "next"\'s where[0] tests "colour", which the items do not have.'],
    [withWhere([{ field: "region", above: 3 }]), 'The list step "next"\'s where[0] tests "region" with "above", and it is string, not a number.'],
    [withWhere([{ field: "region", after: "now" }]), 'The list step "next"\'s where[0] tests "region" with "after", and it is no time: only a field the read gives as a date.'],
    [task([holidays, { ...NEXT, list: { ...NEXT.list, orderBy: { field: "colour", dir: "asc" } } }]), 'The list step "next" orders by "colour", which the items do not have.'],
  ];
  for (const [given, words] of refusals) assert.equal(save(given), `This task cannot be saved. ${words}`);
  const counted = [{ id: "posts", account: MAIL, operation: "posts.list" }, { id: "busy", list: { from: [{ $from: "posts", items: "items" }], where: [{ field: "comments", above: 10 }], totals: { all: { sum: "comments" } }, limit: 3 } }];
  const withPosts = catalogFrom(ACCOUNTS, [...OPERATIONS, read("webmail", "posts.list", object({ items: list({ comments: { type: "integer" } }) }))]);
  assert.equal(stepsAgainst(parseTask(task(counted), NOW), withPosts), undefined);
  assert.equal(save(withWhere([{ field: "name", contains: "kerst" }])), "saved");
  assert.equal(save(task([feed("emerce", EMERCE), feed("fd", FD), news({ where: [{ field: "source", equals: "FD" }] })])), "saved");
});

test("a list step makes no call, needs no account, and a later step that sends from it is a flow from every account it took from", () => {
  const send = { id: "send", account: MAIL, operation: "mail.send", input: { to: "me@example.org", body: { $item: "title" } }, each: { $from: "news", items: "items", limit: 2 } };
  const parsed = parseTask(task([feed("emerce", EMERCE), feed("fd", FD), news(), send]), NOW);
  assert.equal(stepsAgainst(parsed, catalog), undefined);
  assert.deepEqual(flowsOf(parsed), [
    { from: { account: EMERCE, operation: "items.list", path: "items[].title" }, to: { account: MAIL, operation: "mail.send", input: "body" } },
    { from: { account: FD, operation: "items.list", path: "items[].title" }, to: { account: MAIL, operation: "mail.send", input: "body" } },
  ]);
  const again = { id: "again", list: { from: [{ $from: "news", items: "items" }], limit: 1 } };
  const through = parseTask(task([feed("emerce", EMERCE), feed("fd", FD), news(), again, { ...send, each: { $from: "again", items: "items", limit: 1 } }]), NOW);
  assert.deepEqual(flowsOf(through).map((f) => f.from.account), [EMERCE, FD]);
});

test("a tile maps a list step's items, checked against what its lists give", () => {
  const parsed = parseTask(task([feed("emerce", EMERCE), feed("fd", FD), news()]), NOW) as Task;
  const tile = (parts: unknown[]) => parseTile({ task: "t", view: { type: "repeat", items: { $from: "news", path: "items" }, limit: 4, item: { type: "text", parts } } });
  assert.equal(tileAgainst(tile([{ $item: "title" }, " · ", { $item: "source" }, " · ", { $item: "published", as: "time" }]), parsed, catalog), undefined);
  assert.equal(tileAgainst(tile([{ $item: "headline" }]), parsed, catalog), 'view.item.parts[0] takes "headline" of each item, which the list does not give.');
});

const THURSDAY = Date.parse("2026-12-03T06:00:00Z");
const HOURS = { hours: [...Array(48).keys()].map((h) => THURSDAY + h * 3_600_000).concat([...Array(16).keys()].map((k) => THURSDAY + (48 + 6 * k) * 3_600_000)).map((t) => {
  const hour = new Date(t).getUTCHours();
  const day = new Date(t).getUTCDay();
  return { at: new Date(t).toISOString(), temperature: day * 2 + (hour >= 12 && hour < 18 ? 4 : 0), symbol: "cloudy", rain: day === 0 ? 1.5 : 0 };
}) };
const WEEKEND = { id: "weekend", list: {
  from: [{ $from: "forecast", items: "hours" }],
  where: [{ field: "at", weekday: ["sat", "sun"] as Array<"sat" | "sun"> }],
  group: { by: "at", per: "day" as const },
  totals: { low: { min: "temperature" }, high: { max: "temperature" }, rain: { sum: "rain" }, steps: { count: true as const } },
  orderBy: { field: "key", dir: "asc" as const }, limit: 2,
} };
const forecast = { id: "forecast", account: WEATHER, operation: "forecast.hours", input: {} };

test("a list step groups per day and totals each group: the weekend's weather, low, high and rain per day", () => {
  assert.equal(save(task([forecast, WEEKEND])), "saved");
  assert.deepEqual(listed(WEEKEND, new Map([["forecast", HOURS]]), { now: THURSDAY, timeZone: "Europe/Amsterdam" }).items, [
    { key: "2026-12-05", low: 10, high: 16, rain: 0, steps: 10 },
    { key: "2026-12-06", low: 0, high: 4, rain: 6, steps: 4 },
  ]);
  const rain = { id: "rain", list: { from: [{ $from: "forecast", items: "hours" }], where: [{ field: "rain", above: 0 }], totals: { mm: { sum: "rain" }, first: { min: "at" }, wet: { count: true as const } }, limit: 1 } };
  assert.equal(save(task([forecast, rain])), "saved");
  const got = listed(rain, new Map([["forecast", HOURS]]), { now: THURSDAY, timeZone: "UTC" });
  assert.deepEqual([got.items.length, got.totals], [1, { mm: 6, first: "2026-12-06T00:00:00.000Z", wet: 4 }]);
  assert.deepEqual(listed({ ...rain, list: { ...rain.list, where: [{ field: "rain", above: 100 }] } }, new Map([["forecast", HOURS]]), { now: THURSDAY, timeZone: "UTC" }).totals, { mm: null, first: null, wet: 0 });
});

test("a list step groups dates without a time per their own day in every time zone", () => {
  const days = { days: [{ at: "2026-12-05", rain: 1 }, { at: "2026-12-05", rain: 2 }, { at: "2026-12-06", rain: 4 }] };
  const step = { id: "wet", list: { from: [{ $from: "forecast", items: "days" }], group: { by: "at", per: "day" as const }, totals: { rain: { sum: "rain" } }, orderBy: { field: "key", dir: "asc" as const }, limit: 5 } };
  for (const timeZone of ["Europe/Amsterdam", "America/New_York"]) {
    assert.deepEqual(listed(step, new Map([["forecast", days]]), { now: THURSDAY, timeZone }).items, [{ key: "2026-12-05", rain: 3 }, { key: "2026-12-06", rain: 4 }], timeZone);
  }
});

test("a group, a total and an order after a group are refused in words when they do not fit what the read gives", () => {
  const weekend = (over: object) => task([forecast, { ...WEEKEND, list: { ...WEEKEND.list, ...over } }]);
  const refusals: Array<[object, string]> = [
    [weekend({ group: { by: "colour" } }), 'The list step "weekend" groups by "colour", which the items do not have.'],
    [weekend({ group: { by: "symbol", per: "day" }, orderBy: undefined }), 'The list step "weekend" groups "symbol" per day, and it is no time: only a field the read gives as a date.'],
    [weekend({ totals: { sky: { sum: "symbol" } }, orderBy: undefined }), 'The list step "weekend"\'s total "sky" takes the sum of "symbol", which is string or null, not a number.'],
    [weekend({ totals: { sky: { max: "symbol" } }, orderBy: undefined }), 'The list step "weekend"\'s total "sky" takes the max of "symbol", which is neither a number nor a time.'],
    [weekend({ totals: { wind: { max: "wind" } }, orderBy: undefined }), 'The list step "weekend"\'s total "wind" takes the max of "wind", which the items do not have.'],
    [weekend({ orderBy: { field: "temperature", dir: "desc" } }), 'The list step "weekend" orders by "temperature", which its groups do not have: they have "key", "low", "high", "rain", "steps".'],
    [weekend({ totals: { key: { count: true } }, orderBy: undefined }), 'what.steps[1].list.totals has "key", the name of a group\'s value: name the total another word.'],
    [weekend({ totals: { rain: { sum: "rain", max: "rain" } } }), 'what.steps[1].list.totals.rain must be one of { "sum": "<field>" }, { "average": "<field>" }, { "min": "<field>" }, { "max": "<field>" } (of numbers; min and max of times too) or { "count": true }.'],
  ];
  for (const [given, words] of refusals) assert.equal(save(given), `This task cannot be saved. ${words}`);
});

test("a tile maps a group's key and totals, and a figure a total beside the items; a later step's flow goes back to the read", () => {
  const parsed = parseTask(task([forecast, WEEKEND]), NOW) as Task;
  const rows = (children: unknown[]) => parseTile({ task: "t", view: { type: "repeat", items: { $from: "weekend", path: "items" }, limit: 2, item: { type: "row", children } } });
  assert.equal(tileAgainst(rows([{ type: "text", value: { $item: "key", as: "time" } }, { type: "text", value: { $item: "high", as: "number", unit: "celsius" } }, { type: "text", value: { $item: "rain", as: "number", unit: "millimeter" } }]), parsed, catalog), undefined);
  assert.equal(tileAgainst(rows([{ type: "text", value: { $item: "temperature", as: "number" } }]), parsed, catalog), 'view.item.children[0].value takes "temperature" of each item, which the list does not give.');
  const rain = { id: "rain", list: { from: [{ $from: "forecast", items: "hours" }], totals: { mm: { sum: "rain" } }, limit: 1 } };
  const figure = parseTile({ task: "t", view: { type: "text", role: "figure", value: { $from: "rain", path: "totals.mm", as: "number", unit: "millimeter" } } });
  assert.equal(tileAgainst(figure, parseTask(task([forecast, rain]), NOW) as Task, catalog), undefined);
  const send = { id: "send", account: MAIL, operation: "mail.send", input: { body: { $from: "rain", path: "totals.mm" } } };
  assert.deepEqual(flowsOf(parseTask(task([forecast, rain, send]), NOW)), [{ from: { account: WEATHER, operation: "forecast.hours", path: "hours[]" }, to: { account: MAIL, operation: "mail.send", input: "body" } }]);
});

test("a count's where may be any condition; { field } alone is still true; sharing lists every text a condition or a tag holds", () => {
  const parsed = parseTask(task([feed("emerce", EMERCE)]), NOW) as Task;
  const figure = (where: unknown) => parseTile({ task: "t", view: { type: "text", role: "figure", value: { count: { $from: "emerce", path: "items", where } } } });
  const either = { any: [{ field: "title", contains: "bol" }, { field: "title", contains: "coolblue" }] };
  assert.equal(tileAgainst(figure(either), parsed, catalog), undefined);
  const result = { task: "t", run: 1, at: NOW, markdown: "", json: { steps: { emerce: FEEDS.get("emerce") } } };
  assert.deepEqual((resolveTile(figure(either), result).view as any).parts, [{ value: { as: "number", value: 2 } }]);
  assert.deepEqual((resolveTile(figure({ not: either }), result).view as any).parts, [{ value: { as: "number", value: 1 } }]);
});

test("a list step carries an outer field under another name, so a card keeps its list's name beside its own", () => {
  const renamed = { id: "named", list: { from: [{ $from: "holidays", items: "years.holidays.regions", carry: [{ field: "name", as: "holiday" }, "schoolyear"] }], limit: 3 } };
  assert.equal(save(task([{ id: "holidays", account: HOLIDAYS, operation: "holidays.list" }, renamed])), "saved");
  const got = listed(renamed, new Map([["holidays", HOLIDAY_DATA]]), AT).items as Array<Record<string, string>>;
  assert.deepEqual(got.map((r) => [r.holiday, r.region, r.schoolyear]), [["Herfstvakantie", "noord", "2026-2027"], ["Herfstvakantie", "zuid", "2026-2027"], ["Kerstvakantie", "heel Nederland", "2026-2027"]]);
  const clash = { ...renamed, list: { ...renamed.list, from: [{ $from: "holidays", items: "years.holidays.regions", carry: [{ field: "name", as: "region" }] }] } };
  assert.equal(save(task([{ id: "holidays", account: HOLIDAYS, operation: "holidays.list" }, clash])),
    'This task cannot be saved. The list step "named" carries "name" as "region" onto the items of the step "holidays", which have "region" already: carry it as another field.');
  const twice = { ...renamed, list: { ...renamed.list, from: [{ $from: "holidays", items: "years.holidays.regions", carry: [{ field: "name", as: "x" }, { field: "schoolyear", as: "x" }] }] } };
  assert.equal(save(task([{ id: "holidays", account: HOLIDAYS, operation: "holidays.list" }, twice])), "This task cannot be saved. what.steps[1].list.from[0].carry keeps two fields under one name.");
  const bad = { ...renamed, list: { ...renamed.list, from: [{ $from: "holidays", items: "years.holidays.regions", carry: [{ field: "name", as: "a.b" }] }] } };
  assert.equal(save(task([{ id: "holidays", account: HOLIDAYS, operation: "holidays.list" }, bad])), "This task cannot be saved. what.steps[1].list.from[0].carry[0] must be as the task schema describes.");
  const plain = { ...renamed, list: { ...renamed.list, from: [{ $from: "holidays", items: "years.holidays.regions", carry: ["school-year"] }] } };
  assert.doesNotMatch(save(task([{ id: "holidays", account: HOLIDAYS, operation: "holidays.list" }, plain])), /carry names fields/, "a name alone keeps the rule it had");
});
