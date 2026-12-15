import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { build, filesIn } from "../tools/build.ts";

const root = path.resolve(import.meta.dirname, "..");

test("dist/ is the build of src/", (t) => {
  const out = mkdtempSync(path.join(os.tmpdir(), "yc-protocol-dist-"));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  build(out);
  const dist = path.join(root, "dist");
  assert.deepEqual(filesIn(dist), filesIn(out), "dist/ holds other files than the build: run pnpm build");
  for (const file of filesIn(out)) {
    assert.equal(readFileSync(path.join(dist, file), "utf8"), readFileSync(path.join(out, file), "utf8"), `dist/${file} is not the build of its source: run pnpm build`);
  }
});

test("every subpath the package exports is there, and its JavaScript loads by the package's name", async () => {
  const { name, exports } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { name: string; exports: Record<string, string | Record<string, string>> };
  for (const [subpath, target] of Object.entries(exports)) {
    for (const file of typeof target === "string" ? [target] : Object.values(target)) {
      assert.ok(existsSync(path.join(root, file)), `${subpath} points at ${file}, which is not there`);
    }
    if (typeof target !== "string") await import(`${name}${subpath.slice(1)}`);
  }
});

test("the README pins the package on the tag of its version", () => {
  const { version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { version: string };
  const pins = [...readFileSync(path.join(root, "README.md"), "utf8").matchAll(/github\.com\/YourCanvas\/yourcanvas-protocol\/releases\/download\/(v(\d+\.\d+\.\d+))\/yourcanvas-protocol-\2\.tgz"/g)].map((m) => m[1]);
  assert.deepEqual(pins, [`v${version}`]);
});

test("the packed package loads every export from its own files, and holds no tests or sources", async (t) => {
  const out = mkdtempSync(path.join(os.tmpdir(), "yc-protocol-pack-"));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  const [{ filename, files }] = JSON.parse(execFileSync("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", out], { cwd: root, encoding: "utf8" })) as [{ filename: string; files: { path: string }[] }];
  assert.deepEqual(files.map((f) => f.path).filter((f) => /^(test|tools|docs)\/|^src\/.*\.ts$|^examples\/view\//.test(f)), []);
  execFileSync("tar", ["-xzf", filename], { cwd: out });
  const unpacked = path.join(out, "package");
  symlinkSync(path.join(root, "node_modules"), path.join(unpacked, "node_modules"));
  const { exports } = JSON.parse(readFileSync(path.join(unpacked, "package.json"), "utf8")) as { exports: Record<string, string | Record<string, string>> };
  for (const target of Object.values(exports)) {
    for (const file of typeof target === "string" ? [target] : Object.values(target)) assert.ok(existsSync(path.join(unpacked, file)), `${file} is exported and not packed`);
    if (typeof target !== "string") await import(pathToFileURL(path.join(unpacked, target.default!)).href);
  }
});
