import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { OPTION_EXAMPLE, RECIPE_EXAMPLES, STEP_EXAMPLES, TILE_EXAMPLES, TILE_GUIDE } from "../src/widget/guide.ts";
import { loadPackage } from "../src/format/load.ts";
import { catalogFrom, stepsAgainst, unfitInput } from "../src/widget/steps.ts";
import { parseTask } from "../src/widget/tasks.ts";
import { HEADER, parseTile, tileAgainst } from "../src/widget/tiles.ts";
import { KINDS, LOCALS, MAX_PARTS } from "../src/widget/blocks.ts";
import { FORMAT } from "../src/widget/format.ts";
import { PLACE_WORDS, SETTING_KINDS } from "../src/widget/settings.ts";
import { TASK_SCHEMA } from "../src/widget/tasks.ts";
import { RECIPES } from "../src/widget/recipes.ts";
import { TESTS, COMBINATORS } from "../src/widget/values.ts";
import { SIZES, sizeWrong } from "../src/widget/grid.ts";

const folder = path.resolve(import.meta.dirname, "..", "examples", "tiles");

const read = (file: string) => {
  const { size, ...tile } = JSON.parse(readFileSync(path.join(folder, file), "utf8"));
  return { size, tile: parseTile(tile) };
};

test("each tile example is a tile that parseTile takes with a named size, as its file has it, and the guide holds it", () => {
  assert.deepEqual(TILE_EXAMPLES.map((e) => e.file), ["on-this-day.json", "incidents.json", "umbrella.json", "reply.json"]);
  for (const { file, text } of TILE_EXAMPLES) {
    assert.equal(readFileSync(path.join(folder, file), "utf8").trim(), text);
    const { size, tile } = read(file);
    assert.equal(tile.task, null, file);
    assert.equal(sizeWrong(size), undefined, file);
    assert.ok(TILE_GUIDE.includes(text), `the guide holds ${file} as it is`);
  }
  assert.equal(read("umbrella.json").tile.kind, "text");
});

test("the recipes are in the guide, each with its line, its smallest size and its tree as its file has it, without its sample", () => {
  assert.deepEqual(RECIPE_EXAMPLES.map((e) => e.name), Object.keys(RECIPES));
  for (const { name, line, smallest, text } of RECIPE_EXAMPLES) {
    assert.ok(TILE_GUIDE.includes(`${name} (smallest ${smallest}): ${line}\n\n${text}`), name);
    assert.ok(!text.includes('"sample"'), name);
    const { size: _s, ...tile } = JSON.parse(text);
    parseTile({ task: "t", ...tile });
  }
});

test("the guide teaches taste and leaves the lists to the schema: it names the sizes, the header's lengths, the local values and a part's most, and no block's props", () => {
  for (const size of SIZES) assert.match(TILE_GUIDE, new RegExp(`\\n- ${size}: `), size);
  for (const [part, most] of Object.entries(HEADER)) assert.ok(new RegExp(`${part}\`[^]*?at\\s+most ${most}`).test(TILE_GUIDE), part);
  assert.ok(TILE_GUIDE.includes(LOCALS.join(", ")));
  assert.ok(TILE_GUIDE.includes(`at most ${MAX_PARTS}`));
  assert.doesNotMatch(TILE_GUIDE, /Props: /);
  const table = TILE_GUIDE.slice(TILE_GUIDE.indexOf("## The main block"), TILE_GUIDE.indexOf("## Taste"));
  for (const name of Object.keys(RECIPES)) assert.match(table, new RegExp(`\\| [a-z, ]*\\b${name}\\b[a-z, ]* \\|$`, "m"), name);
  assert.ok(TILE_GUIDE.length < 37_000, `the guide is short: ${TILE_GUIDE.length} characters`);
});

test("the guide starts with its title and keeps its sections in order", () => {
  assert.ok(TILE_GUIDE.startsWith("# Making a tile (the person calls it a widget)\n"));
  const sections = ["Three options that really differ", "The main block", "Taste", "Sizes", "Empty, and opening", "Look before you propose", "Values", "Conditions", "Words by condition: cases", "A list step", "With or without AI", "A text widget", "Acting: a button or an approval strip", "Examples"];
  const at = sections.map((s) => TILE_GUIDE.indexOf(`\n## ${s}`));
  assert.ok(at.every((i) => i > 0), JSON.stringify(at));
  assert.deepEqual([...at].sort((a, b) => a - b), at);
});

test("three options on one read: a fixed run the guide holds as its file has it, each option a tile of its task, each another job with another main block", () => {
  assert.ok(TILE_GUIDE.includes(OPTION_EXAMPLE));
  const example = JSON.parse(OPTION_EXAMPLE);
  const task = parseTask({ name: "waiting", kind: "fixed run", accounts: ["<your Gmail account>"], when: { rrule: "FREQ=HOURLY", timeZone: "Europe/Amsterdam" }, what: { steps: example.steps } }, Date.now());
  const mail = { type: "object", properties: { id: { type: "string" }, from: { type: "string" }, fromAddress: { type: "string" }, subject: { type: "string" }, snippet: { type: "string" },
    receivedAt: { type: "string", format: "date-time" }, unread: { type: "boolean" }, messages: { type: "integer" }, lastFromMe: { type: "boolean" }, picture: { type: ["string", "null"] } },
    required: ["id", "from", "fromAddress", "subject", "snippet", "receivedAt", "unread", "messages", "lastFromMe", "picture"], additionalProperties: false };
  const catalog = catalogFrom([{ id: "<your Gmail account>", source: "gmail", name: "Gmail" }], [
    { source: "gmail", id: "inbox.list", effect: "read", input: { type: "object", properties: {}, additionalProperties: false },
      output: { type: "object", properties: { items: { type: "array", items: mail } }, required: ["items"], additionalProperties: false } },
    { source: "gmail", id: "mail.open", effect: "read", input: { type: "object", properties: { id: { type: "string" } }, required: ["id"], additionalProperties: false },
      output: { type: "object", properties: { id: { type: "string" }, from: { type: "string" }, fromAddress: { type: "string" }, subject: { type: "string" }, sentAt: { type: "string", format: "date-time" }, text: { type: "string" } },
        required: ["id", "from", "fromAddress", "subject", "sentAt", "text"], additionalProperties: false } },
  ]);
  assert.equal(stepsAgainst(task, catalog), undefined);
  assert.equal(example.options.length, 3);
  const main = (view: any): string | undefined => {
    if (["repeat", "timeline", "table", "bars", "spark"].includes(view.type)) return view.type;
    if (view.type === "text" && ["figure", "display"].includes(view.role)) return `text ${view.role}`;
    for (const child of view.children ?? []) {
      const found = main(child);
      if (found) return found;
    }
    return undefined;
  };
  for (const { tile, why } of example.options) {
    const { size, ...rest } = tile;
    assert.equal(sizeWrong(size), undefined);
    assert.equal(tileAgainst(parseTile({ task: "waiting", ...rest }), task, catalog), undefined, why);
    assert.ok(why.length <= 120, why);
  }
  assert.deepEqual(example.options.map((o: any) => main(o.tile.view)), ["repeat", "text figure", "timeline"]);
  assert.equal(example.options[0].tile.detail.open.read.operation, "mail.open");
});

test("each fixed run with a list step in the guide is saved as a task, its tile fits its steps, and the guide holds it as its file has it", () => {
  const steps = path.resolve(import.meta.dirname, "..", "examples", "steps");
  assert.deepEqual(STEP_EXAMPLES.map((e) => e.file).sort(), readdirSync(steps).filter((f) => f.endsWith(".json")).sort());
  for (const { file, text } of STEP_EXAMPLES) {
    assert.ok(TILE_GUIDE.includes(text), file);
    const example = JSON.parse(text);
    const accounts = [...new Set(example.steps.flatMap((s: { account?: string }) => (s.account ? [s.account] : [])))] as string[];
    const task = parseTask({ name: "example", kind: "fixed run", accounts, when: { rrule: "FREQ=HOURLY", timeZone: "Europe/Amsterdam" }, what: { steps: example.steps } }, Date.now());
    const catalog = catalogFrom([], []);
    assert.equal(stepsAgainst(task, catalog), undefined, file);
    assert.equal(tileAgainst(parseTile({ task: "example", ...example.tile }), task, catalog), undefined, file);
  }
});

test("each fixed run in the guide reads what a source has, with an input that read takes: the fuel price by its fuel", () => {
  const sources = path.resolve(import.meta.dirname, "fixtures", "sources");
  const operations = readdirSync(sources).flatMap((id) => {
    const pkg = loadPackage(path.join(sources, id));
    return pkg.operations.map((o) => ({ source: pkg.source.id, id: o.id, title: o.manifest.title, effect: "read" as const, input: o.manifest.input, output: o.manifest.output }));
  });
  for (const { file, text } of STEP_EXAMPLES) {
    const example = JSON.parse(text);
    const accounts: Array<{ id: string; source: string; name: string }> = [];
    for (const step of example.steps.filter((s: { account?: string }) => s.account)) {
      const fits = operations.filter((o) => o.id === step.operation && unfitInput(o, step.input) === undefined);
      assert.ok(fits.length > 0, `${file}: no source has ${step.operation} that takes ${JSON.stringify(step.input)}`);
      if (!accounts.some((a) => a.id === step.account)) accounts.push({ id: step.account, source: fits[0]!.source, name: step.account });
    }
    const task = parseTask({ name: "example", kind: "fixed run", accounts: accounts.map((a) => a.id), when: { rrule: "FREQ=HOURLY", timeZone: "Europe/Amsterdam" }, what: { steps: example.steps } }, Date.now());
    const catalog = catalogFrom(accounts, operations);
    assert.equal(stepsAgainst(task, catalog), undefined, file);
    assert.equal(tileAgainst(parseTile({ task: "example", ...example.tile }), task, catalog), undefined, file);
  }
});

test("the guide's table of conditions has a row with an example for every test and combinator", () => {
  for (const name of [...TESTS, ...COMBINATORS]) assert.match(TILE_GUIDE, new RegExp(`\\| [a-z, ]*\\b${name}\\b[a-z, ]* \\| [^|]+ \\| .*"${name}"`), name);
});

test("the Reply example stands on an agent run that asks for the mail's reply, and the rule says the person approves every time", () => {
  const { tile } = read("reply.json");
  const agent = parseTask({ name: "Reply", kind: "agent run", accounts: ["acc-mail"], when: "by hand", what: { prompt: "Read the newest mail from a client, write a short reply and ask to send it." } }, Date.parse("2026-12-01T08:00:00Z"));
  assert.equal(tileAgainst({ ...tile, task: "Reply" }, agent, undefined), undefined);
  assert.match(JSON.stringify(tile.view), /"type":"button","text":"Reply"/);
  const part = TILE_GUIDE.slice(TILE_GUIDE.indexOf("## Acting"), TILE_GUIDE.indexOf("## Examples"));
  assert.match(part, /approves every time[^]*unless they put that action on Without asking/);
  assert.match(part, /gallery only reads/);
});

test("a text widget on the canvas is changed, never made again: its tools by name, words at once, a value with its task for the person's yes, another widget's value never the assistant's", () => {
  const part = TILE_GUIDE.slice(TILE_GUIDE.indexOf("## A text widget"), TILE_GUIDE.indexOf("## Acting"));
  assert.match(part, /`change_text_widget`/);
  assert.match(part, /`list_text_widgets`/);
  assert.match(part, /Words and local values change it at once; a value, a count or cases come with the\s+task that reads them, for the\s+person's yes\./);
  assert.match(part, /the person's to put in, with Edit text, never yours/);
});

test("the guide's \"Hidden (n)\" for a filtered list fits as it says: the opposite where with a count total, a quiet line that opens, shown only when something is hidden", () => {
  const where = { field: "fromAddress", matches: "^(no-?reply|news)@" };
  const steps = [
    { id: "inbox", account: "mail", operation: "inbox.list", input: {} },
    { id: "people", list: { from: [{ $from: "inbox", items: "items" }], where: [{ not: where }], limit: 20 } },
    { id: "hidden", list: { from: [{ $from: "inbox", items: "items" }], where: [where], totals: { count: { count: true } }, limit: 50 } },
  ];
  const row = { type: "row", gap: "sm", children: [{ type: "text", role: "title", lines: 1, value: { $item: "from" } }, { type: "text", role: "meta", value: { $item: "subject" } }] };
  const count = { $from: "hidden", path: "totals.count", as: "number" };
  const hiddenLine = { type: "text", role: "meta", tap: "open", slot: "Hidden", parts: ["Hidden (", count, ")"], when: { on: { $from: "hidden", path: "totals.count" }, is: { above: 0 } } };
  const tile = {
    label: "From people",
    view: { type: "col", gap: "sm", children: [{ type: "repeat", items: { $from: "people", path: "items" }, fill: true, item: row }, hiddenLine] },
    detail: { view: { type: "col", gap: "md", children: [{ type: "repeat", items: { $from: "people", path: "items" }, item: row },
      { type: "text", role: "kicker", parts: ["Hidden (", count, ")"] }, { type: "repeat", items: { $from: "hidden", path: "items" }, item: row }] } },
  };
  const task = parseTask({ name: "people", kind: "fixed run", accounts: ["mail"], when: { rrule: "FREQ=HOURLY", timeZone: "Europe/Amsterdam" }, what: { steps } }, Date.now());
  const catalog = catalogFrom([], []);
  assert.equal(stepsAgainst(task, catalog), undefined);
  assert.equal(tileAgainst(parseTile({ task: "people", ...tile }), task, catalog), undefined);
  assert.match(TILE_GUIDE, /"Hidden \(<total>\)"/);
});

const section = (title: string) => {
  const from = TILE_GUIDE.indexOf(`\n## ${title}\n`);
  assert.ok(from > 0, title);
  return TILE_GUIDE.slice(from, TILE_GUIDE.indexOf("\n## ", from + 1));
};

test("the guide names what the protocol has, from its own lists: a new value kind, setting kind, task kind, total or each needs its words there", () => {
  const values = section("Values");
  for (const kind of KINDS) assert.match(values, new RegExp(`\\b${kind} \\(`), `value kind ${kind}`);
  const settings = section("Settings the person changes");
  for (const kind of SETTING_KINDS) assert.match(settings, new RegExp(`\\b${kind} \\(`), `setting kind ${kind}`);
  for (const word of PLACE_WORDS) assert.ok(settings.includes(`{<name>.${word}}`), `a place's ${word} in a tile's words`);
  const ai = section("With or without AI").toLowerCase();
  for (const kind of TASK_SCHEMA.properties.kind.enum) assert.ok(ai.includes(kind), `task kind ${kind}`);
  const list = section("A list step: combine, filter, group, sort, keep the first few");
  for (const total of Object.keys(TASK_SCHEMA.definitions.total.properties)) assert.ok(list.includes(`"${total}"`), `total ${total}`);
  assert.ok(list.includes(TASK_SCHEMA.definitions.each.description), "each");
  assert.ok(section("With or without AI").includes(TASK_SCHEMA.definitions.ai.properties.gives.description), "ai gives");
});

test("the guide was last checked against widget format 14: a newer format puts in the guide what it adds, then raises this number", () => {
  assert.equal(FORMAT, 16, "the widget format changed: say in the guide (src/widget/guide.ts) what the new format lets a task or a tile do, then raise the number in this test");
});
