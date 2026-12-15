import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

const root = path.resolve(import.meta.dirname, "..");
const BROWSER = ["widget/grid.js", "widget/tiles.js", "widget/tasks.js", "widget/format.js"];
const BARE = ["widget/blocks.js", "widget/resolve.js", "widget/recipes.js", "widget/format.js", "widget/settings.js"];

test("the grid, the drawing and the task's format import only the package's own modules, its contracts as JSON, and ajv (draft-07 and 2020-12)", () => {
  const seen = new Set<string>();
  const outside = new Set<string>();
  const walk = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = readFileSync(path.join(root, "dist", file), "utf8");
    for (const [, from, attributes] of text.matchAll(/(?:^|\n)\s*(?:import|export)\s(?:[^;]*?from\s+)?"([^"]+)"(\s+with\s+\{[^}]*\})?/g)) {
      if (from!.startsWith("./") || from!.startsWith("../")) {
        const target = path.posix.join(path.posix.dirname(file), from!);
        if (target.endsWith(".js")) walk(target);
        else assert.match(`${target}${attributes}`, /^\.\.\/contracts\/[a-z.-]+\.json with \{ type: "json" \}$/, `${file} imports ${from}`);
      } else outside.add(from!);
    }
    assert.doesNotMatch(text, /\bimport\(/, `${file} imports at run time`);
  };
  for (const file of BROWSER) walk(file);
  assert.deepEqual([...outside].sort(), ["ajv", "ajv/dist/2020.js"]);
});

test("the tree's check, its resolving and a file's format import only each other and the values: no ajv and no contract", () => {
  const seen = new Set<string>();
  const walk = (file: string) => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = readFileSync(path.join(root, "dist", file), "utf8");
    for (const [, from] of text.matchAll(/(?:^|\n)\s*(?:import|export)\s(?:[^;]*?from\s+)?"([^"]+)"/g)) {
      assert.ok(from!.startsWith("./") && from!.endsWith(".js"), `${file} imports ${from}`);
      walk(path.posix.join(path.posix.dirname(file), from!));
    }
  };
  for (const file of BARE) walk(file);
  assert.deepEqual([...seen].sort(), ["widget/blocks.js", "widget/cases.js", "widget/format.js", "widget/money.js", "widget/pattern.js", "widget/recipes.js", "widget/resolve.js", "widget/settings.js", "widget/values.js"]);
});

test("they load and draw where code from strings is refused, as on the client's page; checking a task is what compiles", () => {
  const child = `
    const { readFileSync } = await import("node:fs");
    const { parseTile, resolveTile } = await import("@yourcanvas/protocol/widget/tiles");
    const { freeSpot } = await import("@yourcanvas/protocol/widget/grid");
    const { parseTask, MAX_STEPS } = await import("@yourcanvas/protocol/widget/tasks");
    const { size, ...given } = JSON.parse(readFileSync("examples/tiles/earthquakes.json", "utf8"));
    const tile = parseTile(given);
    const quakes = [{ magnitude: 6.1, region: "Iceland", at: 1795334400000 }];
    const d = resolveTile({ ...tile, task: "quakes" }, { task: "quakes", run: 1, at: 1795334400000, markdown: "", json: { steps: { quakes: { quakes } } } });
    let compiles;
    try { parseTask({}, 0); } catch (e) { compiles = e instanceof EvalError; }
    console.log(JSON.stringify({ rows: d.view.items.length, spot: freeSpot("wide", 4, 2, []), steps: MAX_STEPS > 0, compiles }));
  `;
  const out = execFileSync(process.execPath, ["--disallow-code-generation-from-strings", "--input-type=module", "-e", child], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const seen = JSON.parse(out);
  assert.equal(seen.rows, 1);
  assert.ok(seen.spot && seen.steps);
  assert.equal(seen.compiles, true, "a task's check compiles its schema, so this child would show eval refused");
});
