import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { barScale, formatValue, partsText, renderView } from "../src/view/render.ts";
import type { Resolved } from "../src/widget/resolve.ts";

const root = path.resolve(import.meta.dirname, "..");
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const NOW = Date.parse("2026-12-05T07:40:00Z");
const nl = { lang: "nl-NL", timeZone: "Europe/Amsterdam", now: NOW };

test("a value is written in the device's language: a number with its unit, an amount, a time by how near it is, relative", () => {
  assert.equal(formatValue({ as: "number", value: 7, unit: "celsius" }, nl), "7°C");
  assert.equal(formatValue({ as: "amount", value: 1.94, currency: "EUR" }, nl), "€\u00a01,94");
  assert.equal(formatValue({ as: "number", value: 19870 }, nl), "19.870");
  assert.equal(formatValue({ as: "time", value: "2026-12-05T08:30:00Z" }, nl), "09:30", "today: its time");
  assert.equal(formatValue({ as: "time", value: "2026-12-03T10:00:00Z" }, nl), "do 11:00", "a time this week: its weekday and its clock");
  assert.equal(formatValue({ as: "time", value: "2026-12-06T02:00:00Z" }, { ...nl, lang: "en-GB" }), "Sun 03:00", "tomorrow's cheapest hour: its clock, not its date, as the language writes a time today");
  assert.match(formatValue({ as: "time", value: "2026-12-03" }, nl), /^do 3$/, "a day this week: its weekday and its date");
  assert.match(formatValue({ as: "time", value: "2026-12-14" }, nl), /^14 dec\.?$/, "a day further off");
  assert.equal(formatValue({ as: "relative", value: "2026-12-05T05:40:00Z" }, { ...nl, lang: "en" }), "2h ago");
  assert.equal(formatValue({ as: "text", value: "<b>as it is</b>" }, nl), "<b>as it is</b>");
  assert.equal(formatValue(null, nl), "");
});

test("words of parts: an empty value takes the separator before it along; local values from the device", () => {
  const parts = [{ value: { as: "text" as const, value: "Nordhaven" } }, { text: " · " }, { value: null }];
  assert.equal(partsText(parts), "Nordhaven");
  assert.equal(partsText([{ local: "greeting" }, { text: ", " }, { local: "name" }, { text: "." }], { locals: { greeting: "Hi", name: "Anna" } }), "Hi, Anna.");
  assert.equal(partsText([{ text: "Bring an umbrella." }, { text: "" }]), "Bring an umbrella.");
  assert.equal(partsText([{ text: "−" }, { value: { as: "number", value: 42 } }]), "−42");
  assert.equal(partsText([{ text: "-" }]), "-");
  assert.equal(partsText([{ text: "" }, { text: " · " }, { value: { as: "text", value: "up" } }]), "up");
  assert.equal(partsText([{ value: { as: "text", value: "a" } }, { text: " · " }, { text: "" }]), "a");
});

test("a day without a time is relative by calendar days, and a time no Date holds is written as it came", () => {
  assert.equal(formatValue({ as: "relative", value: "2026-12-05" }, { ...nl, lang: "en" }), "today");
  assert.equal(formatValue({ as: "relative", value: "2026-12-04" }, { ...nl, lang: "en" }), "yesterday");
  assert.equal(formatValue({ as: "time", value: 9e18 }, nl), "9000000000000000000");
});

type Node = { dataset: Record<string, string>; classes: Set<string>; kids: Node[]; hidden?: boolean; textContent: string; style: { setProperty(): void; height?: string; bottom?: string } };
const node = (): Node => {
  const n: Node = {
    dataset: {} as Record<string, string>, classes: new Set<string>(), kids: [] as Node[], textContent: "",
    set className(c: string) { for (const x of c.split(" ").filter(Boolean)) n.classes.add(x); },
    classList: { add: (...c: string[]) => c.forEach((x) => n.classes.add(x)), remove: (...c: string[]) => c.forEach((x) => n.classes.delete(x)) },
    style: { setProperty() {} },
    append: (...k: Node[]) => void n.kids.push(...k),
    replaceChildren: (...k: Node[]) => void (n.kids = k),
    querySelectorAll: () => [],
  } as unknown as Node;
  return n;
};
const drawOutside = (view: Resolved, options?: Parameters<typeof renderView>[2]): Node => {
  const was = Object.getOwnPropertyDescriptor(globalThis, "document");
  Object.defineProperty(globalThis, "document", { value: { createElement: node }, configurable: true });
  try {
    return renderView(view, node() as unknown as HTMLElement, options) as unknown as Node;
  } finally {
    if (was) Object.defineProperty(globalThis, "document", was);
    else delete (globalThis as { document?: unknown }).document;
  }
};

test("a keyed item opens unless it says it does not: one from a home before 0.0.38 has no `opens`", () => {
  const items = (root: Node): Node[] => (root.classes.has("yc-it") ? [root] : root.kids.flatMap(items));
  const text: Resolved = { type: "text", role: "body", parts: [{ text: "Invoice March" }] };
  const drawn = drawOutside({ type: "repeat", total: 4, items: [{ key: "old", block: text }, { key: "open", opens: true, block: text }, { key: "aside", opens: false, block: text }, { block: text }] });
  assert.deepEqual(items(drawn).map((i) => [i.dataset.key, i.dataset.tap]), [["old", "open"], ["open", "open"], ["aside", undefined], [undefined, undefined]]);
});

test("a block this renderer does not know, from a newer home, is left out quietly and the rest is drawn", () => {
  const text: Resolved = { type: "text", role: "body", parts: [{ text: "Invoice March" }] };
  const newer = { type: "poll", question: "Lunch?" } as unknown as Resolved;
  const drawn = drawOutside({ type: "col", children: [text, newer, text] });
  assert.deepEqual(drawn.kids.map((k) => [k.dataset.b, k.hidden === true]), [["text", false], ["poll", true], ["text", false]]);
});

test("bars grow from a zero line: a value above zero up from it, one below zero down from it, in proportion", () => {
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  const mixed = barScale([0.15, 0.05, -0.05, -0.02]);
  near(mixed.zero, 25);
  assert.deepEqual(mixed.bars.map((b) => b.neg), [false, false, true, true]);
  near(mixed.bars[0]!.from, 25); near(mixed.bars[0]!.size, 75);
  near(mixed.bars[1]!.from, 25); near(mixed.bars[1]!.size, 25);
  near(mixed.bars[2]!.from, 0); near(mixed.bars[2]!.size, 25);
  near(mixed.bars[3]!.from, 15); near(mixed.bars[3]!.size, 10);
  for (const b of mixed.bars.filter((b) => b.neg)) near(b.from + b.size, mixed.zero);
  const plus = barScale([4, 2, 0, 1]);
  assert.equal(plus.zero, 0);
  assert.deepEqual(plus.bars, [{ from: 0, size: 100, neg: false }, { from: 0, size: 50, neg: false }, { from: 0, size: 3, neg: false }, { from: 0, size: 25, neg: false }]);
  assert.deepEqual(barScale([0, 0]).bars, [{ from: 0, size: 3, neg: false }, { from: 0, size: 3, neg: false }]);
  const minus = barScale([-2, -4, 0]);
  assert.equal(minus.zero, 100);
  assert.deepEqual(minus.bars, [{ from: 50, size: 50, neg: true }, { from: 0, size: 100, neg: true }, { from: 100, size: 0, neg: false }]);
  const high = barScale([100, -1]);
  near(high.zero, 100 / 101); near(high.bars[1]!.from, 0); near(high.bars[1]!.size, 100 / 101);
  const low = barScale([-100, 1]);
  near(low.zero, 10000 / 101); near(low.bars[1]!.from, low.zero); near(low.bars[1]!.size, 100 / 101);
});

test("a bars time axis across midnight writes every label as an hour and marks only the day change", () => {
  const labelsOf = (drawn: Node): string[] => {
    const lb = drawn.kids.find((k) => k.classes.has("yc-bars-lb"));
    return lb ? lb.kids.map((s) => s.textContent) : [];
  };
  const hours = (startIso: string, count: number): Resolved => ({
    type: "bars",
    labels: true,
    bars: [...Array(count).keys()].map((i) => ({
      value: { as: "number", value: i + 1 },
      label: { as: "time", value: new Date(Date.parse(startIso) + i * 3_600_000).toISOString() },
      tone: null,
    })),
  });
  assert.deepEqual(
    labelsOf(drawOutside(hours("2026-12-05T20:00:00Z", 6), { lang: "en-GB", timeZone: "Europe/Amsterdam", now: Date.parse("2026-12-05T20:00:00Z") })),
    ["21", "22", "23", "Sun 00", "01", "02"],
  );
  assert.deepEqual(
    labelsOf(drawOutside(hours("2026-12-05T21:00:00Z", 6), { lang: "nl-NL", timeZone: "Europe/Amsterdam", now: Date.parse("2026-12-06T00:00:00Z") })),
    ["22", "23", "zo 00", "01", "02", "03"],
  );
  const days: Resolved = {
    type: "bars",
    labels: true,
    bars: ["2026-12-05", "2026-12-06", "2026-12-07"].map((d, i) => ({
      value: { as: "number", value: i + 1 },
      label: { as: "time", value: d },
      tone: null,
    })),
  };
  assert.deepEqual(
    labelsOf(drawOutside(days, { lang: "en-GB", timeZone: "Europe/Amsterdam", now: NOW })),
    ["Sat 5", "Sun 6", "Mon 7"],
  );
});

test("the renderer imports nothing at run time: a page loads it as it is", () => {
  const built = path.resolve(root, process.env.YC_DIST ?? "dist", "view", "render.js");
  if (!existsSync(built)) return;
  assert.doesNotMatch(readFileSync(built, "utf8"), /^\s*import\s[^;]*from\s/m);
  assert.doesNotMatch(readFileSync(built, "utf8"), /innerHTML|insertAdjacentHTML|outerHTML/);
});

test("no rule in view.css reads `hidden` inside a :has(): each block fit hides or shows would restyle the whole page", () => {
  const css = readFileSync(path.join(root, "src", "view", "view.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (let at = css.indexOf(":has("); at >= 0; at = css.indexOf(":has(", at + 1)) {
    let depth = 0;
    let end = at + 4;
    do depth += css[end] === "(" ? 1 : css[end] === ")" ? -1 : 0;
    while (depth > 0 && ++end < css.length);
    assert.doesNotMatch(css.slice(at, end + 1), /\[\s*hidden\s*[\]~|^$*=]/i, css.slice(at, end + 1));
  }
});

test("in a browser every recipe fits its box at every size from 1x1 to 4x4, in both looks, and a value is never markup", { skip: existsSync(CHROME) ? false : `no Chrome at ${CHROME}: set CHROME to run the renderer in a browser`, timeout: 600_000 }, async () => {
  const { serve } = await import(path.join(root, "examples", "view", "serve.mjs"));
  const { url, close } = await serve(root);
  const profile = mkdtempSync(path.join(tmpdir(), "yc-view-chrome-"));
  try {
    const dist = process.env.YC_DIST ? "/dist-alt" : "../../dist";
    const { stdout } = await promisify(execFile)(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", `--user-data-dir=${profile}`, "--virtual-time-budget=120000", "--dump-dom", `${url}/examples/view/index.html?check=1&dist=${dist}`], { encoding: "utf8", maxBuffer: 64e6, timeout: 540_000 });
    const found = stdout.match(/<pre id="verdict">([^<]*)<\/pre>/);
    assert.ok(found, "the page wrote its verdict");
    const verdict = JSON.parse(found[1]!.replaceAll("&quot;", '"').replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&"));
    assert.equal(verdict.drawn, 11 * 16 * 2, "eleven recipes at sixteen sizes in two looks");
    assert.deepEqual(verdict.failures, []);
  } finally {
    await close();
    rmSync(profile, { recursive: true, force: true });
  }
});
