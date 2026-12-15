import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { RULES } from "../src/format/rules.ts";
import { SOURCE_FORMAT } from "../src/bundle.ts";

const root = path.resolve(import.meta.dirname, "..");
const readme = readFileSync(path.join(root, "format/README.md"), "utf8");
const schema = JSON.parse(readFileSync(path.join(root, "format/package.schema.json"), "utf8"));

function properties(node: unknown, at: string, out: string[] = []): string[] {
  if (!node || typeof node !== "object") return out;
  for (const [key, value] of Object.entries(node)) {
    if (key === "properties") {
      for (const [name, sub] of Object.entries(value as object)) {
        out.push(`${at}.${name}`);
        properties(sub, `${at}.${name}`, out);
      }
    } else if (key !== "$ref" && typeof value === "object") {
      properties(value, at, out);
    }
  }
  return out;
}

test("every property in the schema is described in format/README.md", () => {
  const all = Object.entries(schema.$defs).flatMap(([name, def]) => properties(def, name));
  assert.ok(all.length > 50, "the walk found the schema's properties");
  const missing = [...new Set(all)].filter((p) => !new RegExp(`^- \`${p.replace(/[.[\]$]/g, "\\$&")}\`: \\S`, "m").test(readme));
  assert.deepEqual(missing, []);
});

test("format/README.md is of SOURCE_FORMAT, and says what that format added", () => {
  assert.equal(/^# .*\(source format (\d+)\)$/m.exec(readme)?.[1], String(SOURCE_FORMAT), `format/README.md's heading names source format ${SOURCE_FORMAT} (SOURCE_FORMAT in src/bundle.ts)`);
  const named = [...readme.slice(readme.indexOf("\n")).matchAll(/source format (\d+)/g)].map((m) => Number(m[1]));
  assert.equal(Math.max(...named), SOURCE_FORMAT, `format/README.md says what source format ${SOURCE_FORMAT} added ("Came with source format ${SOURCE_FORMAT}." on its fields), and names no newer one`);
});

test("every rule across fields is listed by name in format/README.md", () => {
  const missing = RULES.filter((rule) => !new RegExp(`^- \`${rule}\`: \\S`, "m").test(readme));
  assert.deepEqual(missing, []);
});

test("the format says a source's account field gives the account's name, which its first sign-in takes", () => {
  const entry = readme.split("\n").find((line) => line.startsWith("- `source.account`: "))!;
  for (const words of ["gives the account's name", "the first sign-in names the account", "`after` and `before`", "Nobody types the name"]) {
    assert.ok(entry.includes(words), `README: ${words}`);
  }
  const described = schema.$defs.source.properties.account.description as string;
  assert.match(described, /gives the account's name and nothing else \(use after and before/);
  assert.match(described, /first sign-in names the account/);
});

test("format/README.md is exported by the package's name, for the connection engine's builder to read", () => {
  assert.equal(fileURLToPath(import.meta.resolve("@yourcanvas/protocol/format/README.md")), path.join(root, "format/README.md"));
});
