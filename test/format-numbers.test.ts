import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { canonical } from "../src/canonical.ts";
import { SOURCE_FORMAT } from "../src/bundle.ts";
import { FORMAT } from "../src/widget/widgets.ts";

const root = path.resolve(import.meta.dirname, "..");

const KEPT = [
  { name: "widget", number: "FORMAT (src/widget/widgets.ts)", now: FORMAT, format: 16, schema: "contracts/widget.schema.json", sha256: "20415adcdac6149a591f5f7ba8af4da89ae4d7c3fbe151f8b3b48f10d9c04880" },
  { name: "source", number: "SOURCE_FORMAT (src/bundle.ts)", now: SOURCE_FORMAT, format: 27, schema: "format/package.schema.json", sha256: "3ae2c46093a510487bd4d603d905fde25844e0000d857cbd002f734681b04807" },
];

const WORDS = new Set(["description", "title", "summary", "$comment"]);

function bare(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(bare);
  if (!node || typeof node !== "object") return node;
  return Object.fromEntries(Object.entries(node).filter(([k, v]) => !(WORDS.has(k) && typeof v === "string")).map(([k, v]) => [k, bare(v)]));
}

function schemaHash(...files: string[]): string {
  const hash = createHash("sha256");
  for (const file of files) hash.update(canonical(bare(JSON.parse(readFileSync(path.join(root, file), "utf8")))));
  return hash.digest("hex");
}

for (const kept of KEPT) {
  test(`the ${kept.name} format's number goes with its schema`, () => {
    const sha256 = schemaHash(kept.schema);
    if (kept.now === kept.format) {
      assert.equal(sha256, kept.sha256, `${kept.schema} changed while ${kept.number} is still ${kept.format}: raise it, and write its new number and hash ${sha256} in test/format-numbers.test.ts.`);
    } else {
      assert.fail(`${kept.number} is ${kept.now}: write ${kept.now} and the schema's hash ${sha256} in test/format-numbers.test.ts.`);
    }
  });
}

test("a schema's words are not its format; a change to what it takes is", () => {
  const schema = { type: "object", description: "A file.", properties: { description: { type: "string", title: "Its words" } } };
  const reworded = { ...schema, description: "A widget file." };
  assert.equal(canonical(bare(reworded)), canonical(bare(schema)));
  assert.deepEqual(bare(schema), { type: "object", properties: { description: { type: "string" } } }, "a property named description stays");
  assert.notEqual(canonical(bare({ ...schema, required: ["description"] })), canonical(bare(schema)));
});
