import assert from "node:assert/strict";
import { test } from "node:test";
import { Plain } from "../src/widget/errors.ts";
import { viewWrong } from "../src/widget/blocks.ts";
import { MOST_TEXTS, parseTask } from "../src/widget/tasks.ts";
import { aiSchema, catalogFrom, outputSchemaOf, stepsAgainst } from "../src/widget/steps.ts";
import { asideInput, itemKey, openedItem, parseTile, tileAgainst, typedFields, typedWrong, type Tile } from "../src/widget/tiles.ts";
import { renderView } from "../src/view/render.ts";
import type { Resolved } from "../src/widget/resolve.ts";

const NOW = Date.parse("2026-12-09T09:00:00Z");
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const MAIL = object({ id: { type: "string" }, threadId: { type: "string" }, subject: { type: "string" }, from: { type: "string" }, receivedAt: { type: "string", format: "date-time" } });
const OPERATIONS = [
  { source: "mail", id: "inbox.list", title: "Your inbox", effect: "read", input: object({}, []), output: object({ items: { type: "array", items: MAIL } }) },
  { source: "mail", id: "message.get", title: "A mail", effect: "read", input: object({ id: { type: "string" } }), output: object({ body: { type: "string" } }) },
  { source: "mail", id: "mail.reply.draft", title: "Save a reply as a draft", effect: "action", input: object({ threadId: { type: "string" }, body: { type: "string" } }), output: object({ id: { type: "string" } }) },
  { source: "mail", id: "mail.label", title: "Label a mail", effect: "action", input: object({ id: { type: "string" }, labels: { type: "array", items: { type: "string" } } }), output: object({ id: { type: "string" } }) },
];
const ACCOUNTS = [{ id: "acc-mail", source: "mail", name: "sanne@example.com", settings: {} }];
const catalog = catalogFrom(ACCOUNTS, OPERATIONS);

function refusal(work: () => unknown): string {
  try {
    work();
  } catch (error) {
    if (!(error instanceof Plain)) throw error;
    return error.message.replace(/^This (widget file|task|tile) cannot be (used|saved)\. /, "");
  }
  assert.fail("it was accepted");
}

const AI = { id: "id", watch: ["receivedAt"], prompt: "Label each mail waiting when it asks me something, else skip. The text: for waiting a short reply draft in the mail's language, else in a few words why it needs no answer.", gives: { label: ["waiting", "skip"], text: 600 }, most: 20 };
const TASK = parseTask({
  name: "Waiting on you", kind: "fixed run", accounts: ["acc-mail"], when: "by hand",
  what: { steps: [
    { id: "mail", account: "acc-mail", operation: "inbox.list", input: {} },
    { id: "triage", list: { from: [{ $from: "mail", items: "items" }], limit: 50, ai: AI } },
    { id: "waiting", list: { from: [{ $from: "triage", items: "items" }], where: [{ field: "ai.label", equals: "waiting" }], limit: 20 } },
    { id: "hidden", list: { from: [{ $from: "triage", items: "items" }], where: [{ not: { field: "ai.label", equals: "waiting" } }], totals: { n: { count: true } }, limit: 20 } },
  ] },
}, NOW);

const REPLY = { type: "input", name: "reply", label: "Your reply", for: "action", value: { $item: "ai.text" }, lines: 6, most: 600 };
const ASK = { type: "input", name: "ask", label: "Ask for another draft", for: "ai" };
const tile = (change: (t: any) => void = () => {}): Tile => {
  const t: any = {
    task: "Waiting on you", label: "Waiting on you",
    view: { type: "repeat", items: { $from: "waiting", path: "items" }, item: { type: "text", role: "title", value: { $item: "subject" }, tap: "open" } },
    detail: { open: { read: { account: "acc-mail", operation: "message.get", input: { id: { $item: "id" } } }, view: { type: "col", children: [{ type: "text", value: { $open: "body" } }, REPLY, ASK] } } },
    aside: { verb: "Save draft", act: { account: "acc-mail", operation: "mail.reply.draft", input: { threadId: { $item: "threadId" }, body: { $input: "reply" } } }, back: ["receivedAt"] },
  };
  change(t);
  return t;
};

test("a text field goes only in an opened item's view, never in a gallery widget, its name its own, its start text the item's or fixed", () => {
  const open = { open: true, item: true, where: "detail.open.view" };
  assert.equal(viewWrong({ type: "col", children: [REPLY, ASK] }, open), undefined);
  assert.match(viewWrong(REPLY)!, /^view is a text field, which goes only in the view of an opened item \(detail\.open\.view\)/);
  assert.match(viewWrong(REPLY, { ...open, gallery: true })!, /a gallery widget only reads: it has none/);
  assert.match(viewWrong({ type: "col", children: [REPLY, { ...ASK, name: "reply" }] }, open)!, /children\[1\]\.name "reply" is the name of another text field too/);
  assert.match(viewWrong({ ...REPLY, name: "Reply" }, open)!, /\.name is a short name in small letters/);
  assert.match(viewWrong({ ...ASK, value: "hi" }, open)!, /asks the AI step again, and starts empty/);
  assert.match(viewWrong({ ...REPLY, value: { $from: "mail", path: "items" } }, open)!, /\.value is the text it starts with: fixed words, the item's/);
  assert.equal(viewWrong({ ...REPLY, value: { $open: "body" } }, open), undefined);
  assert.equal(viewWrong({ ...REPLY, value: "Thanks!" }, open), undefined);
  assert.match(viewWrong({ ...REPLY, label: "Approve this reply" }, open)!, /\.label names what to type, never approves/);
  assert.match(viewWrong({ ...REPLY, most: 2001 }, open)!, /\.most is a whole number from 1 to 2000/);
  assert.match(viewWrong({ ...REPLY, for: "send" }, open)!, /\.for is one of "action", "ai"/);
});

test("a tile's text fields and its set-aside take each other: every action field in its input, every $input a field for the action", () => {
  assert.deepEqual(parseTile(tile()).aside!.act.input, { threadId: { $item: "threadId" }, body: { $input: "reply" } });
  assert.match(refusal(() => parseTile(tile((t) => (t.aside.act.input.body = { $input: "note" })))), /aside\.act\.input takes the text field "note", which detail\.open\.view has not/);
  assert.match(refusal(() => parseTile(tile((t) => (t.aside.act.input.body = { $input: "ask" })))), /which asks the AI step again: its "for" is "action"/);
  assert.match(refusal(() => parseTile(tile((t) => delete t.aside.act.input.body))), /The text field "reply" is for the action, and aside\.act\.input does not take it/);
  assert.match(refusal(() => parseTile(tile((t) => delete t.aside))), /the tile sets no item aside: its text goes into the item's action, "aside"/);
  assert.match(refusal(() => parseTile(tile((t) => (t.aside.act.input.body = { $input: "reply", $item: "x" })))), /aside\.act\.input\.body is what the person typed in a text field of the opened item/);
  assert.match(refusal(() => parseTile(tile((t) => (t.aside.verb = "Approve")))), /aside\.verb runs the action, never approves/);
  assert.match(refusal(() => parseTile(tile((t) => (t.view.item = { type: "col", children: [t.view.item, REPLY] })))), /view\.item\.children\[1\] is a text field, which goes only in the view of an opened item/);
});

test("against its task: the action takes text where a field's goes; a field for ai needs the AI step its items come from", () => {
  assert.equal(tileAgainst(parseTile(tile()), TASK, catalog), undefined);
  assert.match(tileAgainst(parseTile(tile((t) => (t.aside.act = { account: "acc-mail", operation: "mail.label", input: { id: { $item: "id" }, labels: { $input: "reply" } } }))), TASK, catalog)!,
    /aside\.act\.input\.labels takes the text field "reply", and the action takes no text there/);
  const plain = parseTask({ name: "Waiting on you", kind: "fixed run", accounts: ["acc-mail"], when: "by hand", what: { steps: [{ id: "mail", account: "acc-mail", operation: "inbox.list", input: {} }, { id: "waiting", list: { from: [{ $from: "mail", items: "items" }], limit: 20 } }] } }, NOW);
  assert.match(tileAgainst(parseTile(tile()), plain, catalog)!, /The text field "ask" asks the AI step again, and the task has none/);
  assert.match(tileAgainst(parseTile(tile((t) => (t.view.items = { $from: "mail", path: "items" }))), TASK, catalog)!, /the items the widget opens do not come from the AI step "triage"/);
});

test("what a person typed fits the field before it goes into the action, and never changes the item's key", () => {
  const t = parseTile(tile());
  assert.deepEqual([...typedFields(t)], [["reply", { most: 600, oneLine: false }]]);
  assert.equal(typedWrong(t, { reply: "Ja, zaterdag kan.\nGroet, Roy" }), undefined);
  assert.equal(typedWrong(t, undefined), 'The set-aside takes the text of "reply".');
  assert.equal(typedWrong(t, { reply: "  " }), 'The text field "reply" is empty.');
  assert.equal(typedWrong(t, { reply: "x".repeat(601) }), 'The text field "reply" holds more than 600 characters.');
  assert.equal(typedWrong(t, { reply: "ok", ask: "shorter" }), 'The set-aside takes no text field "ask".');
  assert.equal(typedWrong(t, { reply: "ok\u0000" }), 'The text field "reply" holds a character that is not plain text.');
  const one = parseTile(tile((x) => (x.detail.open.view.children[1] = { ...REPLY, lines: 1 })));
  assert.equal(typedWrong(one, { reply: "two\nlines" }), 'The text field "reply" holds a character that is not plain text.');
  assert.equal(typedWrong(parseTile(tile((x) => (delete x.aside.act.input.body, x.detail.open.view.children.splice(1, 1)))), { reply: "x" }), "This set-aside takes no typed text.");
  const item = { id: "m1", threadId: "t1", subject: "Taart zaterdag", from: "Sanne", receivedAt: "2026-12-09T08:00:00Z", ai: { label: "waiting", text: "Ja, kan." } };
  assert.deepEqual(asideInput(t, item, { reply: "Ja, zaterdag kan." }), { threadId: "t1", body: "Ja, zaterdag kan." });
  assert.deepEqual(asideInput(t, item), { threadId: "t1", body: null });
  assert.equal(itemKey(t, item), itemKey(t, { ...item, ai: { label: "waiting", text: "Anders." } }));
});

test("an opened item's text field starts with the item's value, cut to its most, a one-line field on one line", () => {
  const item = { id: "m1", threadId: "t1", subject: "Taart", ai: { label: "waiting", text: "Hoi Sanne,\nja, dat kan." } };
  const fields = (t: Tile) => {
    const view = openedItem(t, undefined, item, { body: "Kan het zaterdag?" }) as Extract<Resolved, { type: "col" }>;
    return view.children.filter((c) => c.type === "input");
  };
  assert.deepEqual(fields(parseTile(tile())), [
    { type: "input", name: "reply", label: "Your reply", text: "Hoi Sanne,\nja, dat kan.", lines: 6, most: 600, for: "action" },
    { type: "input", name: "ask", label: "Ask for another draft", text: "", lines: 1, most: 200, for: "ai" },
  ]);
  assert.deepEqual(fields(parseTile(tile((t) => (t.detail.open.view.children[1] = { ...REPLY, lines: 1, most: 8 })))).map((f) => (f as { text: string }).text), ["Hoi Sann", ""]);
  assert.deepEqual(fields(parseTile(tile((t) => (t.detail.open.view.children[1] = { ...REPLY, lines: 1 })))).map((f) => (f as { text: string }).text), ["Hoi Sanne, ja, dat kan.", ""]);
});

test("the AI step gives a label and a text at once: each item's ai is { label, text }, a list step filters on its label, and a run's words are bounded", () => {
  assert.deepEqual(aiSchema(AI.gives), { type: ["object", "null"], properties: { label: { type: "string", enum: ["waiting", "skip"] }, text: { type: "string", maxLength: 600 } }, required: ["label", "text"], additionalProperties: false });
  assert.equal(stepsAgainst(TASK, catalog), undefined);
  const hidden = (outputSchemaOf(TASK, (TASK.what as { steps: any[] }).steps[3], catalog) as any).properties.items.items;
  assert.equal(hidden.properties.ai.properties.text.maxLength, 600);
  const task = (gives: object, most = 20) => () => parseTask({ name: "T", kind: "fixed run", accounts: ["acc-mail"], when: "by hand", what: { steps: [{ id: "mail", account: "acc-mail", operation: "inbox.list", input: {} }, { id: "triage", list: { from: [{ $from: "mail", items: "items" }], limit: 50, ai: { ...AI, gives, most } } }] } }, NOW);
  assert.match(refusal(task({ label: ["waiting", "skip"], text: 1000 })), new RegExp(`gives up to 20 items 1000 characters each, and one run's words are at most ${MOST_TEXTS}`));
  assert.doesNotThrow(task({ label: ["waiting", "skip"], text: 1000 }, 12));
  assert.doesNotThrow(task({ text: 1000 }, 12));
  assert.match(refusal(task({ text: 600 }, 21)), /keep the text tight \(about 120 for a reason, 600 for a draft\)/);
  assert.match(refusal(task({ label: ["waiting"], text: 100 })), /list\.ai\.gives is \{ "text"/);
});

test("a text field is drawn with its label, its typed text over the start, its most, and the client's words on its button", () => {
  type Node = Record<string, any> & { kids: Node[]; tag: string; dataset: Record<string, string>; attrs: Record<string, string> };
  const node = (tag: string): Node => {
    const n: Node = {
      tag, kids: [], dataset: {}, attrs: {}, className: "", textContent: "", value: "", firstChild: null, lastChild: null,
      classList: { add() {}, remove() {} }, style: { setProperty() {} },
      append: (...k: Node[]) => void n.kids.push(...k), replaceChildren: (...k: Node[]) => void (n.kids = k),
      setAttribute: (k: string, v: string) => void (n.attrs[k] = v), addEventListener() {}, querySelectorAll: () => [],
    };
    return n;
  };
  const all = (n: Node): Node[] => [n, ...n.kids.flatMap(all)];
  const was = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { value: { createElement: node }, configurable: true });
  try {
    const field = (r: Resolved, options = {}) => all(renderView(r, node("div") as unknown as HTMLElement, options) as unknown as Node);
    const reply: Resolved = { type: "input", name: "reply", label: "Your reply", text: "Ja, kan.", lines: 6, most: 600, for: "action" };
    const drawn = field(reply, { words: { act: "Save draft" }, typed: { reply: "Ja, zaterdag kan." } });
    const box = drawn.find((n) => n.dataset.input === "reply")!;
    const area = drawn.find((n) => n.tag === "textarea")!;
    const label = drawn.find((n) => n.tag === "label")!;
    assert.deepEqual([box.dataset.for, area.value, area.maxLength, area.rows, label.textContent, label.htmlFor === area.id], ["action", "Ja, zaterdag kan.", 600, 6, "Your reply", true]);
    assert.equal(drawn.find((n) => n.dataset.submit === "")!.textContent, "Save draft");
    const ask = field({ type: "input", name: "ask", label: "Ask for another draft", text: "", lines: 1, most: 200, for: "ai" }, { words: { again: "Opnieuw vragen" } });
    assert.deepEqual([ask.find((n) => n.tag === "input")!.type, ask.find((n) => n.dataset.submit === "")!.textContent], ["text", "Opnieuw vragen"]);
  } finally {
    if (was) Object.defineProperty(globalThis, "document", was);
    else delete (globalThis as { document?: unknown }).document;
  }
});
