import assert from "node:assert/strict";
import { test } from "node:test";
import { Plain } from "../src/widget/errors.ts";
import { blocksIn, LISTS, MAX_ITEMS, textsOfView, viewWrong, type Block } from "../src/widget/blocks.ts";
import { laterThan, thirteenth, widgetFormatOf } from "../src/widget/format.ts";
import { resolveView } from "../src/widget/resolve.ts";
import { renderView } from "../src/view/render.ts";
import type { Resolved } from "../src/widget/resolve.ts";
import { catalogFrom } from "../src/widget/steps.ts";
import { parseTask } from "../src/widget/tasks.ts";
import { parseTile, tileAgainst } from "../src/widget/tiles.ts";

const NOW = Date.parse("2026-12-09T12:00:00Z");
const OPEN = { open: true, item: true, where: "detail.open.view" };
const thread = (more: object = {}): Block => ({ type: "thread", items: { $open: "messages" }, text: { $item: "text" }, at: { $item: "at", as: "time" }, sender: { $item: "sender" }, mine: { $item: "fromMe" }, ...more } as Block);
const message = (i: number, more: object = {}) => ({ id: `m${i}`, sender: "", text: `Message ${i}`, at: new Date(NOW - (100 - i) * 60_000).toISOString(), fromMe: i % 2 === 0, media: null, ...more });
const open = (view: Block, messages: unknown[], more: object = {}) => resolveView(view, { open: { messages }, item: { name: "Priya" }, now: NOW, timeZone: "UTC", whole: true, ...more }) as any;

test("a thread goes in an opened item's view, with its list and its text; its time, sender, mine and picture are each message's", () => {
  assert.equal(viewWrong(thread(), OPEN), undefined);
  assert.equal(viewWrong({ type: "col", children: [{ type: "text", value: { $item: "name" } }, thread({ picture: { $item: "photo", as: "picture" }, more: "{n} older", empty: "No messages", limit: 30 })] }, OPEN), undefined);
  assert.equal(viewWrong(thread({ mine: { on: { $item: "direction" }, is: { equals: "out" } } }), OPEN), undefined, "mine as a condition on a field of the message");
  assert.equal(viewWrong({ type: "thread", items: { $open: "messages" }, text: { cases: { on: { $item: "media" }, when: [{ is: { equals: "image" }, value: "Photo" }], otherwise: { $item: "text" } } } }, OPEN), undefined, "only items and text are needed; text may be cases");
  assert.equal(viewWrong(thread(), {}), "view is a chat thread, which goes only in the view of an opened item (detail.open.view): there it scrolls, the newest message at the bottom.");
  assert.equal(viewWrong(thread(), { where: "detail.view" }), "detail.view is a chat thread, which goes only in the view of an opened item (detail.open.view): there it scrolls, the newest message at the bottom.");
  assert.equal(viewWrong({ type: "thread", items: { $open: "messages" } }, OPEN), 'detail.open.view is a thread, which needs "text".');
  assert.equal(viewWrong(thread({ at: { $item: "at", as: "number" } }), OPEN), 'detail.open.view.at is a time: "as" is "time".');
  assert.equal(viewWrong(thread({ mine: "yes" }), OPEN), 'detail.open.view.mine is whether a message is yours: { "$item": <a field that is true for yours> }, or { "on": { "$item": <a field> }, "is": <a condition on it> }.');
  assert.equal(viewWrong(thread({ mine: { $item: "fromMe", as: "text" } }), OPEN), 'detail.open.view.mine is whether a message is yours: { "$item": <a field that is true for yours> }, or { "on": { "$item": <a field> }, "is": <a condition on it> }.');
  assert.equal(viewWrong(thread({ mine: { on: { $item: "direction" }, is: { nearly: "out" } } }), OPEN)?.startsWith("detail.open.view.mine.is "), true);
  assert.equal(viewWrong(thread({ colour: "green" }), OPEN), 'detail.open.view is a thread, which has no "colour": a widget names roles and tones, never a colour, a size, a font or markup.');
  assert.ok(LISTS.includes("thread"), "its props are checked against a message of its list");
});

test("a thread keeps the read's order, oldest first, and past its most shows the newest: the rest is counted as older", () => {
  const all = Array.from({ length: 60 }, (_, i) => message(i));
  const drawn = open(thread({ more: "{n} older" }), all);
  assert.equal(drawn.type, "thread");
  assert.equal(drawn.total, 60);
  assert.equal(drawn.messages.length, MAX_ITEMS);
  assert.deepEqual([drawn.messages[0].text.value, drawn.messages.at(-1).text.value], ["Message 10", "Message 59"], "the newest at the bottom, the oldest cut");
  assert.equal(drawn.more, "{n} older");
  const limited = resolveView(thread({ limit: 3 }), { open: { messages: all }, item: {}, now: NOW }) as any;
  assert.deepEqual(limited.messages.map((m: any) => m.text.value), ["Message 57", "Message 58", "Message 59"], "a limit keeps the newest too");
  const few = open(thread(), all.slice(0, 4));
  assert.deepEqual(few.messages.map((m: any) => m.text.value), ["Message 0", "Message 1", "Message 2", "Message 3"]);
  assert.equal(few.total, 4);
  assert.deepEqual(open(thread({ empty: "No messages" }), []), { type: "thread", messages: [], total: 0, empty: "No messages" });
});

test("each message resolves its text (cases too), its time (null when the read has none), its sender, whether it is yours and its picture", () => {
  const photo = "a".repeat(64);
  const view = thread({
    text: { $item: "text" },
    media: { cases: { on: { $item: "media" }, when: [{ is: { equals: "image" }, value: "Photo" }], otherwise: "Attachment" } },
    picture: { $item: "photo", as: "picture" },
  });
  const drawn = open(view, [message(1, { sender: "Priya", fromMe: false }), message(2, { text: "", media: "image", at: null, photo }), message(3, { fromMe: true })]);
  assert.deepEqual(drawn.messages[0], { text: { as: "text", value: "Message 1" }, media: { as: "text", value: "Attachment" }, at: { as: "time", value: message(1).at }, sender: { as: "text", value: "Priya" }, mine: false, picture: null });
  assert.deepEqual(drawn.messages[1], { text: { as: "text", value: "" }, media: { as: "text", value: "Photo" }, at: null, sender: { as: "text", value: "" }, mine: true, picture: { as: "picture", value: photo } });
  assert.equal(drawn.messages[2].mine, true);
  const byCondition = open(thread({ mine: { on: { $item: "direction" }, is: { equals: "out" } } }), [message(1, { direction: "out" }), message(2, { direction: "in" })]);
  assert.deepEqual(byCondition.messages.map((m: any) => m.mine), [true, false]);
  const without = open({ type: "thread", items: { $open: "messages" }, text: { $item: "text" } } as Block, [message(1, { fromMe: true })]);
  assert.deepEqual(without.messages[0], { text: { as: "text", value: "Message 1" }, media: null, at: null, sender: null, mine: false, picture: null }, "without mine, every message is someone else's");
});

test("a thread's fixed words are translated by path: its more, its empty and its text's cases", () => {
  const view: Block = { type: "col", children: [{ type: "text", value: { $item: "name" } }, thread({
    media: { cases: { on: { $item: "media" }, when: [{ is: { equals: "image" }, value: "Photo" }], otherwise: "Attachment" } }, more: "{n} older", empty: "No messages",
  })] } as Block;
  assert.deepEqual(textsOfView(view), [["children.1.media.cases.when.0.value", "Photo"], ["children.1.media.cases.otherwise", "Attachment"], ["children.1.more", "{n} older"], ["children.1.empty", "No messages"]]);
  assert.deepEqual(blocksIn(view).map(({ block }) => block.type), ["col", "text", "thread"]);
});

test("a widget file with a thread is of widget format 13; an older format has none", () => {
  const file = { tile: { view: { type: "text", value: "x" }, detail: { open: { read: {}, view: { type: "col", children: [{ type: "text", value: "x" }, thread()] } } } } };
  assert.equal(thirteenth(file), "tile.detail.open.view.children[1]");
  assert.equal(widgetFormatOf(file), 13);
  assert.equal(laterThan(file, 12), "tile.detail.open.view.children[1]");
  assert.equal(laterThan(file, 13), undefined);
  assert.equal(thirteenth({ tile: { view: { type: "text", value: "x" }, sample: { type: "thread" } } }), undefined, "only a block of a view");
});

test("a thread's bindings are checked against a message of the list opening reads", () => {
  const object = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
  const MESSAGE = object({ id: { type: "string" }, sender: { type: "string" }, text: { type: "string" }, at: { type: ["string", "null"] }, fromMe: { type: "boolean" } });
  const operations = [
    { source: "chat", id: "chats.list", title: "Your chats", effect: "read", input: object({}), output: object({ items: { type: "array", items: object({ name: { type: "string" } }) } }) },
    { source: "chat", id: "chat.messages", title: "Open a chat", effect: "read", input: object({ chat: { type: "string" } }), output: object({ messages: { type: "array", items: MESSAGE } }) },
  ];
  const catalog = catalogFrom([{ id: "acc", source: "chat", name: "anna" }], operations);
  const task = parseTask({ name: "Chats", kind: "fixed run", accounts: ["acc"], when: { rrule: "FREQ=HOURLY", timeZone: "UTC" }, what: { steps: [{ id: "chats", account: "acc", operation: "chats.list" }] } }, NOW);
  const tile = (view: Block) => parseTile({ task: "t", view: { type: "repeat", items: { $from: "chats", path: "items" }, item: { type: "text", value: { $item: "name" }, tap: "open" } }, detail: { open: { read: { account: "acc", operation: "chat.messages", input: { chat: { $item: "name" } } }, view } } });
  assert.equal(tileAgainst(tile(thread()), task, catalog), undefined);
  assert.equal(tileAgainst(tile(thread({ sender: { $item: "author" } })), task, catalog), 'detail.open.view.sender takes "author" of each item, which the list does not give.');
  assert.equal(tileAgainst(tile(thread({ mine: { $item: "mine" } })), task, catalog), 'detail.open.view.mine takes "mine" of each item, which the list does not give.');
});

type Node = { tag: string; dataset: Record<string, string>; classes: Set<string>; kids: Node[]; attrs: Record<string, string>; textContent: string; style: { setProperty(): void } };
const node = (tag: string): Node => {
  const n: Node = {
    tag, dataset: {}, classes: new Set<string>(), kids: [], attrs: {}, textContent: "",
    set className(c: string) { for (const x of c.split(" ").filter(Boolean)) n.classes.add(x); },
    classList: { add: (...c: string[]) => c.forEach((x) => n.classes.add(x)), remove: (...c: string[]) => c.forEach((x) => n.classes.delete(x)), toggle() {} },
    style: { setProperty() {} },
    setAttribute: (k: string, v: string) => void (n.attrs[k] = v),
    append: (...k: Node[]) => void n.kids.push(...k),
    replaceChildren: (...k: Node[]) => void (n.kids = k),
    querySelectorAll: () => [],
  } as unknown as Node;
  return n;
};
const draw = (view: Resolved, options: Parameters<typeof renderView>[2] = {}): Node => {
  const was = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { value: { createElement: node }, configurable: true });
  try {
    return renderView(view, node("div") as unknown as HTMLElement, { lang: "en-GB", timeZone: "Europe/Amsterdam", now: NOW, ...options }) as unknown as Node;
  } finally {
    if (was) Object.defineProperty(globalThis, "document", was);
    else delete (globalThis as { document?: unknown }).document;
  }
};
const text = (value: string) => ({ as: "text" as const, value });
const time = (value: string) => ({ as: "time" as const, value });
const said = (n: Node): string => n.textContent + n.kids.map(said).join("");
const find = (n: Node, cls: string): Node[] => [...(n.classes.has(cls) ? [n] : []), ...n.kids.flatMap((k) => find(k, cls))];

test("a thread is drawn as a chat: yours on the right, theirs on the left, a sender once per run, a line for each day, the older count on top", () => {
  const m = (t: string, at: string | null, mine: boolean, sender = "") => ({ text: text(t), media: text("Photo"), at: at ? time(at) : null, sender: mine ? null : text(sender), mine, picture: null });
  const view: Resolved = {
    type: "thread", total: 9, more: "{n} older",
    messages: [
      m("Still on for Saturday?", "2026-12-08T18:02:00Z", false, "Priya"),
      m("I'll bring the games", "2026-12-08T18:03:00Z", false, ""),
      m("Yes! 7 pm", "2026-12-08T18:10:00Z", true),
      m("", null, false, ""),
      m("Here is the map", "2026-12-09T09:30:00Z", false, "Priya"),
      m("Jonas joined", "2026-12-09T09:31:00Z", false, "Jonas"),
    ],
  };
  const drawn = draw(view);
  assert.equal(drawn.dataset.b, "thread");
  assert.ok(drawn.classes.has("yc-thread"));
  assert.equal(said(find(drawn, "yc-th-more")[0]!), "3 older", "what the read had before the newest, on top");
  assert.equal(drawn.kids[0], find(drawn, "yc-th-more")[0]);
  const items = find(drawn, "yc-th-items")[0]!.kids;
  assert.deepEqual(items.map((k) => (k.classes.has("yc-th-day") ? `day ${said(k)}` : `${k.classes.has("yc-th-mine") ? "mine" : "theirs"}${k.classes.has("yc-th-first") ? " first" : ""}${k.classes.has("yc-th-last") ? " last" : ""}`)), [
    "day Yesterday", "theirs first", "theirs last", "mine first last", "theirs first last", "day Today", "theirs first last", "theirs first last",
  ]);
  assert.deepEqual(find(drawn, "yc-th-who").map(said), ["Priya", "Priya", "Jonas"], "the sender above the first of each run of theirs; an empty sender goes on the run before it");
  assert.deepEqual(find(drawn, "yc-th-at").map(said), ["19:02", "19:03", "19:10", "", "10:30", "10:31"].filter(Boolean), "the clock in the bubble's corner, in the device's time zone; none without a time");
  const groups = items.filter((k) => k.classes.has("yc-th-m"));
  assert.deepEqual(groups.map((g) => [g.attrs.role, g.attrs["aria-label"]]), [
    ["group", "Priya, Yesterday 19:02"], ["group", "Priya, Yesterday 19:03"], ["group", "You, Yesterday 19:10"], ["group", "Priya, Yesterday"], ["group", "Priya, Today 10:30"], ["group", "Jonas, Today 10:31"],
  ]);
  assert.equal(find(drawn, "yc-th-who")[0]!.attrs["aria-hidden"], "true", "the group's name says who; the line above is not read twice");
  assert.deepEqual(find(drawn, "yc-th-t").map((t) => [said(t), t.classes.has("yc-th-media")]).slice(2, 5), [["Yes! 7 pm", false], ["Photo", true], ["Here is the map", false]], "a message without text says its media words, quiet");
  const nl = draw({ ...view, messages: view.messages.slice(2, 3) }, { lang: "nl-NL", words: { you: "Jij" } });
  assert.deepEqual(find(nl, "yc-th-m").map((g) => g.attrs["aria-label"]), ["Jij, Gisteren 19:10"]);
  const two = draw({ ...view, messages: view.messages.slice(0, 5) });
  assert.deepEqual(find(two, "yc-th-who").map(said), [], "with one other person (a chat of two) no names above the bubbles");
  assert.deepEqual(find(two, "yc-th-m").map((g) => g.attrs["aria-label"].split(",")[0]), ["Priya", "Priya", "You", "Priya", "Priya"], "but each message still says who");
});

test("a thread without messages says its empty words; a day further back is its weekday, then its date", () => {
  assert.equal(said(find(draw({ type: "thread", total: 0, messages: [], empty: "No messages" }), "yc-empty")[0]!), "No messages");
  const day = (at: string) => said(find(draw({ type: "thread", total: 1, messages: [{ text: text("x"), media: null, at: time(at), sender: null, mine: true, picture: null }] }), "yc-th-day")[0]!);
  assert.equal(day("2026-12-06T10:00:00Z"), "Sunday");
  assert.equal(day("2026-11-20T10:00:00Z"), "20 November");
  assert.equal(day("2025-11-20T10:00:00Z"), "20 November 2025");
});

test("view.css draws a thread from the client's tokens: theirs quiet, yours the soft accent, never the strong one", async () => {
  const { readFileSync } = await import("node:fs");
  const css = readFileSync(new URL("../src/view/view.css", import.meta.url), "utf8");
  const rules = css.split("\n").filter((l) => l.includes(".yc-th"));
  assert.ok(rules.length > 0);
  assert.ok(rules.some((l) => /\.yc-th-mine > \.yc-th-b \{[^}]*var\(--acc-soft\)/.test(l)));
  assert.ok(!rules.some((l) => /var\(--acc\)/.test(l)), "the strong accent is harsh in glass");
  assert.ok(!rules.some((l) => /#[0-9a-f]{3,6}\b|rgba?\(/i.test(l)), "no colour of its own");
});

test("a thread refused outside an opened item keeps a tile from being saved", () => {
  assert.throws(() => parseTile({ task: "t", view: thread() }), (e: unknown) => e instanceof Plain && e.message.includes("view is a chat thread"));
});

test("tail slicing preserves inherited sender from cut-off run headers and keeps group context", () => {
  const all = Array.from({ length: 55 }, (_, i) => message(i, {
    fromMe: false,
    sender: i === 0 ? "Hanna" : i === 52 ? "Jonas" : "",
    at: new Date(NOW - (55 - i) * 60_000).toISOString(),
  }));
  const resolved = open(thread({ more: "{n} older" }), all);
  assert.equal(resolved.group, true);
  assert.equal(resolved.messages.length, MAX_ITEMS);
  assert.equal(resolved.messages[0].sender.value, "Hanna");
  const drawn = draw(resolved);
  assert.deepEqual(find(drawn, "yc-th-who").map(said), ["Hanna", "Jonas"]);
  const groups = find(drawn, "yc-th-m");
  assert.match(groups[0]!.attrs["aria-label"] ?? "", /^Hanna, Today /);
  assert.match(groups[47]!.attrs["aria-label"] ?? "", /^Jonas, Today /);

  const onlyJonasLeft = Array.from({ length: 55 }, (_, i) => message(i, {
    fromMe: i === 4,
    sender: i === 0 ? "Hanna" : i === 5 ? "Jonas" : "",
    at: new Date(NOW - (55 - i) * 60_000).toISOString(),
  }));
  const resolvedJonas = open(thread(), onlyJonasLeft);
  assert.equal(resolvedJonas.group, true);
  assert.deepEqual(find(draw(resolvedJonas), "yc-th-who").map(said), ["Jonas"]);
});

test("a one-to-one chat whose messages omit sender uses the conversation peer for accessible names without showing headings", () => {
  const direct: Resolved = {
    type: "thread", total: 2,
    messages: [
      { text: text("Still on?"), media: null, at: time("2026-12-09T11:00:00Z"), sender: text(""), mine: false, picture: null },
      { text: text("Yes!"), media: null, at: time("2026-12-09T11:05:00Z"), sender: text(""), mine: true, picture: null },
    ],
  };
  const viaOption = draw(direct, { peer: "Priya" });
  assert.deepEqual(find(viaOption, "yc-th-who").map(said), []);
  assert.deepEqual(find(viaOption, "yc-th-m").map((g) => g.attrs["aria-label"]), ["Priya, Today 12:00", "You, Today 12:05"]);

  const viaHead = draw({ type: "col", children: [{ type: "text", role: "head", parts: [{ text: "Priya" }] }, direct] });
  assert.deepEqual(find(viaHead, "yc-th-who").map(said), []);
  assert.deepEqual(find(viaHead, "yc-th-m").map((g) => g.attrs["aria-label"]), ["Priya, Today 12:00", "You, Today 12:05"]);
});
