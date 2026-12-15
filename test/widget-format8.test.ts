import assert from "node:assert/strict";
import { test } from "node:test";
import { Plain } from "../src/widget/errors.ts";
import { eighth } from "../src/widget/format.ts";
import { aiStepOf, parseTask, usesAI } from "../src/widget/tasks.ts";
import { catalogFrom, outputSchemaOf, stepsAgainst } from "../src/widget/steps.ts";
import { asideBack, asideInput, itemKey, itemOf, openedView, parseTile, resolveTile, tileAgainst, type Tile } from "../src/widget/tiles.ts";
import { FORMAT, parseWidget, widgetAgainst, widgetFormatOf, widgetTask } from "../src/widget/widgets.ts";

const NOW = Date.parse("2026-12-08T09:00:00Z");
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const time = { type: "string", format: "date-time" };
const MAIL = object({ id: { type: "string" }, subject: { type: "string" }, fromAddress: { type: "string" }, receivedAt: time, messages: { type: "integer" } });
const OPERATIONS = [
  { source: "mail", id: "inbox.list", title: "Your inbox", effect: "read", input: object({}, []), output: object({ items: { type: "array", items: MAIL } }) },
  { source: "mail", id: "mail.archive", title: "Archive a mail", effect: "action", input: object({ id: { type: "string" }, subject: { type: "string" }, fromAddress: { type: "string" } }), output: object({ id: { type: "string" } }) },
];
const CATALOGUE = [{ id: "mail", name: "Mail", kind: "signed-in" as const, operations: OPERATIONS.map((o) => ({ id: o.id, title: o.title, effect: o.effect as "read" | "action" })), added: true }];
const ACCOUNTS = [{ id: "acc-mail", source: "mail", name: "sanne@example.com", settings: {} }];

function refusal(work: () => unknown): string {
  try {
    work();
  } catch (error) {
    if (!(error instanceof Plain)) throw error;
    return error.message.replace(/^This (widget file|task|tile) cannot be (used|saved)\. /, "");
  }
  assert.fail("it was accepted");
}

const ASIDE = { verb: "Archive", act: { source: "mail", operation: "mail.archive", input: { id: { $item: "id" }, subject: { $item: "subject" }, fromAddress: { $item: "fromAddress" } } }, back: ["receivedAt", "messages"] };
const ROW = { type: "text", role: "title", value: { $item: "subject" } };
const inbox = (change: (w: any) => void = () => {}) => {
  const w: any = {
    format: 8, id: "inbox", version: 1, group: "work", wall: "valley-cloud", name: "Inbox", line: "Your newest mail, to archive from the widget.", taskName: "Inbox",
    when: { rrule: "FREQ=MINUTELY;INTERVAL=15" },
    steps: [{ id: "mail", source: "mail", operation: "inbox.list" }],
    tile: { label: "Inbox", view: { type: "repeat", items: { $from: "mail", path: "items" }, item: ROW }, aside: structuredClone(ASIDE) },
    sample: { mail: { items: [{ id: "a1", subject: "Invoice March", fromAddress: "billing@example.com", receivedAt: "2026-12-08T08:00:00Z", messages: 1 }] } },
    i18n: { nl: { tile: { aside: "Archiveren" } } },
  };
  change(w);
  return w;
};
const check = (w: unknown) => widgetAgainst(parseWidget(w, NOW), OPERATIONS, NOW, CATALOGUE);
const no = (w: unknown) => refusal(() => check(w));

test("a widget file sets an item aside in format 8; a file of format 7 with it is refused, and one without it stays older", () => {
  assert.equal(FORMAT, 16);
  assert.equal(widgetFormatOf(inbox()), 8);
  assert.equal(eighth(inbox()), "tile.aside");
  assert.equal(widgetFormatOf(inbox((w) => delete w.tile.aside)), 6);
  check(inbox());
  assert.equal(no(inbox((w) => (w.format = 7))), "It is of format 7, which has no tile.aside.");
});

test("a file's set-aside is checked: an action of a source its steps read, its input from the item, its fields the item's", () => {
  assert.equal(no(inbox((w) => (w.tile.aside.act.source = "other"))), "tile.aside.act acts on other, a source the steps do not read: an item is set aside on the source it came from.");
  assert.equal(no(inbox((w) => (w.tile.aside.act.operation = "inbox.list"))), 'tile: aside.act is Your inbox of mail, a read: setting an item aside changes something on the source, with an action.');
  assert.equal(no(inbox((w) => (w.tile.aside.act.input.subject = { $item: "title" }))), 'tile: aside.act.input.subject takes "title" of the set aside item, which the list does not give.');
  assert.equal(no(inbox((w) => (w.tile.aside.back = ["labels"]))), 'tile: aside.back names "labels", which the list\'s items do not give.');
  assert.equal(no(inbox((w) => (w.tile.aside.act.input.folder = "x"))), 'tile: aside.act.input has "folder", which Archive a mail of mail does not take.');
  assert.match(no(inbox((w) => (w.tile.aside.verb = "Archive this one right now please"))), /aside\.verb|at most 24/);
  assert.match(no(inbox((w) => (w.tile.aside.back = []))), /aside\.back/);
  assert.match(no(inbox((w) => (w.tile.view = { type: "text", role: "title", value: "Inbox" }))), /aside sets an item aside, and the view has no list/);
  assert.equal(no(inbox((w) => (w.i18n.nl.tile.aside = "x".repeat(25)))).includes("aside"), true);
  const withSetting = (w: any) => {
    w.settings = { who: { kind: "text", label: "From whom", sample: "billing" } };
    w.steps.push({ id: "mine", list: { from: [{ $from: "mail", items: "items" }], where: [{ field: "fromAddress", contains: { $setting: "who" } }], limit: 10 } });
  };
  assert.equal(no(inbox((w) => (withSetting(w), (w.tile.aside.verb = "Archive {who}")))), "tile.aside has {who}: a setting never goes into the words of setting an item aside, which are made once.");
});

test("making a widget puts its set-aside on the account its source is read with, its verb in the person's language", () => {
  const made = widgetTask(parseWidget(inbox(), NOW), { answers: {}, lang: "nl-NL", accounts: { mail: "acc-mail" }, timeZone: "Europe/Amsterdam" }, ACCOUNTS, OPERATIONS, []);
  assert.deepEqual(made.tile.aside, { verb: "Archiveren", act: { account: "acc-mail", operation: "mail.archive", input: ASIDE.act.input }, back: ["receivedAt", "messages"] });
  const tile = parseTile({ task: "Inbox", ...made.tile });
  assert.equal(tileAgainst(tile, parseTask(made.task, NOW), catalogFrom(ACCOUNTS, OPERATIONS)), undefined);
});

const TILE: Tile = { task: "Inbox", view: { type: "repeat", items: { $from: "mail", path: "items" }, item: ROW } as any, aside: { verb: "Archive", act: { account: "acc-mail", operation: "mail.archive", input: ASIDE.act.input }, back: ["receivedAt"] } };
const mails = [
  { id: "a1", subject: "Invoice March", fromAddress: "billing@example.com", receivedAt: "2026-12-08T08:00:00Z", messages: 1 },
  { id: "a2", subject: "Lunch", fromAddress: "eva@example.com", receivedAt: "2026-12-08T07:00:00Z", messages: 2 },
  { id: "a3", subject: "Rollout", fromAddress: "tom@example.com", receivedAt: "2026-12-08T06:00:00Z", messages: 3 },
];
const RESULT = { task: "Inbox", run: 1, at: NOW, markdown: "", json: { steps: { mail: { items: mails } } } };

test("a tile's set-aside keys its items without making them open; done ones are left out before the count, waiting ones marked", () => {
  const keys = mails.map((m) => itemKey(TILE, m)!);
  assert.equal(new Set(keys).size, 3);
  assert.deepEqual(asideInput(TILE, mails[0]), { id: "a1", subject: "Invoice March", fromAddress: "billing@example.com" });
  assert.deepEqual(asideBack(TILE, mails[0]), ["2026-12-08T08:00:00Z"]);
  assert.deepEqual(itemOf(TILE, RESULT, keys[1]!), mails[1]);
  const plain = resolveTile(TILE, RESULT).view as any;
  assert.deepEqual(plain.items.map((i: any) => [i.key, i.opens, i.aside]), keys.map((k) => [k, false, undefined]), "keyed, not opening");
  const aside = (key: string) => (key === keys[0] ? "hidden" : key === keys[1] ? "waiting" : undefined);
  const drawn = resolveTile(TILE, RESULT, { aside }).view as any;
  assert.deepEqual(drawn.items.map((i: any) => [i.key, i.aside]), [[keys[1], "waiting"], [keys[2], undefined]]);
  assert.equal(drawn.total, 2, "a done item is not counted");
  assert.equal((openedView(TILE, RESULT, { aside }) as any).items.length, 2);
  const opening: Tile = { ...TILE, detail: { open: { read: { account: "acc-mail", operation: "mail.open", input: { id: { $item: "id" } } }, view: ROW as any } } };
  const opened = resolveTile(opening, RESULT).view as any;
  assert.equal(opened.items[0].opens, true);
  assert.notEqual(opened.items[0].key, keys[0]);
});

test("a tile's set-aside is checked by itself and against its task: a text widget has none, the action on the list's account", () => {
  assert.equal(refusal(() => parseTile({ ...TILE, aside: { ...TILE.aside, act: { account: "acc-mail" } } })), 'aside.act is the action run on the item set aside: { "account", "operation", "input"?: { <its input>: <a value as it is, or { "$item": <a dotted path in the item> }> } }.');
  assert.match(refusal(() => parseTile({ task: null, kind: "text", view: { type: "text", value: "Hi" }, aside: TILE.aside })), /A text widget is its own words: it has no "aside"/);
  const task = parseTask({ name: "Inbox", kind: "fixed run", accounts: ["acc-mail", "acc-other"], when: "by hand", what: { steps: [{ id: "mail", account: "acc-mail", operation: "inbox.list", input: {} }] } }, NOW);
  const catalog = catalogFrom([...ACCOUNTS, { id: "acc-other", source: "mail", name: "other", settings: {} }], OPERATIONS);
  assert.equal(tileAgainst(TILE, task, catalog), undefined);
  assert.equal(tileAgainst({ ...TILE, aside: { ...TILE.aside!, act: { ...TILE.aside!.act, account: "acc-other" } } }, task, catalog), 'aside.act acts on "acc-other" with an item of what "acc-mail" gives: an item is set aside with an action of the account its list came from.');
});

const AI = { id: "id", watch: ["receivedAt"], prompt: "Label each mail by what it asks of me.", gives: { label: ["Reply", "Read", "FYI"] } };
const aiTask = (ai: object = AI, change: (t: any) => void = () => {}) => {
  const t: any = { name: "Triage", kind: "fixed run", accounts: ["acc-mail"], when: "by hand", what: { steps: [{ id: "mail", account: "acc-mail", operation: "inbox.list", input: {} }, { id: "triage", list: { from: [{ $from: "mail", items: "items" }], limit: 20, ai } }] } };
  change(t);
  return t;
};

test("an AI step is a list step's ai in a fixed run, at most one, never with a group; its items get ai of the type it gives", () => {
  const task = parseTask(aiTask(), NOW);
  assert.equal((aiStepOf(task)!.list.ai as any).most, 20, "most defaults to 20");
  assert.equal(usesAI(task), true);
  assert.equal(usesAI(parseTask(aiTask(AI, (t) => delete t.what.steps[1].list.ai), NOW)), false);
  const catalog = catalogFrom(ACCOUNTS, OPERATIONS);
  assert.equal(stepsAgainst(task, catalog), undefined);
  const items = (outputSchemaOf(task, (task.what as { steps: any[] }).steps[1]!, catalog) as any).properties.items.items;
  assert.deepEqual(items.properties.ai, { type: ["string", "null"], enum: ["Reply", "Read", "FYI", null] });
  assert.equal(refusal(() => parseTask(aiTask(AI, (t) => (t.kind = "one question", t.what.prompt = "x")), NOW)), "what.steps[1].list.ai is a fixed run's AI step: a one question asks its assistant otherwise.");
  assert.equal(refusal(() => parseTask(aiTask(AI, (t) => t.what.steps.push({ id: "again", list: { from: [{ $from: "mail", items: "items" }], limit: 5, ai: AI } })), NOW)), "what.steps[2].list.ai is a second AI step: a task has at most one.");
  assert.match(refusal(() => parseTask(aiTask(AI, (t) => (t.what.steps[1].list.group = { by: "fromAddress" })), NOW)), /a group's items are groups/);
  assert.match(refusal(() => parseTask(aiTask({ ...AI, gives: { number: [5, 1] } }), NOW)), /the least below the most/);
  assert.match(refusal(() => parseTask(aiTask({ ...AI, gives: { label: ["Only"] } }), NOW)), /list\.ai\.gives is \{ "text"/);
  assert.match(refusal(() => parseTask(aiTask({ ...AI, gives: { text: 80, number: [1, 2] } }), NOW)), /list\.ai\.gives is/);
  assert.match(refusal(() => parseTask(aiTask({ ...AI, gives: { text: 1001 } }), NOW)), /list\.ai\.gives is \{ "text": <most characters, 1 to 1000>/);
  assert.equal(stepsAgainst(parseTask(aiTask({ ...AI, id: "uid" }), NOW), catalog), 'The list step "triage"\'s ai names its items by "uid", which they do not have.');
  assert.equal(stepsAgainst(parseTask(aiTask({ ...AI, watch: ["labels"] }), NOW), catalog), 'The list step "triage"\'s ai watches "labels", which the items do not have.');
  const sorted = parseTask(aiTask(AI, (t) => t.what.steps.push({ id: "first", list: { from: [{ $from: "triage", items: "items" }], where: [{ field: "ai", equals: "Reply" }], limit: 5 } })), NOW);
  assert.equal(stepsAgainst(sorted, catalog), undefined);
});

test("format 9 is a list step's carry under another name or a setting's days: a file of format 8 with either is refused, one without stays older", async () => {
  const { ninth } = await import("../src/widget/format.ts");
  assert.equal(FORMAT, 16);
  const carried = { format: 9, steps: [{ id: "b", source: "x", operation: "y" }, { id: "l", list: { from: [{ $from: "b", items: "lists.cards", carry: ["id", { field: "name", as: "listName" }] }], limit: 5 } }] };
  assert.equal(ninth(carried), "steps.1.list.from.0.carry.1");
  assert.equal(widgetFormatOf(carried), 9);
  const days = { format: 9, steps: [{ id: "l", list: { from: [{ $from: "b", items: "x" }], where: [{ not: { field: "due", after: "now", days: { $setting: "days" } } }], limit: 5 } }] };
  assert.equal(ninth(days), "steps.0.list.where.0.not.days");
  assert.equal(ninth({ steps: [{ id: "l", list: { from: [{ $from: "b", items: "x", carry: ["name"] }], where: [{ field: "due", before: "now", days: 3 }] } }] }), undefined);
  assert.match(no(inbox((w) => { w.format = 8; w.steps.push({ id: "kept", list: { from: [{ $from: "mail", items: "items", carry: [{ field: "id", as: "mailId" }] }], limit: 5 } }); })), /It is of format 8, which has no steps\.1\.list\.from\.0\.carry\.0\./);
});
