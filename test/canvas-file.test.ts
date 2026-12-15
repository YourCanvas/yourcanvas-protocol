import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { Ajv } from "ajv";

const root = path.resolve(import.meta.dirname, "..");
const schema = JSON.parse(readFileSync(path.join(root, "contracts", "canvas.schema.json"), "utf8"));
const valid = new Ajv({ strict: false }).compile(schema);
const PLACES = { wide: { x: 0, y: 0, w: 4, h: 4 }, medium: { x: 0, y: 0, w: 6, h: 6 }, narrow: { x: 0, y: 0, w: 8, h: 8 } };
const FILE = {
  yourcanvas: "canvas", version: 1,
  canvas: { name: "Ochtend", purpose: "personal", wall: { photo: "denali" }, text: "#ffffff" },
  accounts: { a1: { source: "weather" } },
  tasks: [{ name: "Weer", kind: "fixed run", accounts: ["a1"], when: "by hand", what: { steps: [{ id: "now", account: "a1", operation: "forecast.now" }] } }],
  widgets: [{ id: 1, look: "standard", places: PLACES, tile: { task: 0, view: { type: "text", role: "body", value: "Weer" } } }],
};

test("a canvas file of format 1: the canvas, its slots by source, its tasks and its widgets", () => {
  assert.equal(valid(FILE), true, JSON.stringify(valid.errors));
  assert.equal(valid({ ...FILE, canvas: { ...FILE.canvas, purpose: null, wall: { own: "/9j/4AAQ" } } }), true);
});

test("never an account's settings, a server's source, a task's on, or an own photo past its size", () => {
  assert.equal(valid({ ...FILE, accounts: { a1: { source: "feeds", settings: { feed: "https://example.org/feed" } } } }), false);
  assert.equal(valid({ ...FILE, accounts: { a1: { source: "mcp:files" } } }), false);
  assert.equal(valid({ ...FILE, tasks: [{ ...FILE.tasks[0], on: true }] }), false);
  assert.equal(valid({ ...FILE, canvas: { ...FILE.canvas, wall: { own: "A".repeat(560_001) } } }), false);
  assert.equal(valid({ ...FILE, yourcanvas: "widget" }), false);
  assert.equal(valid({ ...FILE, widgets: Array.from({ length: 41 }, (_, i) => ({ ...FILE.widgets[0], id: i + 1 })) }), false);
});
