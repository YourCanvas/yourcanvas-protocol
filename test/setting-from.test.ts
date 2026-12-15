import assert from "node:assert/strict";
import { test } from "node:test";
import { Plain } from "../src/widget/errors.ts";
import { fourteenth, laterThan } from "../src/widget/format.ts";
import { settingFromWrong, settingValueWrong, settingWords, settingsWrong, type SettingDefinition } from "../src/widget/settings.ts";
import { catalogFrom, stepsAgainst } from "../src/widget/steps.ts";
import { parseTask } from "../src/widget/tasks.ts";
import { FORMAT, parseWidget, widgetAgainst, widgetFormatOf, widgetTask } from "../src/widget/widgets.ts";

const NOW = Date.parse("2026-12-11T09:00:00Z");
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const LIST = object({ id: { type: "string" }, title: { type: "string" }, updated: { type: "string" } });
const TASK = object({ id: { type: "string" }, title: { type: "string" } });
const OPERATIONS = [
  { source: "tasks", id: "lists.list", title: "Your task lists", effect: "read", input: object({ max: { type: "integer", minimum: 1, maximum: 100 } }, []), output: object({ items: { type: "array", items: LIST } }) },
  { source: "tasks", id: "tasks.list", title: "Tasks on a list", effect: "read", input: object({ list: { type: "string", minLength: 1 } }), output: object({ items: { type: "array", items: TASK } }) },
  { source: "tasks", id: "task.add", title: "Add a task", effect: "action", input: object({ list: { type: "string" } }), output: object({ id: { type: "string" } }) },
  { source: "other", id: "things.list", title: "Things", effect: "read", input: object({}, []), output: object({ items: { type: "array", items: LIST } }) },
];
const CATALOGUE = [
  { id: "tasks", name: "Tasks", kind: "signed-in" as const, operations: OPERATIONS.filter((o) => o.source === "tasks").map((o) => ({ id: o.id, title: o.title, effect: o.effect as "read" | "action" })), added: true },
  { id: "other", name: "Other", kind: "signed-in" as const, operations: [{ id: "things.list", title: "Things", effect: "read" as const }], added: true },
];
const ACCOUNTS = [{ id: "acc-tasks", source: "tasks", name: "anna@example.com", settings: {} }];
const FROM = { source: "tasks", operation: "lists.list", items: "items", value: "id", label: "title" };

function refusal(work: () => unknown): string {
  try {
    work();
  } catch (error) {
    if (!(error instanceof Plain)) throw error;
    return error.message.replace(/^This (widget file|task|widget) cannot be (used|saved|made)\. /, "");
  }
  assert.fail("it was accepted");
}

const widget = (change: (w: any) => void = () => {}) => {
  const w: any = {
    format: 14, id: "a-list", version: 1, group: "work", wall: "misty-forest", name: "A task list", line: "The open tasks on one of your lists.", taskName: "Task list",
    when: { rrule: "FREQ=MINUTELY;INTERVAL=15" },
    settings: { list: { kind: "choice", label: "List", from: structuredClone(FROM), sample: "list-1" } },
    steps: [{ id: "tasks", source: "tasks", operation: "tasks.list", input: { list: { $setting: "list" } } }],
    tile: { label: "Tasks", view: { type: "repeat", items: { $from: "tasks", path: "items" }, item: { type: "text", role: "title", value: { $item: "title" } } } },
    sample: { tasks: { items: [{ id: "t1", title: "Buy oat milk" }] } },
  };
  change(w);
  return w;
};
const check = (w: unknown) => widgetAgainst(parseWidget(w, NOW), OPERATIONS, NOW, CATALOGUE);
const no = (w: unknown) => refusal(() => check(w));

test("a setting whose options a read lists is of widget format 14; a file of format 13 with one is refused", () => {
  assert.equal(FORMAT, 16);
  assert.equal(fourteenth(widget()), "settings.list.from");
  assert.equal(widgetFormatOf(widget()), 14);
  assert.equal(laterThan(widget(), 13), "settings.list.from");
  assert.equal(widgetFormatOf(widget((w) => (w.settings.list = { kind: "choice", label: "List", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }], default: "a" }))), 6);
  assert.equal(no(widget((w) => (w.format = 13))), "It is of format 13, which has no settings.list.from.");
});

test("a choice that reads its options takes the value of any item: a text on one line; a list of them takes such texts", () => {
  const choice: SettingDefinition = { kind: "choice", label: "List", from: { account: "acc", ...FROM, source: undefined } as any };
  assert.equal(settingValueWrong(choice, "MDAxNjQ5"), undefined);
  assert.equal(settingValueWrong(choice, ""), "is the value of one of the items its read lists: a text on one line of 1 to 100 characters");
  assert.equal(settingValueWrong(choice, 3), "is the value of one of the items its read lists: a text on one line of 1 to 100 characters");
  const list: SettingDefinition = { kind: "list", label: "Chats", max: 5, from: { account: "acc", operation: "chats.list", items: "items", value: "name", label: "name" } };
  assert.equal(settingValueWrong(list, ["Mum", "Book club"]), undefined);
  assert.equal(settingValueWrong(list, ["Mum", "Mum"]), "has the same item twice");
});

test("what a setting's read is, is checked by itself: only on a choice or a list, never beside options, paths and fixed input only", () => {
  const at = "settings.list";
  const good = { account: "acc", operation: "lists.list", items: "items", value: "id", label: "title" };
  assert.equal(settingFromWrong(good, at, "account"), undefined);
  assert.equal(settingFromWrong({ ...good, hint: "updated", input: { max: 50 } }, at, "account"), undefined);
  assert.equal(settingFromWrong({ ...good, account: undefined }, at, "account"), `${at}.from is { "account", "operation", "input"?, "items", "value", "label", "hint"? }: where the options come from, read on the person's own account.`);
  assert.equal(settingFromWrong({ ...good, source: "tasks" }, at, "account"), `${at}.from has "source", which it does not have: { "account", "operation", "input"?, "items", "value", "label", "hint"? }.`);
  assert.equal(settingFromWrong({ ...good, items: "items[0]" }, at, "account"), `${at}.from.items is a dotted path to a field (items, data.lists): no brackets or spaces.`);
  assert.equal(settingFromWrong({ ...good, label: "" }, at, "account"), `${at}.from.label is a dotted path to a field (items, data.lists): no brackets or spaces.`);
  assert.equal(settingFromWrong({ ...good, input: { max: { $setting: "n" } } }, at, "account"), `${at}.from.input takes only values as they are: no setting, no earlier step's output.`);
  const shape = (s: object) => settingsWrong({ list: { kind: "choice", label: "List", value: "x", ...s } }, "settings");
  assert.equal(shape({ from: good }), undefined);
  assert.equal(shape({ kind: "text", from: good }), 'settings.list has "from", which only a choice or a list has.');
  assert.equal(shape({ from: good, options: [{ value: "~default", label: "My Tasks" }] }), undefined, "its own options come before those its read lists");
  assert.equal(shape({ options: [{ value: "a", label: "A" }] }), 'settings.list is a choice: "options" holds 2 to 30 of them.');
  assert.equal(settingValueWrong({ kind: "list", label: "Lists", options: [{ value: "~default", label: "My Tasks" }], from: good }, ["~default", "MDAx"]), undefined, "a list with a read takes items beyond its own options");
  assert.equal(shape({ from: { ...good, items: "a..b" } }), "settings.list.from.items is a dotted path to a field (items, data.lists): no brackets or spaces.");
});

test("a task's setting reads its options on one of the task's accounts, a read whose list and fields its output gives", () => {
  const accounts = [{ id: "acc", source: "tasks", name: "anna@example.com" }];
  const catalog = catalogFrom(accounts, OPERATIONS);
  const task = (from: object, more: object = {}) => ({
    name: "A list", kind: "fixed run", accounts: ["acc"], when: { rrule: "FREQ=HOURLY", timeZone: "UTC" },
    settings: { list: { kind: "choice", label: "List", from: { account: "acc", operation: "lists.list", items: "items", value: "id", label: "title", ...from }, value: "list-1" } },
    what: { steps: [{ id: "tasks", account: "acc", operation: "tasks.list", input: { list: { $setting: "list" } } }] }, ...more,
  });
  const save = (t: unknown) => refusal(() => {
    const wrong = stepsAgainst(parseTask(t, NOW), catalog);
    if (wrong) throw new Plain(wrong);
  });
  assert.equal(stepsAgainst(parseTask(task({}), NOW), catalog), undefined);
  assert.equal(stepsAgainst(parseTask(task({ hint: "updated", input: { max: 100 } }), NOW), catalog), undefined);
  assert.equal(save(task({ account: "acc-2" })), 'settings.list.from uses the account "acc-2", which is not among the task\'s accounts.');
  assert.equal(save(task({ operation: "task.add" })), "settings.list.from reads Add a task on anna@example.com, an action: a setting's options come from a read.");
  assert.equal(save(task({ input: { max: 500 } })), "settings.list.from: its input does not fit Your task lists: max must be <= 100.");
  assert.equal(save(task({ items: "lists" })), 'settings.list.from.items is "lists", which Your task lists on anna@example.com does not give.');
  assert.equal(save(task({ items: "items.0" })), 'settings.list.from.items is "items.0", which Your task lists on anna@example.com does not give.');
  assert.equal(save(task({ items: "items.title" })), 'settings.list.from.items is "items.title", which Your task lists on anna@example.com does not give.', "never through a list on the way");
  assert.equal(save(task({ value: "key" })), 'settings.list.from.value takes "key" of each item, which the list does not give.');
  assert.equal(save(task({ hint: "due" })), 'settings.list.from.hint takes "due" of each item, which the list does not give.');
});

test("a widget's setting reads its options on a source its steps read, with a read the engine has", () => {
  check(widget());
  check(widget((w) => (w.settings.list.from.hint = "updated")));
  assert.equal(no(widget((w) => (w.settings.list.from.source = "other"))), "settings.list.from reads other, a source the steps do not read: a setting's options come from the widget's own account.");
  assert.equal(no(widget((w) => (w.settings.list.from.operation = "lists.missing"))), 'settings.list.from reads lists.missing of tasks, which the connection engine does not have.');
  assert.equal(no(widget((w) => (w.settings.list.from.operation = "task.add"))), "settings.list.from reads Add a task of tasks, an action: a setting's options come from a read.");
  assert.equal(no(widget((w) => (w.settings.list.from.value = "key"))), 'settings.list.from.value takes "key" of each item, which the list does not give.');
  assert.match(no(widget((w) => (w.settings.list.from.extra = 1))), /settings\.list\.from has "extra"/);
  assert.equal(no(widget((w) => delete w.settings.list.sample)), 'settings.list needs "default" or "sample": the value its example is drawn with (one without a default is asked when the widget is added).');
  assert.equal(no(widget((w) => (w.tile.label = "Tasks on {list.label}"))), "tile.label has {list.label}: a choice whose options are read gives {list} in words, the value it keeps, as its label is known only once read.");
  check(widget((w) => (w.tile.sub = "{list}")));
  assert.equal(settingWords("On {list}", { list: { kind: "choice", label: "List", from: { account: "acc", ...FROM }, value: "harbor.example" } as any }), "On harbor.example");
  const derived = check(widget());
  assert.deepEqual(derived.reads, [{ source: "tasks", operation: "tasks.list", title: "Tasks on a list" }, { source: "tasks", operation: "lists.list", title: "Your task lists" }], "the read of its options is one of its reads");
});

test("a list setting may read its options too; a read with each runs once per item picked", () => {
  check(widget((w) => {
    w.settings = { lists: { kind: "list", label: "Lists", max: 3, from: structuredClone(FROM), default: [] , sample: ["list-1"] } };
    w.steps[0] = { id: "tasks", source: "tasks", operation: "tasks.list", input: { list: { $item: "value" } }, each: { $setting: "lists", limit: 3 } };
    w.steps.push({ id: "all", list: { from: [{ $from: "tasks", items: "output.items" }], limit: 20 } });
    w.tile.view.items = { $from: "all", path: "items" };
    w.sample = { tasks: [{ item: "list-1", output: { items: [{ id: "t1", title: "Buy oat milk" }] } }] };
  }));
});

test("widget.make reads a setting's options on the account it reads the source with", () => {
  const file = parseWidget(widget((w) => (w.settings.list.default = "@default")), NOW);
  const made = widgetTask(file, { answers: {}, accounts: { tasks: "acc-tasks" }, settings: { list: "MDAxNjQ5" }, timeZone: "Europe/Amsterdam" }, ACCOUNTS, OPERATIONS, []);
  assert.deepEqual(made.task.settings, { list: { kind: "choice", label: "List", from: { account: "acc-tasks", operation: "lists.list", items: "items", value: "id", label: "title" }, value: "MDAxNjQ5" } });
  const task = parseTask(made.task, NOW);
  assert.equal(stepsAgainst(task, catalogFrom(ACCOUNTS, OPERATIONS)), undefined);
  assert.equal(refusal(() => widgetTask(file, { answers: {}, accounts: { tasks: "acc-tasks" }, settings: { list: "two\nlines" }, timeZone: "UTC" }, ACCOUNTS, OPERATIONS, [])),
    "settings.list is the value of one of the items its read lists: a text on one line of 1 to 100 characters.");
});
