import assert from "node:assert/strict";
import { test } from "node:test";
import { viewWrong, type Block } from "../src/widget/blocks.ts";
import { laterThan, sixteenth, widgetFormatOf } from "../src/widget/format.ts";
import { resolveView, type Message, type Resolved } from "../src/widget/resolve.ts";
import { renderView } from "../src/view/render.ts";

const NOW = Date.parse("2026-12-12T12:00:00Z");
const OPEN = { open: true, item: true, where: "detail.open.view" };
const A = "a".repeat(64), B = "b".repeat(64), C = "c".repeat(64), D = "d".repeat(64), E = "e".repeat(64);
const thread = (more: object = {}): Block => ({ type: "thread", items: { $open: "messages" }, text: { $item: "text" }, sender: { $item: "sender" }, mine: { $item: "fromMe" }, ...more } as Block);
const MEDIA = {
  avatar: { $item: "face", as: "picture" }, pictures: { items: { $item: "photos" }, picture: { $item: "picture", as: "picture" } }, clip: { $item: "clip", as: "picture" },
  motion: { $item: "kind" }, duration: { $item: "length" }, link: { $item: "address" },
};

test("a thread binds each message's face, pictures, clip, GIF or video, length and link; a wrong one is refused in words", () => {
  assert.equal(viewWrong(thread(MEDIA), OPEN), undefined);
  assert.equal(viewWrong(thread({ pictures: { $item: "photos" } }), OPEN), 'detail.open.view.pictures is a message\'s pictures: { "items": { "$item": <the list in the message> }, "picture": { "$item": <the picture in each of its entries> } }.');
  assert.equal(viewWrong(thread({ pictures: { items: { $open: "photos" }, picture: { $item: "picture" } } }), OPEN), 'detail.open.view.pictures.items is the list in the message, { "$item": "<dotted path in the message>" }.');
  assert.equal(viewWrong(thread({ clip: { $item: "clip", as: "text" } }), OPEN), 'detail.open.view.clip is a picture: "as" is "picture".');
  assert.equal(viewWrong(thread({ link: { $item: "address", as: "picture" } }), OPEN), 'detail.open.view.link is a text: "as" is "text".');
});

test("a widget file whose thread has any of them is of widget format 16; a thread without them stays 13", () => {
  const file = (more: object) => ({ tile: { view: { type: "text", value: "x" }, detail: { open: { read: {}, view: thread(more) } } } });
  for (const key of Object.keys(MEDIA)) {
    const one = file({ [key]: (MEDIA as Record<string, unknown>)[key] });
    assert.equal(sixteenth(one), "tile.detail.open.view", key);
    assert.equal(widgetFormatOf(one), 16, key);
    assert.equal(laterThan(one, 15), "tile.detail.open.view", key);
  }
  assert.equal(widgetFormatOf(file({ picture: { $item: "photo", as: "picture" } })), 13);
});

test("each message resolves its face, up to four pictures, its clip, gif or video, its length, and an https link only", () => {
  const messages = [
    { text: "", sender: "Priya", fromMe: false, face: A, photos: [{ picture: B }, { picture: null }, { picture: C }, { picture: D }, { picture: E }, { picture: A }], kind: "GIF", clip: E, length: "0:04", address: "https://chat.example/m/1" },
    { text: "Look", sender: "Jonas", fromMe: false, face: null, photos: [], kind: "audio", address: "javascript:alert(1)" },
    { text: "", sender: "Jonas", fromMe: false, kind: true },
  ];
  const drawn = resolveView(thread(MEDIA), { open: { messages }, item: {}, now: NOW, timeZone: "UTC", whole: true }) as Extract<Resolved, { type: "thread" }>;
  const [one, two] = drawn.messages as [Message, Message];
  assert.deepEqual(one.avatar, { as: "picture", value: A });
  assert.deepEqual(one.pictures?.map((p) => p.value), [B, C, D, E], "a picture not taken is left out, and four at most");
  assert.deepEqual([one.clip?.value, one.motion, one.duration?.value, one.link], [E, "gif", "0:04", "https://chat.example/m/1"]);
  assert.deepEqual([two.avatar, two.pictures, two.clip, two.motion, two.link], [null, [], null, undefined, undefined], "neither audio nor a script address");
  assert.equal(drawn.messages[2]!.motion, "video", "a read that says only that it has a video");
  const plain = resolveView(thread(), { open: { messages }, item: {}, now: NOW }) as Extract<Resolved, { type: "thread" }>;
  assert.deepEqual(Object.keys(plain.messages[0]!), ["text", "media", "at", "sender", "mine", "picture"], "a thread of before resolves as it did");
});

type Node = { tag: string; dataset: Record<string, string>; classes: Set<string>; kids: Node[]; attrs: Record<string, string>; textContent: string; on: string[]; [k: string]: unknown };
const node = (tag: string): Node => {
  const n: Node = {
    tag, dataset: {}, classes: new Set<string>(), kids: [], attrs: {}, textContent: "", on: [],
    set className(c: string) { for (const x of c.split(" ").filter(Boolean)) n.classes.add(x); },
    classList: { add: (...c: string[]) => c.forEach((x) => n.classes.add(x)), remove: (...c: string[]) => c.forEach((x) => n.classes.delete(x)), contains: (c: string) => n.classes.has(c), toggle() {} },
    style: { setProperty() {} },
    setAttribute: (k: string, v: string) => void (n.attrs[k] = v),
    getAttribute: (k: string) => n.attrs[k] ?? null,
    addEventListener: (type: string, fn: () => void) => void (n.on.push(type), (n.fns as Record<string, () => void>)[type] = fn),
    fns: {},
    append: (...k: Node[]) => void (n.kids.push(...k), k.forEach((x) => (x.parentElement = n))),
    remove: () => void ((n.parentElement as Node | undefined)?.kids.splice((n.parentElement as Node).kids.indexOf(n), 1)),
    querySelector: (sel: string) => find(n, sel.slice(1))[0] ?? null,
    replaceChildren: (...k: Node[]) => void (n.kids = k),
    querySelectorAll: () => [],
  } as unknown as Node;
  return n;
};
const draw = (messages: Message[], group = false): Node => {
  const was = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { value: { createElement: node, createElementNS: (_: string, tag: string) => node(tag) }, configurable: true });
  try {
    const view = { type: "thread", total: messages.length, messages, ...(group ? { group: true } : {}) } as Resolved;
    return renderView(view, node("div") as unknown as HTMLElement, { lang: "en-GB", timeZone: "UTC", now: NOW }) as unknown as Node;
  } finally {
    if (was) Object.defineProperty(globalThis, "document", was);
    else delete (globalThis as { document?: unknown }).document;
  }
};
const find = (n: Node, cls: string): Node[] => [...(n.classes.has(cls) ? [n] : []), ...n.kids.flatMap((k) => find(k, cls))];
const tags = (n: Node, tag: string): Node[] => [...(n.tag === tag ? [n] : []), ...n.kids.flatMap((k) => tags(k, tag))];
const said = (n: Node): string => n.textContent + n.kids.map(said).join("");
const pic = (value: string) => ({ as: "picture" as const, value });
const text = (value: string) => ({ as: "text" as const, value });
const m = (more: Partial<Message>): Message => ({ text: text(""), media: text("Photo"), at: null, sender: text("Priya"), mine: false, picture: null, ...more });

test("in a group the others' runs show their face once, their initials until the picture comes; a chat of two shows none", () => {
  const messages = [m({ text: text("Hi"), avatar: pic(A) }), m({ text: text("Here?"), avatar: pic(A), sender: text("") }), m({ text: text("Yes"), sender: text("Jonas"), avatar: null }), m({ text: text("Me"), mine: true, sender: null, avatar: null })];
  const drawn = draw(messages, true);
  assert.ok(drawn.classes.has("yc-th-faces"));
  const faces = find(drawn, "yc-th-face");
  assert.deepEqual(faces.map((f) => [f.dataset.picture, said(f)]), [[A, "P"], [undefined, "J"]], "once per run of theirs, never beside yours");
  assert.equal(faces[0]!.attrs["aria-hidden"], "true");
  assert.equal(find(draw(messages.slice(0, 2)), "yc-th-face").length, 0);
});

test("a picture without words shows no media words, and is named by them; several sit two by two", () => {
  const drawn = draw([m({ picture: pic(A) }), m({ pictures: [pic(A), pic(B), pic(C)], text: text("Our trip") })]);
  const [bare, worded] = find(drawn, "yc-th-b");
  assert.ok(bare!.classes.has("yc-th-bare"));
  assert.equal(find(bare!, "yc-th-t").length, 0, "no Photo under a photo");
  assert.deepEqual([find(bare!, "yc-th-img")[0]!.dataset.picture, find(bare!, "yc-th-img")[0]!.attrs["aria-label"]], [A, "Photo"]);
  const grid = find(worded!, "yc-th-pics")[0]!;
  assert.equal(grid.dataset.n, "3");
  assert.deepEqual(grid.kids.map((k) => k.dataset.picture), [A, B, C]);
  assert.equal(said(find(worded!, "yc-th-t")[0]!), "Our trip");
  assert.equal(said(find(draw([m({})]), "yc-th-t")[0]!), "Photo", "a message with neither text nor picture still says its media words");
});

test("a GIF's clip loops muted in place; a video's clip waits for a tap with its controls; without a clip its still opens its link", () => {
  const gif = draw([m({ picture: pic(A), clip: pic(B), motion: "gif", media: text("GIF") })]);
  const [loop] = tags(gif, "video");
  assert.equal(loop!.dataset.clip, B);
  assert.deepEqual(["autoplay", "muted", "loop", "playsinline", "controls"].map((a) => a in loop!.attrs), [true, true, true, true, false]);
  assert.deepEqual([loop!.attrs.role, loop!.tabIndex, loop!.on.includes("click"), loop!.on.includes("keydown")], ["button", 0, true, true], "a tap or a key pauses the loop");
  assert.equal(said(find(gif, "yc-th-play")[0]!), "GIF", "said in a corner while it does not play");
  assert.equal(find(gif, "yc-th-img")[0]!.dataset.picture, A, "its still under it until the clip plays");
  const video = draw([m({ picture: pic(A), clip: pic(B), motion: "video", duration: text("0:42"), link: "https://chat.example/m/1" })]);
  const [tap] = tags(video, "video");
  assert.deepEqual(["autoplay", "controls"].map((a) => a in tap!.attrs), [false, true]);
  assert.equal(said(find(video, "yc-th-play")[0]!), "0:42");
  assert.equal(find(video, "yc-th-pic")[0]!.dataset.tap, undefined, "a clip that plays here opens nothing");
  assert.ok(find(video, "yc-th-play")[0]!.classes.has("yc-th-still"), "its length in a corner until its controls show");
  const failing = draw([m({ picture: pic(A), clip: pic(B), motion: "video", duration: text("0:42"), link: "https://chat.example/m/1" })]);
  const [broken] = tags(failing, "video");
  const fallback = find(failing, "yc-th-pic")[0]!;
  (broken!.fns as Record<string, () => void>).error!();
  assert.equal(tags(failing, "video").length, 0, "a clip that cannot play is taken away");
  assert.deepEqual([fallback.dataset.tap, fallback.dataset.href, fallback.attrs.role, fallback.tabIndex, fallback.attrs["aria-label"], find(fallback, "yc-th-play")[0]!.classes.has("yc-th-still")],
    ["link", "https://chat.example/m/1", "link", 0, "Photo (chat.example)", false], "its still opens its link, by a tap or the keyboard");
  const big = draw([m({ picture: pic(A), motion: "video", duration: text("3:10"), link: "https://chat.example/m/2" })]);
  const box = find(big, "yc-th-pic")[0]!;
  assert.deepEqual([box.dataset.tap, box.dataset.href, said(find(big, "yc-th-play")[0]!)], ["link", "https://chat.example/m/2", "3:10"]);
  assert.equal(tags(big, "video").length, 0);
  const gifStill = find(draw([m({ picture: pic(A), motion: "gif" })]), "yc-th-play")[0]!;
  assert.deepEqual([said(gifStill), gifStill.classes.has("yc-th-still")], ["GIF", true], "a still that neither plays nor opens says what it is in a corner, no play mark in its middle");
  assert.equal(find(big, "yc-th-play")[0]!.classes.has("yc-th-still"), false);
});
