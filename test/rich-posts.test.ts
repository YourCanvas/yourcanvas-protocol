import assert from "node:assert/strict";
import { test } from "node:test";
import { viewWrong, type Block } from "../src/widget/blocks.ts";
import { fifteenth, laterThan, widgetFormatOf } from "../src/widget/format.ts";
import { resolveView } from "../src/widget/resolve.ts";

const NOW = Date.parse("2026-12-11T12:00:00Z");
const POST: Block = {
  type: "col", children: [
    { type: "text", role: "body", value: { $item: "text" } },
    { type: "pictures", items: { $item: "images" }, picture: { $item: "picture", as: "picture" } },
    {
      type: "quote", when: { on: { $item: "quote" }, is: { not: { equals: null } } },
      children: [{ type: "text", role: "title", value: { $item: "quote.name" } }, { type: "text", role: "body", value: { $item: "quote.text" } }],
    },
  ],
} as Block;
const LIST: Block = { type: "repeat", items: { $from: "timeline", path: "items" }, item: POST } as Block;
const id = (n: number) => String(n).repeat(64);
const posts = [
  { text: "Five photos", images: [1, 2, 3, 4, 5].map((n) => ({ picture: id(n) })), quote: null },
  { text: "Quoting", images: [{ picture: null }], quote: { name: "Bakery", text: "Fresh bread" } },
];

test("a post's pictures show up to four of its list, those it has; a quoted post shows in its frame, and not when there is none", () => {
  assert.equal(viewWrong(LIST), undefined);
  const view = resolveView(LIST, { result: { json: { steps: { timeline: { items: posts } } } }, now: NOW, timeZone: "UTC", whole: true }) as any;
  const [first, second] = view.items.map((i: any) => i.block.children);
  assert.deepEqual(first.map((b: any) => b.type), ["text", "pictures"]);
  assert.deepEqual(first[1].pictures.map((p: any) => p.value), [1, 2, 3, 4].map(id));
  assert.deepEqual(second.map((b: any) => b.type), ["text", "quote"], "no picture, no row of pictures");
  assert.deepEqual(second[1].children.map((c: any) => c.parts[0].value.value), ["Bakery", "Fresh bread"]);
});

test("a row of pictures binds each picture of its list, as a picture", () => {
  assert.match(viewWrong({ type: "pictures", items: { $from: "timeline", path: "items" } } as Block) ?? "", /picture/);
  assert.match(viewWrong({ type: "pictures", items: { $from: "timeline", path: "items" }, picture: { $item: "picture" }, limit: 5 } as Block) ?? "", /limit/);
});

test("a widget file with a row of pictures or a quoted post is of widget format 15; an older format has none", () => {
  const file = { tile: { view: { type: "text", value: "x" }, detail: { view: LIST } } };
  assert.equal(fifteenth(file), "tile.detail.view.item.children[1]");
  assert.equal(widgetFormatOf(file), 15);
  assert.equal(laterThan(file, 14), "tile.detail.view.item.children[1]");
  assert.equal(laterThan(file, 15), undefined);
});
