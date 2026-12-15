import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Plain } from "../src/widget/errors.ts";
import { catalogFrom } from "../src/widget/steps.ts";
import { parseTask } from "../src/widget/tasks.ts";
import { BLOCKS, MAX_BLOCKS, MAX_DEPTH, viewWrong, textsOfView, type Block } from "../src/widget/blocks.ts";
import { MAX_RESOLVED, MAX_VALUE, MOST_OPENED, resolveView } from "../src/widget/resolve.ts";
import { itemKey, itemOf, openedItem, openedView, openingList, openInput, parseTile, resolveTile, tileAgainst, type Result } from "../src/widget/tiles.ts";
import { RECIPES } from "../src/widget/recipes.ts";
import { SIZES } from "../src/widget/grid.ts";

const NOW = Date.parse("2026-12-05T09:00:00Z");
function refusal(work: () => unknown): string {
  try {
    work();
  } catch (error) {
    if (!(error instanceof Plain)) throw error;
    return error.message;
  }
  assert.fail("it was accepted");
}
const no = (view: unknown, more: object = {}) => refusal(() => parseTile({ task: "t", view, ...more })).replace("This tile cannot be saved. ", "");
const result = (json: unknown, at = NOW): Result => ({ task: "t", run: 1, at, markdown: "Hello", json });
const resolved = (view: Block, json: unknown, more: object = {}) => resolveView(view, { result: { markdown: "Hello", json }, now: NOW, ...more }) as any;
const list = (item: Block, more: object = {}): Block => ({ type: "repeat", items: { $result: "json.items" }, item, ...more } as Block);

const recipes = path.resolve(import.meta.dirname, "..", "examples", "recipes");
const recipe = (name: string) => JSON.parse(readFileSync(path.join(recipes, `${name}.json`), "utf8"));

test("every recipe is a tile that parseTile takes, names a size as its smallest, and resolves on its sample with every value there", () => {
  assert.deepEqual(readdirSync(recipes).map((f) => f.replace(/\.json$/, "")).sort(), Object.keys(RECIPES).sort());
  for (const [name, { line, smallest }] of Object.entries(RECIPES)) {
    const { sample, size, ...given } = recipe(name);
    assert.match(line, /^[A-Z].*\.$/, name);
    assert.ok(SIZES.includes(smallest) && size === smallest, name);
    const tile = parseTile({ task: "t", ...given });
    const shown = JSON.stringify(resolveTile(tile, result({ steps: sample })).view);
    assert.ok(!shown.includes('"value":null') && !shown.includes('"items":[]'), `${name} resolves with every value: ${shown.slice(0, 200)}`);
  }
});

test("a tree is checked by itself: types, props, where a binding may be, and the limits, each refused in words", () => {
  const text = (value: unknown, more: object = {}) => ({ type: "text", value, ...more }) as Block;
  assert.equal(no({ type: "html", value: "<b>x</b>" }), `view is a block of type "html", which there is not: a widget is data only, never HTML or code: "type" is one of ${Object.keys(BLOCKS).map((t) => JSON.stringify(t)).join(", ")}.`);
  assert.equal(no(text("x", { color: "red" })), 'view is a text, which has no "color": a widget names roles and tones, never a colour, a size, a font or markup.');
  assert.equal(no(text("x", { href: "x" })), 'view is a text, which has no "href": its props are "role", "value", "parts", "lines", "tone", "slot", "priority", "tap", "when", "grow", "key".');
  assert.equal(no({ type: "badge" }), 'view is a badge, which needs "value".');
  assert.match(no({ type: "add", text: "Add something" }) ?? "", /^view is a block of type "add", which there is not/);
  assert.equal(no({ type: "text", role: "figure" }), 'view is a text, which needs "value" or "parts".');
  assert.equal(no(text("x", { parts: ["y"] })), 'view has "value" and "parts": one value, or parts of fixed words and values.');
  assert.equal(no(text({ $item: "title" })), 'view.value takes "$item", which holds only inside a list\'s item (a repeat\'s, a timeline\'s, a table\'s, a chart\'s): { "$from": "<step id>", "path": "<dotted path>" } or { "$result": "<dotted path>" }.');
  assert.equal(no(text({ $open: "body" })), 'view.value takes "$open", which holds only in the view of an opened item (detail.open.view).');
  assert.equal(no(text({ $result: "json.n", as: "amount" })), "view.value is an amount: \"currency\" is its currency's code, such as EUR or USD, or where the data has it, such as { \"$item\": \"currency\" }.");
  assert.equal(no(text({ $result: "json.n", as: "text", unit: "celsius" })), 'view.value has "unit", which only a number has.');
  assert.equal(no({ type: "meter", value: "half" }), "view.value is a number, never words: a number as it is, or one from the data with \"as\": \"number\" or \"amount\".");
  assert.equal(no({ type: "meter", value: { $result: "json.n", as: "text" } }), 'view.value is a number or an amount: "as" is "number", "amount".');
  assert.equal(no(text("x", { lines: 9 })), "view.lines is a whole number from 1 to 8.");
  assert.equal(no(text("x", { slot: "x".repeat(31) })), "view.slot is fixed words on one line, not empty, at most 30 characters.");
  assert.equal(no(text("x", { key: "Value" })), "view.key is a short name in small letters, such as value or label.");
  assert.equal(no(text("x", { tap: "close" })), 'view.tap is "open" (the widget, or the tapped item), "run" (the task, by hand) or { "link": <an address from the data> }.');
  assert.equal(no(text("x", { when: { on: { $result: "json.n" } } })), 'view.when is { "on": <the value to test: { "$from": "<step id>", "path": "<dotted path>" } or { "$result": "<dotted path>" }, or a count>, "is": <a condition on it> }.');
  assert.equal(no(list(text({ $item: "t" }), { limit: 51 })), "view.limit is a whole number from 1 to 50.");
  assert.equal(no(list(text({ $item: "t" }), { columns: 2, divide: true })), 'view has "columns" and "divide": items in columns have no lines between them.');
  assert.equal(no({ type: "image", photo: "mars" }), 'view.photo is one of "lake-mcdonald", "sea-of-cloud", "city-blue-hour", "misty-forest", "valley-cloud", "denali".');
  assert.equal(no({ type: "icon" }), 'view is an icon: "site", an address or host from the data, or "symbol", one of "mail", "chat", "bell", "star", "heart", "alert", "check", "clock", "calendar", "pin", "sun", "cloud", "rain", "snow", "wind", "train", "car", "bike", "home", "money", "cart", "chart", "code", "link", "person", "people", "doc", "photo", "music", "play"; one of them.');
  assert.equal(no({ type: "table", items: { $result: "json.items" }, columns: [{ header: "Name", value: { $item: "n" } }] }), 'view.columns is a list of 2 to 6 columns, each { "header": <its fixed words>, "value": <a value of the item>, "tone"?: { <tone>: <when> }, "priority"? }.');
  assert.equal(no({ type: "spark", items: { $result: "json.items" }, value: { $result: "json.n", as: "number" } }), 'view.value is each point\'s value, { "$item": "<dotted path in the item>", "as": "number" }.');
  assert.equal(no(text({ $result: "json.prices", first: "price", last: "price" })), 'view.value has "first" and "last": one of them, the field of the list\'s first or last item.');
  assert.equal(no(text("x", { tone: "red" })), 'view.tone is one of "bad", "hi", "good", "off", or { <tone>: <when> }.');
  assert.equal(no({ type: "dot", tone: { bad: { equals: 1 } } }), 'view.tone holds by a condition only inside a list\'s item (on the item) or on a block with a value of its own: here give a tone as it is, or use "when".');
  assert.match(no(text({ $result: "json.n", as: "number" }, { tone: { bad: { field: "n", above: 1 } } })), /^view\.tone\.bad has "field": here the condition is on the value itself/);
  assert.match(no(list(text({ $item: "t" }, { tone: { bad: { above: 1 } } }))), /^view\.item\.tone\.bad needs "field"/);
  let deep: Block = text("x") as Block;
  for (let i = 1; i < MAX_DEPTH; i++) deep = { type: "col", children: [deep] } as Block;
  parseTile({ task: null, view: deep });
  assert.equal(no({ type: "col", children: [deep] }), `view${".children[0]".repeat(MAX_DEPTH)} nests deeper than ${MAX_DEPTH} blocks: a widget's tree is at most ${MAX_DEPTH} deep.`);
  const wide = (n: number) => ({ type: "col", children: Array.from({ length: n }, () => text("x")) });
  parseTile({ task: null, view: wide(MAX_BLOCKS - 1) });
  assert.equal(no(wide(MAX_BLOCKS)), `view has more than ${MAX_BLOCKS} blocks: keep a widget to ${MAX_BLOCKS}.`);
  assert.equal(viewWrong({ type: "text", parts: ["<script>", { $result: "json.html" }] }), undefined, "fixed words are text, drawn as text");
});

test("a tile: its header, its view, a text widget and a detail, each checked; a shape and a mapping are format 4's", () => {
  assert.equal(refusal(() => parseTile({ task: "t", shape: "figure", mapping: {} })), 'This tile cannot be saved. A tile has no shape or mapping any more: its "view" is a tree of building blocks, such as { "type": "text", "role": "figure", "value": { "$from": "inbox", "path": "unread", "as": "number" } }.');
  assert.equal(refusal(() => parseTile({ task: "t" })), 'This tile cannot be saved. A tile needs "view": a tree of building blocks, such as { "type": "text", "role": "figure", "value": ... }.');
  assert.equal(no({ type: "text", value: "x" }, { label: "x".repeat(31) }), '"label" is the header\'s label: a text of at most 30 characters, not starting or ending with a space; left out when it has none.');
  assert.equal(no({ type: "text", value: "x" }, { source: "gmail" }), 'A tile has no "source": the line with its source comes from the engine, from the task\'s accounts.');
  const greeting = { task: null, kind: "text", view: { type: "text", role: "display", parts: [{ local: "greeting" }, ", ", { local: "name" }, "."] } };
  assert.deepEqual(parseTile(greeting), greeting);
  assert.equal(refusal(() => parseTile({ ...greeting, label: "Hi" })), 'This tile cannot be saved. A text widget is its own words: it has no "label".');
  assert.equal(refusal(() => parseTile({ ...greeting, view: { type: "col", children: [greeting.view, { type: "button", text: "Go" }] } })), "This tile cannot be saved. A text widget is its own words: view.children[1] acts, which it does not.");
  assert.equal(refusal(() => parseTile({ ...greeting, kind: "note" })), 'This tile cannot be saved. "kind" is "text", a text widget, or left out.');
  const mails = list({ type: "text", value: { $item: "subject" }, tap: "open" } as Block);
  const open = { read: { account: "acc-mail", operation: "mail.get", input: { id: { $item: "id" }, format: "text" } }, view: { type: "text", value: { $open: "body" } } };
  parseTile({ task: "t", view: mails, detail: { open } });
  parseTile({ task: "t", view: mails, detail: { view: list({ type: "text", value: { $item: "subject" } } as Block, { limit: 50 }) } });
  assert.equal(no(mails, { detail: {} }), '"detail" is { "view"?: <the widget opened, a tree of blocks>, "open"?: { "read", "view" } }, at least one of them.');
  assert.equal(no({ type: "text", value: "x" }, { detail: { open } }), "detail.open opens an item, and the view has no list: give it a repeat, a timeline or a table of the items to open.");
  assert.equal(no(mails, { detail: { open: { ...open, read: { account: "acc-mail", operation: "mail.get", input: { id: { $from: "x", path: "y" } } } } } }), 'detail.open.read.input.id is the opened item\'s value, { "$item": <a dotted path in the item> }, or a value as it is.');
  assert.equal(no(mails, { detail: { open: { ...open, view: { type: "text", value: { $from: "x", path: "y" }, colour: "red" } } } }), 'detail.open.view is a text, which has no "colour": a widget names roles and tones, never a colour, a size, a font or markup.');
});

test("against its task: each binding a step's output the task has, its type fitting how it is drawn; a list's items against their fields; acting needs an action", () => {
  const object = (properties: Record<string, unknown>) => ({ type: "object", properties, additionalProperties: false });
  const operations = [
    { source: "mail", id: "inbox.list", title: "List inbox", effect: "read", output: object({ items: { type: "array", items: object({ id: { type: "string" }, subject: { type: "string" }, unread: { type: "boolean" }, size: { type: "number" } }) }, total: { type: "number" } }) },
    { source: "mail", id: "mail.get", title: "Open a mail", effect: "read", output: object({ body: { type: "string" } }) },
    { source: "mail", id: "mail.send", title: "Send a mail", effect: "action", output: object({}) },
  ];
  const catalog = catalogFrom([{ id: "acc-mail", source: "mail", name: "anna" }], operations);
  const task = (steps: object[] = [{ id: "inbox", account: "acc-mail", operation: "inbox.list" }]) => parseTask({ name: "t", kind: "fixed run", accounts: ["acc-mail"], when: "by hand", what: { steps } }, NOW);
  const against = (view: unknown, more: object = {}, t = task()) => tileAgainst(parseTile({ task: "t", view, ...more }), t, catalog);
  const repeat = (item: Block, more: object = {}) => ({ type: "repeat", items: { $from: "inbox", path: "items" }, item, ...more });
  assert.equal(against({ type: "text", role: "figure", value: { $from: "inbox", path: "total", as: "number" } }), undefined);
  assert.equal(against({ type: "text", value: { $from: "inbox", path: "count", as: "number" } }), 'view.value takes "count" of the step "inbox", which List inbox on anna does not give.');
  assert.equal(against({ type: "text", value: { $from: "later", path: "count" } }), 'view.value takes the step "later", which the task "t" has not.');
  assert.equal(against({ type: "meter", value: { $from: "inbox", path: "items" } }), "view.value is a number, and the data gives it as array.");
  assert.equal(against(repeat({ type: "text", value: { $item: "sender" } } as Block)), 'view.item.value takes "sender" of each item, which the list does not give.');
  assert.equal(against(repeat({ type: "text", value: { $item: "subject" }, tone: { hi: { field: "unread", equals: true } } } as Block)), undefined);
  assert.equal(against(repeat({ type: "text", value: { $item: "subject" }, tone: { hi: { field: "subject", above: 3 } } } as Block)), 'view.item.tone.hi tests "subject" with "above", and it is string, not a number.');
  assert.equal(against({ type: "text", value: { $from: "inbox", path: "items", last: "subject" } }), undefined);
  assert.equal(against({ type: "text", value: { $from: "inbox", path: "items", last: "from" } }), 'view.value takes "from" of the list\'s items, which they do not give.');
  assert.equal(against({ type: "text", parts: [{ count: { $from: "inbox", path: "items", where: { field: "unread" } } }, " unread"] }), undefined);
  assert.equal(against({ type: "text", value: { $result: "json.n" } }, {}, undefined as any), undefined, "a result's path is not declared beforehand");
  assert.equal(tileAgainst(parseTile({ task: null, view: { type: "text", value: { $result: "json.n" } } }), undefined, catalog), "A tile without a task shows only fixed words and local values: give it its task to show the task's result.");
  const button = { type: "col", children: [{ type: "text", value: "Your reply" }, { type: "button", text: "Send" }] };
  assert.equal(against(button), "This widget's task never asks for an action: a button or an approval strip would do nothing. Give the task an action step, or show it without them.");
  assert.equal(against(button, {}, task([{ id: "inbox", account: "acc-mail", operation: "inbox.list" }, { id: "send", account: "acc-mail", operation: "mail.send", input: {} }])), undefined);
  assert.equal(against({ type: "text", value: "Post it", tap: "run" }), "This widget's task never asks for an action: a button or an approval strip would do nothing. Give the task an action step, or show it without them.");
  assert.equal(no({ type: "button", text: "Approve" }), "view.text starts the task, never approves: it may not say what the approval says (approve, decline, allow, confirm and the like); you approve on the approval itself.");
  assert.equal(no({ type: "button", text: "Nu  BEVESTIGEN" }), "view.text starts the task, never approves: it may not say what the approval says (approve, decline, allow, confirm and the like); you approve on the approval itself.");
  const mails = repeat({ type: "text", value: { $item: "subject" }, tap: "open" } as Block);
  const open = (read: object, view: object = { type: "text", value: { $open: "body" } }) => ({ detail: { open: { read: { account: "acc-mail", operation: "mail.get", input: { id: { $item: "id" } }, ...read }, view } } });
  assert.equal(against(mails, open({})), undefined);
  assert.equal(against(mails, open({ operation: "mail.send" })), "detail.open.read is Send a mail on anna, an action: opening an item only reads.");
  assert.equal(against(mails, open({ account: "acc-other" })), 'detail.open.read reads the account "acc-other", which its task does not read.');
  assert.equal(against(mails, open({ input: { id: { $item: "uid" } } })), 'detail.open.read.input.id takes "uid" of the opened item, which the list does not give.');
  assert.equal(against(mails, open({}, { type: "text", value: { $open: "html" } })), 'detail.open.view.value takes "html" of what opening reads, which Open a mail on anna does not give.');
  assert.equal(against(mails, open({}, { type: "text", parts: [{ $item: "subject" }, ": ", { $open: "body" }] })), undefined);
});

test("resolved: each value from the result as it is, a count, cases, the first or last item, fixed words and local values; site text stays text", () => {
  const json = { n: 7, price: 1.89, title: "<img src=x onerror=alert(1)>", items: [{ v: 1, ok: true }, { v: 2, ok: false }, { v: 3, ok: true }], long: "x".repeat(MAX_VALUE + 50) };
  const view: Block = { type: "col", children: [
    { type: "text", role: "figure", value: { $result: "json.price", as: "amount", currency: "EUR" } },
    { type: "text", parts: [{ count: { $result: "json.items", where: { field: "ok" } } }, " of ", { count: { $result: "json.items" } }] },
    { type: "text", value: { cases: { on: { $result: "json.n" }, when: [{ is: { above: 5 }, value: "many" }], otherwise: "few" } } },
    { type: "text", parts: ["Last: ", { $result: "json.items", last: "v", as: "number" }, ", first: ", { $result: "json.items", first: "v", as: "number" }] },
    { type: "text", parts: [{ local: "greeting" }, ", ", { local: "name" }, { cases: { on: { $result: "json.n" }, when: [{ is: { above: 5 }, value: "" }], otherwise: "!" } }] },
    { type: "text", value: { $result: "json.title" } },
    { type: "text", value: { $result: "json.long" } },
    { type: "text", value: { $result: "markdown" } },
  ] } as Block;
  const shown = resolved(view, json);
  assert.deepEqual(shown.children.map((c: any) => c.parts), [
    [{ value: { as: "amount", value: 1.89, currency: "EUR" } }],
    [{ value: { as: "number", value: 2 } }, { text: " of " }, { value: { as: "number", value: 3 } }],
    [{ text: "many" }],
    [{ text: "Last: " }, { value: { as: "number", value: 3 } }, { text: ", first: " }, { value: { as: "number", value: 1 } }],
    [{ local: "greeting" }, { text: ", " }, { local: "name" }, { text: "" }],
    [{ value: { as: "text", value: "<img src=x onerror=alert(1)>" } }],
    [{ value: { as: "text", value: "x".repeat(MAX_VALUE) } }],
    [{ value: { as: "text", value: "Hello" } }],
  ]);
  assert.deepEqual(resolved(view, json, { locals: { greeting: "Good morning", name: "Anna" } }).children[4].parts.slice(0, 3), [{ text: "Good morning" }, { text: ", " }, { text: "Anna" }]);
  assert.deepEqual(resolved({ type: "text", parts: [{ $result: "json.title", as: "number" }, { $result: "json.none" }] } as Block, json).parts, [{ value: null }, { value: null }]);
  assert.deepEqual(resolved({ type: "text", parts: [{ widget: { placement: 4, field: "0.text" } }] } as Block, json).parts, [{ widget: { placement: 4, field: "0.text" } }]);
});

test("resolved: lists up to their limit with the total, tones on the item or the value, when, a timeline's past, bars' highlight, a meter's most, links", () => {
  const items = Array.from({ length: 8 }, (_, i) => ({ name: `n${i}`, days: i, at: NOW + (i - 3) * 3_600_000, url: i % 2 ? `https://example.org/${i}` : `javascript:alert(${i})` }));
  const rows = resolved(list({ type: "row", children: [
    { type: "text", value: { $item: "name" }, tone: { hi: { field: "days", above: 5 }, off: { field: "days", equals: 0 } }, tap: { link: { $item: "url" } } },
    { type: "badge", value: { $item: "days", as: "number", unit: "day" }, when: { on: { $item: "days" }, is: { above: 0 } } },
  ] } as Block, { limit: 6, more: "{n} more" }), { items });
  assert.deepEqual([rows.total, rows.items.length, rows.more], [8, 6, "{n} more"]);
  assert.deepEqual(rows.items.map((i: any) => i.block.children[0].tone), ["off", null, null, null, null, null]);
  assert.deepEqual(rows.items.map((i: any) => i.block.children.length), [1, 2, 2, 2, 2, 2], "the badge only where its when holds");
  assert.deepEqual(rows.items.slice(0, 2).map((i: any) => i.block.children[0].tap), [undefined, { link: "https://example.org/1" }], "a link only to a web address");
  assert.equal(resolved({ type: "text", role: "figure", value: { $result: "json.n", as: "number" }, tone: { bad: { above: 20 }, hi: { above: 5 } } } as Block, { n: 9 }).tone, "hi");
  const timeline = resolved({ type: "timeline", items: { $result: "json.items" }, time: { $item: "at", as: "time" }, item: { type: "text", value: { $item: "name" } } } as Block, { items });
  assert.deepEqual(timeline.items.map((i: any) => i.past), [true, true, true, false, false, false, false, false]);
  const days = resolved({ type: "timeline", items: { $result: "json.items" }, time: { $item: "at", as: "time" }, item: { type: "text", value: { $item: "name" } } } as Block, { items: [{ name: "a", at: "2026-12-04" }, { name: "b", at: "2026-12-05" }] });
  assert.deepEqual(days.items.map((i: any) => i.past), [true, false], "a day of whole days is past only once the day is");
  const bars = resolved({ type: "bars", items: { $result: "json.items" }, value: { $item: "days", as: "number" }, label: { $item: "name" }, highlight: "max", tone: { bad: { field: "days", equals: 0 } } } as Block, { items });
  assert.deepEqual(bars.bars.map((b: any) => b.tone), ["bad", null, null, null, null, null, null, "hi"]);
  assert.deepEqual(resolved({ type: "meter", value: 0.6, style: "ring" } as Block, {}), { type: "meter", value: { as: "number", value: 0.6 }, max: { as: "number", value: 100 }, style: "ring" });
  const table = resolved({ type: "table", items: { $result: "json.items" }, limit: 2, columns: [{ header: "Name", value: { $item: "name" } }, { header: "Days", value: { $item: "days", as: "number" }, tone: { bad: { field: "days", equals: 1 } }, priority: "low" }] } as Block, { items });
  assert.deepEqual([table.columns, table.rows, table.total], [[{ header: "Name" }, { header: "Days", priority: "low" }],
    [{ cells: [{ as: "text", value: "n0" }, { as: "number", value: 0 }], tones: [null, null] }, { cells: [{ as: "text", value: "n1" }, { as: "number", value: 1 }], tones: [null, "bad"] }], 8]);
  const many = { items: Array.from({ length: 50 }, () => ({ inner: Array.from({ length: 50 }, (_, i) => ({ i })) })) };
  const nested = resolved(list({ type: "repeat", items: { $item: "inner" }, limit: 50, item: { type: "text", value: { $item: "i", as: "number" } } } as Block, { limit: 50 }), many);
  assert.ok(nested.items.reduce((n: number, i: any) => n + 1 + i.block.items.length, 0) <= MAX_RESOLVED);
});

test("an ask strip shows only while an approval waits; a preview keeps it", () => {
  const view = { type: "col", children: [{ type: "text", value: "Eva waits" }, { type: "ask", parts: ["Send Eva ", { $result: "json.draft" }] }] } as Block;
  assert.equal(resolved(view, { draft: "the plan" }).children.length, 2);
  assert.equal(resolved(view, { draft: "the plan" }, { approval: false }).children.length, 1);
  const tile = parseTile({ task: "t", view });
  assert.deepEqual(resolveTile(tile, result({ draft: "the plan" }), { approval: true }).view, resolved(view, { draft: "the plan" }));
});

test("opening: an item's key from the input that opens it, the item found again by its key, its view with $item and $open; the widget opened", () => {
  const tile = parseTile({
    task: "t", view: { type: "repeat", items: { $from: "inbox", path: "items" }, limit: 2, item: { type: "text", value: { $item: "subject" }, tap: "open" } },
    detail: {
      view: { type: "repeat", items: { $from: "inbox", path: "items" }, item: { type: "text", value: { $item: "subject" } } },
      open: { read: { account: "acc-mail", operation: "mail.get", input: { id: { $item: "id" }, format: "text" } }, view: { type: "col", children: [{ type: "text", value: { $item: "subject" } }, { type: "text", value: { $open: "body" } }] } },
    },
  });
  const mails = { steps: { inbox: { items: [{ id: "a", subject: "Rent" }, { id: "b", subject: "Bike" }, { id: "c", subject: "Tax" }] } } };
  const drawn = resolveTile(tile, result(mails));
  assert.equal(drawn.hasDetail, true);
  const keys = (drawn.view as any).items.map((i: any) => i.key);
  assert.equal(keys.length, 2);
  assert.match(keys[0], /^[0-9a-f]{16}$/);
  assert.notEqual(keys[0], keys[1]);
  assert.equal(itemKey(tile, { id: "a", subject: "Rent, changed" }), keys[0], "the same item the same key, whatever else changed");
  assert.deepEqual(openInput(tile, mails.steps.inbox.items[1]), { id: "b", format: "text" });
  assert.deepEqual(itemOf(tile, result(mails), keys[1]), { id: "b", subject: "Bike" });
  assert.equal(itemOf(tile, result({ steps: { inbox: { items: [] } } }), keys[1]), undefined, "gone");
  assert.deepEqual((openedItem(tile, result(mails), mails.steps.inbox.items[0], { body: "Pay by Friday." }) as any).children.map((c: any) => c.parts), [[{ value: { as: "text", value: "Rent" } }], [{ value: { as: "text", value: "Pay by Friday." } }]]);
  assert.equal((openedView(tile, result(mails)) as any).items.length, 3, "opened, its own view with every item");
  assert.equal((resolveTile(parseTile({ task: "t", view: tile.view }), result(mails)).view as any).items[0].key, undefined);
  assert.equal(resolveTile(parseTile({ task: "t", view: tile.view }), result(mails)).hasDetail, true);
  assert.equal(resolveTile(parseTile({ task: "t", view: { type: "text", value: "Hi" } }), undefined).hasDetail, false);
});

test("a list that pages keys each item by its read's key, so a client keeps the rows it shows; such an item does not open", () => {
  const plain = parseTile({ task: "t", view: { type: "repeat", items: { $from: "inbox", path: "items" }, item: { type: "text", value: { $item: "subject" } } } });
  const rows = { steps: { inbox: { items: [{ id: "a", subject: "Rent" }, { id: "b", subject: "Bike" }, { subject: "No id" }] } } };
  const items = (openedView(plain, result(rows), { key: "id" }) as any).items;
  assert.deepEqual(items.map((i: any) => i.opens), [false, false, undefined]);
  assert.match(items[0].key, /^[0-9a-f]{16}$/);
  assert.notEqual(items[0].key, items[1].key);
  assert.equal(items[2].key, undefined, "a row without the field has no key");
  const again = (openedView(plain, result({ steps: { inbox: { items: [{ id: "a", subject: "Rent, edited" }] } } }), { key: "id" }) as any).items;
  assert.equal(again[0].key, items[0].key, "the same row the same key");
  assert.equal((openedView(plain, result(rows)) as any).items[0].key, undefined, "no key without one");
});

test("F24b: a child after one left out keeps its place in the tree (at), so the renderer finds the same block in every item", () => {
  const row: Block = { type: "row", children: [{ type: "dot", when: { on: { $item: "unread" }, is: { equals: true } } }, { type: "text", value: { $item: "from" } }, { type: "text", role: "meta", value: { $item: "at" } }] } as Block;
  const items = (resolved(list(row), { items: [{ unread: true, from: "Jan", at: "9:30" }, { unread: false, from: "Bol", at: "8:00" }] }).items as any[]).map((i) => i.block.children.map((c: any) => [c.type, c.at]));
  assert.deepEqual(items, [[["dot", undefined], ["text", undefined], ["text", undefined]], [["text", 1], ["text", 2]]]);
});

test("a tree's fixed texts by where they are, as a translation names them: words, cases' words, a repeat's own, a table's headers", () => {
  const view = { type: "col", children: [
    { type: "text", parts: ["Hello ", { local: "name" }] },
    { type: "repeat", items: { $result: "json.items" }, more: "{n} more", empty: "None", item: { type: "badge", value: { cases: { on: { $item: "v" }, when: [{ is: { above: 1 }, value: "up" }], otherwise: "" } } } },
    { type: "table", items: { $result: "json.items" }, columns: [{ header: "Name", value: { $item: "n" } }, { header: "State", value: "fine" }] },
    { type: "delta", value: { $result: "json.d", as: "number" }, than: "vs yesterday" },
  ] } as Block;
  assert.deepEqual(textsOfView(view), [
    ["children.0.parts.0", "Hello "], ["children.1.more", "{n} more"], ["children.1.empty", "None"], ["children.1.item.value.cases.when.0.value", "up"],
    ["children.2.columns.0.header", "Name"], ["children.2.columns.1.header", "State"], ["children.2.columns.1.value", "fine"], ["children.3.than", "vs yesterday"],
  ]);
});

test("review round 1: what opening reads, charts, empty cases, hidden items, the widget opened", () => {
  const object = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required, additionalProperties: false });
  const operations = [
    { source: "mail", id: "inbox.list", title: "List inbox", effect: "read", output: object({ items: { type: "array", items: object({ id: { type: "string" }, n: { type: "number" }, subject: { type: "string" } }) } }) },
    { source: "mail", id: "mail.get", title: "Open a mail", effect: "read", input: object({ id: { type: "string" }, format: { enum: ["text", "html"] } }, ["id"]), output: object({ body: { type: "string" } }) },
    { source: "feeds", id: "items.list", title: "Items", effect: "read", output: object({ items: { type: "array", items: object({ id: { type: "string" } }) } }) },
  ];
  const catalog = catalogFrom([{ id: "acc-mail", source: "mail", name: "anna" }, { id: "acc-feed", source: "feeds", name: "nos" }], operations);
  const task = parseTask({ name: "t", kind: "fixed run", accounts: ["acc-mail", "acc-feed"], when: "by hand", what: { steps: [{ id: "inbox", account: "acc-mail", operation: "inbox.list" }, { id: "feed", account: "acc-feed", operation: "items.list" }] } }, NOW);
  const opening = (from: string, input: object) => parseTile({ task: "t", view: { type: "repeat", items: { $from: from, path: "items" }, item: { type: "text", value: { $item: "id" }, tap: "open" } }, detail: { open: { read: { account: "acc-mail", operation: "mail.get", input }, view: { type: "text", value: { $open: "body" } } } } });
  assert.equal(tileAgainst(opening("inbox", { id: { $item: "id" } }), task, catalog), undefined);
  assert.equal(tileAgainst(opening("feed", { id: { $item: "id" } }), task, catalog), 'detail.open.read reads "acc-mail" with an item of what "acc-feed" gives: an item opens with a read of the account its list came from.');
  assert.equal(tileAgainst(opening("inbox", { format: "text" }), task, catalog), "detail.open.read: its input does not fit Open a mail: must have required property 'id'.");
  assert.equal(tileAgainst(opening("inbox", { id: { $item: "id" }, format: "pdf" }), task, catalog), "detail.open.read: its input does not fit Open a mail: format must be equal to one of the allowed values.");
  assert.equal(tileAgainst(opening("inbox", { id: { $item: "id" }, page: 2 }), task, catalog), 'detail.open.read.input has "page", which Open a mail on anna does not take.');
  assert.equal(tileAgainst(opening("inbox", { id: { $item: "n" } }), task, catalog), 'detail.open.read.input.id takes "n" of the opened item, which the read takes as another type.');

  const bars = parseTile({ task: "t", view: { type: "col", children: [{ type: "bars", items: { $result: "json.items" }, value: { $item: "v", as: "number" }, label: "day", labels: true }] } });
  assert.deepEqual((resolveTile(bars, result({ items: [{ v: 2 }] })).view as any).children[0].bars[0].label, { as: "text", value: "day" });
  const trend = parseTile({ task: "t", view: { type: "col", children: [{ type: "spark", items: { $result: "json.items" }, value: { cases: { on: { $item: "v" }, when: [{ is: { above: 5 }, value: { $item: "v", as: "number" } }], otherwise: { $item: "w", as: "number" } } } }] } });
  assert.deepEqual((resolveTile(trend, result({ items: [{ v: 9 }, { v: 1, w: 3 }] })).view as any).children.find((c: any) => c.type === "spark").points, [{ as: "number", value: 9 }, { as: "number", value: 3 }]);
  const trendOf = (limit?: number, last = limit) => parseTile({ task: "t", view: { type: "col", children: [
    { type: "text", role: "figure", value: { $result: "json.items", as: "number", last: "v", limit: last } },
    { type: "spark", items: { $result: "json.items" }, value: { $item: "v", as: "number" }, ...(limit ? { limit } : {}) },
  ] } });
  const limited = trendOf(2);
  const sixty = resolveTile(trendOf(undefined, 60), result({ items: Array.from({ length: 61 }, (_, i) => ({ v: i + 1 })) })).view as any;
  assert.deepEqual(sixty.children[0].parts[0].value, { as: "number", value: 60 });
  for (const [items, last] of [[[{ v: 1 }, { v: 2 }, { v: 3 }], 2], [[{ v: 1 }], 1]] as const) {
    const drawn = resolveTile(limited, result({ items })).view as any;
    assert.deepEqual([drawn.children[0].parts[0].value, drawn.children.find((c: any) => c.type === "spark").points.at(-1)], [{ as: "number", value: last }, { as: "number", value: last }]);
  }
  assert.equal(refusal(() => parseTile({ task: "t", view: { type: "text", value: { $result: "json.items", first: "v", limit: 2 } } })), 'This tile cannot be saved. view.value.limit goes beside "last", a whole number of 1 to 60: the last of the list\'s first so many, as a chart with that limit draws them.');
  const than = parseTile({ task: "t", view: { type: "row", children: [
    { type: "text", role: "figure", value: { $result: "json.n", as: "number" } },
    { type: "row", children: [{ type: "delta", value: { $result: "json.d", as: "number" } }, { type: "text", role: "meta", value: { $result: "json.than" } }] },
  ] } });
  const beside = (resolveTile(than, result({ n: 5, d: 1, than: "than last week" })).view as any).children[1];
  assert.deepEqual([beside.type, beside.children[0].type, beside.children[1].parts[0].value], ["row", "delta", { as: "text", value: "than last week" }]);
  assert.equal(resolved({ type: "spark", items: { $result: "json.items" }, value: { $item: "v", as: "number" } } as Block, { items: Array.from({ length: 70 }, (_, v) => ({ v })) }).points.length, 60);
  assert.deepEqual(resolved({ type: "meter", value: { cases: { on: { $result: "json.n" }, when: [{ is: { equals: 0 } as any, value: "" }], otherwise: { $result: "json.n", as: "number" } } } } as Block, { n: 0 }).value, { as: "text", value: "" });
  const hidden = resolved(list({ type: "text", value: { $item: "n" }, when: { on: { $item: "show" }, is: { equals: true } } } as Block, { limit: 1 }), { items: [{ n: "a", show: false }, { n: "b", show: true }, { n: "c", show: true }] });
  assert.deepEqual([hidden.total, hidden.items[0].block.parts], [2, [{ value: { as: "text", value: "b" } }]]);
  const mails = { steps: { inbox: { items: Array.from({ length: 8 }, (_, i) => ({ id: `m${i}`, n: i, subject: `Mail ${i}` })) } } };
  const recent = parseTile({ task: "t", view: { type: "repeat", items: { $from: "inbox", path: "items" }, limit: 2, item: { type: "text", value: { $item: "subject" } } } });
  assert.deepEqual([resolveTile(recent, result(mails)).hasDetail, (openedView(recent, result(mails)) as any).items.length], [true, 8]);
  const both = parseTile({ task: "t", view: recent.view, detail: { view: { type: "repeat", items: { $from: "inbox", path: "items" }, item: { type: "text", value: { $item: "subject" }, tap: "open" } }, open: { read: { account: "acc-mail", operation: "mail.get", input: { id: { $item: "id" } } }, view: { type: "text", value: { $open: "body" } } } } });
  const last = (openedView(both, result(mails)) as any).items[7].key;
  assert.deepEqual(itemOf(both, result(mails), last), mails.steps.inbox.items[7]);
});

test("review round 2: the widget opened opens its items from the canvas's own list", () => {
  const view = { type: "repeat", items: { $from: "inbox", path: "items" }, limit: 2, item: { type: "text", value: { $item: "subject" }, tap: "open" } };
  const open = { read: { account: "acc-mail", operation: "mail.get", input: { id: { $item: "id" } } }, view: { type: "text", value: { $open: "body" } } };
  parseTile({ task: "t", view, detail: { view: { ...view, limit: 50 }, open } });
  assert.equal(no(view, { detail: { view: { ...view, items: { $from: "feed", path: "items" } }, open } }),
    'detail.view opens items from another list than the view\'s: with detail.open, its list is the same as the view\'s ("items" {"$from":"inbox","path":"items"}).');
});

test("when: every place a value to test may be, as the check accepts it, holds in resolving, first and last items too", () => {
  const data = (yes: boolean) => ({ steps: { feed: yes ? { items: [{ title: "Down", n: 3, open: true }, { title: "Up", n: 0 }], total: 2 } : { items: [{ title: "Gone", n: 5 }], total: 0 } } });
  const forms: Array<[string, unknown, unknown, "item" | "open" | "none"]> = [
    ["a step's value", { $from: "feed", path: "total" }, { above: 0 }, "none"],
    ["the result's", { $result: "json.steps.feed.total" }, { above: 0 }, "none"],
    ["a step's list's first item", { $from: "feed", path: "items", first: "title" }, { equals: "Down" }, "none"],
    ["a step's list's last item", { $from: "feed", path: "items", last: "title" }, { equals: "Up" }, "none"],
    ["the result's list's first item", { $result: "json.steps.feed.items", first: "n" }, { equals: 3 }, "none"],
    ["the result's list's last item", { $result: "json.steps.feed.items", last: "n" }, { equals: 0 }, "none"],
    ["the item's", { $item: "total" }, { above: 0 }, "item"],
    ["the item's list's first", { $item: "items", first: "title" }, { equals: "Down" }, "item"],
    ["the item's list's last", { $item: "items", last: "n" }, { below: 1 }, "item"],
    ["what opening read", { $open: "total" }, { above: 1 }, "open"],
    ["what opening read, its list's first", { $open: "items", first: "title" }, { matches: "^Do" }, "open"],
    ["what opening read, its list's last", { $open: "items", last: "title" }, { in: ["Up"] }, "open"],
    ["a count", { count: { $from: "feed", path: "items" } }, { above: 1 }, "none"],
    ["a count where a field is true", { count: { $from: "feed", path: "items", where: { field: "open" } } }, { above: 0 }, "none"],
    ["a count where a condition holds", { count: { $result: "json.steps.feed.items", where: { field: "title", equals: "Down" } } }, { above: 0 }, "none"],
    ["a list of conditions, all held", { $from: "feed", path: "items", first: "n" }, [{ above: 1 }, { below: 5 }], "none"],
    ["all, any and not", { $from: "feed", path: "items", first: "title" }, { all: [{ any: [{ equals: "Down" }, { equals: "Lost" }] }, { not: { equals: "Up" } }] }, "none"],
  ];
  for (const [name, on, is, scope] of forms) {
    const shown: Block = { type: "col", children: [{ type: "text", value: "shown", when: { on, is } } as Block] } as Block;
    assert.equal(viewWrong(shown, { item: scope === "item", open: scope === "open" }), undefined, `${name}: the check takes it`);
    const shows = (yes: boolean) => {
      const d = data(yes);
      const s = scope === "item" ? { item: d.steps.feed } : scope === "open" ? { open: d.steps.feed } : {};
      const view = resolveView(shown, { result: { json: d }, now: NOW, ...s }) as any;
      return view.children.length === 1;
    };
    assert.deepEqual([shows(true), shows(false)], [true, false], `${name}: it holds on the data it is true of, and only there`);
  }
  const typed: Block = { type: "text", value: { cases: { on: { $from: "feed", path: "items", last: "title" }, when: [{ is: { equals: "Up" }, value: "up" }], otherwise: "" } }, when: { on: { $from: "feed", path: "items", first: "n" }, is: { above: 1 } } };
  assert.equal(viewWrong(typed), undefined);
  assert.deepEqual(resolveView(typed, { result: { json: data(true) }, now: NOW }), { type: "text", role: "body", parts: [{ text: "up" }] });
  const cases = { type: "text", value: { cases: { on: { $from: "feed", path: "items", first: "title" }, when: [{ is: { equals: "Down" }, value: "down" }], otherwise: "fine" } } } as Block;
  assert.equal(viewWrong(cases), undefined);
  assert.deepEqual(resolveView(cases, { result: { json: data(true) }, now: NOW }), { type: "text", role: "body", parts: [{ text: "down" }] });
  const toned = { type: "text", value: { $from: "feed", path: "items", last: "n", as: "number" }, tone: { bad: { below: 1 } } } as Block;
  assert.equal(viewWrong(toned), undefined);
  assert.equal((resolveView(toned, { result: { json: data(true) }, now: NOW }) as any).tone, "bad");
});

test("parts turned off (P44): a tile keeps its hidden slots, checked against its trees; resolved, opened and keyed without them", () => {
  const row: Block = { type: "row", tap: "open", children: [
    { type: "avatar", name: { $item: "from" }, slot: "Faces" },
    { type: "col", children: [{ type: "text", value: { $item: "subject" } }, { type: "text", role: "meta", value: { $item: "snippet" }, slot: "Start of the text" }] }] } as Block;
  const view: Block = { type: "col", children: [{ type: "text", role: "kicker", value: { count: { $from: "inbox", path: "items" } }, slot: "Unread count" }, { type: "repeat", items: { $from: "inbox", path: "items" }, item: row }] } as Block;
  const open = { read: { account: "acc-mail", operation: "mail.get", input: { id: { $item: "id" } } }, view: { type: "col", children: [{ type: "text", value: { $item: "from" }, slot: "Sender" }, { type: "text", value: { $open: "body" } }] } };
  const mails = { steps: { inbox: { items: [{ id: "a", from: "Eva", subject: "Rent", snippet: "Pay by Friday" }] } } };
  const tile = parseTile({ task: "t", view, detail: { open }, hidden: ["Faces", "Sender"] });
  assert.deepEqual(tile.hidden, ["Faces", "Sender"]);
  assert.deepEqual(tile.view, view, "the tree keeps the parts turned off, so they come back");
  const shown = JSON.stringify(resolveTile(tile, result(mails)).view);
  assert.ok(!shown.includes('"Faces"') && shown.includes("Start of the text") && shown.includes("Unread count"), shown);
  const drawn = resolveTile(tile, result(mails)).view as any;
  assert.match(drawn.children[1].items[0].key, /^[0-9a-f]{16}$/, "its items still open");
  assert.ok(!JSON.stringify(openedView(tile, result(mails))).includes('"Faces"'));
  assert.ok(!JSON.stringify(openedItem(tile, result(mails), mails.steps.inbox.items[0], { body: "x" })).includes("Eva"), "the opened item without its sender");
  const noRows = resolveTile(parseTile({ task: "t", view, detail: { open }, hidden: ["Faces", "Start of the text"] }), result(mails)).view as any;
  assert.equal(noRows.children[1].items[0].block.children.length, 1);
  const whole = { task: "t", view: { type: "col", children: [(view as any).children[0], { type: "repeat", items: { $from: "inbox", path: "items" }, item: { type: "text", value: { $item: "subject" }, slot: "Rows" } }] } };
  assert.deepEqual((resolveTile(parseTile({ ...whole, hidden: ["Rows"] }), result(mails)).view as any).children.map((c: any) => c.type), ["text"]);
  assert.equal(resolveTile(parseTile({ ...whole, hidden: ["Rows"] }), result(mails)).hasDetail, false, "its only list turned off, opening shows no more");
  assert.equal(resolveTile(parseTile({ ...whole, hidden: ["Unread count"] }), result(mails)).hasDetail, true);
  assert.equal(resolveTile(parseTile({ task: "t", view, detail: { open }, hidden: ["Faces", "Start of the text", "Unread count"] }), result(mails)).hasDetail, true);
  const rowsAlone = { task: "t", view: { type: "col", children: [{ type: "text", value: "Mail" }, { ...(whole.view.children[1] as object), item: { type: "text", value: { $item: "subject" }, slot: "Rows", tap: "open" } }] }, detail: { open } };
  assert.equal(resolveTile(parseTile({ ...rowsAlone, hidden: ["Rows"] }), result(mails)).hasDetail, false, "a read of an item it no longer lists opens nothing");
  const two = { task: "t", view: { type: "col", children: [whole.view.children[1], { type: "repeat", items: { $from: "inbox", path: "items" }, item: { type: "text", value: { $item: "from" } } }] } };
  assert.equal(resolveTile(parseTile({ ...two, hidden: ["Rows"] }), result(mails)).hasDetail, true, "another list still opens");
  assert.equal(Object.hasOwn(parseTile({ task: "t", view, hidden: [] }), "hidden"), false);
  assert.equal(no(view, { hidden: "Faces" }), '"hidden" is the parts turned off, by their slot\'s name: ["Faces"], each once; left out when none is.');
  for (const bad of [null, [undefined], Array(1)]) assert.match(no(view, { hidden: bad }), /^"hidden" is the parts turned off/, String(bad));
  assert.equal(no(view, { hidden: ["Faces", "Faces"] }), '"hidden" is the parts turned off, by their slot\'s name: ["Faces"], each once; left out when none is.');
  assert.equal(no(view, { hidden: ["Photos"] }), '"hidden" names "Photos", which no block of this tile is: its parts are "Unread count", "Faces", "Start of the text".');
  assert.equal(no(whole.view, { hidden: ["Unread count", "Rows"] }), '"hidden" turns off every part of the view: leave one to show.');
  assert.equal(refusal(() => parseTile({ task: null, kind: "text", view: { type: "text", value: "Hi", slot: "Hi" }, hidden: ["Hi"] })), 'This tile cannot be saved. A text widget is its own words: it has no "hidden".');
});

test("a widget opened past its read's first page shows up to most items of the list it opens with, whatever its limit, and no more than 500 (W-PAGE)", () => {
  const mails = { steps: { inbox: { items: Array.from({ length: 620 }, (_, i) => ({ id: `m${i}`, subject: `Mail ${i}` })) } } };
  const row = { type: "text", value: { $item: "subject" }, tap: "open" };
  const open = { read: { account: "acc-mail", operation: "mail.get", input: { id: { $item: "id" } } }, view: { type: "text", value: { $open: "body" } } };
  const tile = parseTile({
    task: "t", view: { type: "repeat", items: { $from: "inbox", path: "items" }, limit: 3, item: row },
    detail: { view: { type: "col", children: [{ type: "repeat", items: { $from: "inbox", path: "items" }, limit: 20, item: row }, { type: "repeat", items: { $from: "inbox", path: "items" }, item: { type: "text", value: { $item: "id" } } }] }, open },
  });
  const lists = (v: any) => v.children.map((c: any) => c.items.length);
  assert.deepEqual(lists(openedView(tile, result(mails))), [20, 50], "without most: as before");
  assert.deepEqual(lists(openedView(tile, result(mails), {}, 150)), [150, 50], "the list it opens with, to most; the other as before");
  const far = openedView(tile, result(mails), {}, 900) as any;
  assert.deepEqual(lists(far), [MOST_OPENED, 50], "never past 500");
  assert.equal(far.children[0].total, 620);
  assert.ok(far.children[0].items.every((i: any) => /^[0-9a-f]{16}$/.test(i.key)), "every item keyed, also past 50");
  assert.deepEqual(openingList(tile), { $from: "inbox", path: "items" });
  const timeline = parseTile({ task: "t", view: { type: "repeat", items: { $from: "inbox", path: "items" }, limit: 4, item: { type: "text", value: { $item: "subject" } } } });
  assert.equal((openedView(timeline, result(mails)) as any).items.length, 50);
  assert.equal((openedView(timeline, result(mails), {}, 100) as any).items.length, 100);
  assert.equal(openingList(parseTile({ task: "t", view: { type: "text", value: "Hi" } })), undefined);
});
