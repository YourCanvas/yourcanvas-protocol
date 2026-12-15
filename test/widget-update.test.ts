import assert from "node:assert/strict";
import { test } from "node:test";
import { carriedOver } from "../src/widget/update.ts";
import type { WidgetFile } from "../src/widget/widgets.ts";
import type { TaskSetting } from "../src/widget/settings.ts";

const file = (change: (f: any) => void = () => {}): WidgetFile => {
  const f: any = {
    format: 14, id: "chats", version: 3, group: "day", wall: "valley-cloud", name: "Chats", line: "Chats.", taskName: "Chats",
    when: { rrule: "FREQ=MINUTELY;INTERVAL=30" },
    settings: { chats: { kind: "list", label: "Chats", max: 10, sample: ["Priya"] } },
    steps: [{ id: "chats", source: "whatsapp", operation: "chats.list", input: { limit: 60 } }],
    tile: { view: { type: "text", value: "x" }, detail: { open: { read: { source: "whatsapp", operation: "chat.messages" }, view: { type: "text", value: "x" } } } },
    sample: {},
  };
  change(f);
  return f;
};
const DERIVED = { sources: [{ id: "whatsapp", added: true, signIn: true, checked: "in full" as const }] };
const LISTED = [{ id: "acc-wa", source: "whatsapp", settings: {} }, { id: "acc-tg", source: "telegram", settings: {} }];
const chats: TaskSetting = { kind: "list", label: "Chat names", max: 10, value: ["Priya", "Climbing crew"] } as TaskSetting;
const was = (more: { settings?: Record<string, TaskSetting>; aside?: unknown } = {}) =>
  ({ task: { accounts: ["acc-wa"], settings: more.settings ?? { chats } }, tile: more.aside ? { aside: more.aside as any } : {} });

test("a newer version that reads the same source on the same account and keeps every setting is taken by itself, with the tile's values", () => {
  assert.deepEqual(carriedOver(file(), DERIVED, was(), LISTED), { settings: { chats: ["Priya", "Climbing crew"] }, accounts: { whatsapp: "acc-wa" }, answers: {} });
});

test("a new setting with a default is safe; one without, or a setting of the tile whose value no longer fits, waits for the person", () => {
  const withDefault = file((f) => (f.settings.unread = { kind: "toggle", label: "Unread only", default: false }));
  assert.equal(carriedOver(withDefault, DERIVED, was(), LISTED).byHand, undefined);
  const noDefault = file((f) => (f.settings.word = { kind: "text", label: "Word", sample: "hi" }));
  assert.equal(carriedOver(noDefault, DERIVED, was(), LISTED).byHand, "setting");
  const narrower = file((f) => (f.settings.chats.max = 1));
  assert.equal(carriedOver(narrower, DERIVED, was(), LISTED).byHand, "setting", "two chats do not fit a list of one");
  const gone = file((f) => delete f.settings.chats);
  assert.equal(carriedOver(gone, DERIVED, was(), LISTED).byHand, "setting", "a setting the newer version no longer has would lose the person's value");
  const kind = file((f) => (f.settings.chats = { kind: "text", label: "Chat", default: "Priya" }));
  assert.equal(carriedOver(kind, DERIVED, was(), LISTED).byHand, "setting", "a default does not stand in for the person's own value");
});

test("a newer version that reads another source, asks a new answer or sets items aside where the tile did not waits for the person", () => {
  const other = file((f) => f.steps.push({ id: "tg", source: "telegram", operation: "chats.list" }));
  assert.equal(carriedOver(other, { sources: [...DERIVED.sources, { id: "telegram", added: true, signIn: true, checked: "in full" }] }, was(), LISTED).byHand, "source");
  const asks = file((f) => (f.asks = { feed: { kind: "address", label: "Feed", sample: { en: "https://example.com" } } }));
  assert.equal(carriedOver(asks, DERIVED, was(), LISTED).byHand, "answer");
  const aside = file((f) => (f.tile.aside = { verb: "Mark read", act: { source: "whatsapp", operation: "chat.read" }, back: ["at"] }));
  assert.equal(carriedOver(aside, DERIVED, was(), LISTED).byHand, "action");
  assert.equal(carriedOver(aside, DERIVED, was({ aside: { verb: "Mark read", act: { account: "acc-wa", operation: "chat.read" }, back: ["at"] } }), LISTED).byHand, undefined, "the same action on the same account");
  assert.equal(carriedOver(file(), DERIVED, { task: { accounts: [], settings: { chats } }, tile: {} }, LISTED).byHand, "source", "an account the connection engine no longer lists");
});
