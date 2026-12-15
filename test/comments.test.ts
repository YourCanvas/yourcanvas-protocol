import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { BASELINE_FILE, check, checkMarkdown, checkRepo, jsComments, type Repo, type Rule } from "../src/comments-tool.ts";

const repo: Repo = { tools: new Set(["typescript"]), library: false };
const rules = (file: string, text: string, r: Repo = repo) => check(file, text, r).map((f) => `${f.rule}:${f.error ? "error" : "warning"}`);
const fails = (file: string, text: string, rule: Rule) => assert.ok(rules(file, text).includes(`${rule}:error`), `${rule} passes ${JSON.stringify(text)}`);
const warns = (file: string, text: string, rule: Rule) => assert.ok(rules(file, text).includes(`${rule}:warning`), `${rule} passes ${JSON.stringify(text)}`);
const passes = (file: string, text: string, r?: Repo) => assert.deepEqual(rules(file, text, r), [], JSON.stringify(text));
const lines = (n: number, prefix = "// ") => Array.from({ length: n }, (_, i) => `${prefix}Line ${i + 1} of a comment that says why.`).join("\n");

test("process: the owner with a date is a word of the process, a file owner with a uid is not", () => {
  fails("src/a.ts", "// The rows stay as they are (owner 7 December).\nx();\n", "process");
  passes(".github/workflows/release.yml", "# Files in the archive get owner 0 and group 0.\non: push\n");
  passes("src/a.ts", "// tar --owner 0 --group 0 keeps the archive the same on every machine.\nx();\n");
});

test("each hard rule fails on a comment from a real repo", () => {
  fails("src/a.ts", "// A message the person sent waits (the owner, 7 December 2026).\nx();\n", "date");
  fails("src/a.ts", "// Built from 2026-12-08 on.\nx();\n", "date");
  fails("src/a.ts", "// The coordinator's widgets are the vision.\nx();\n", "process");
  fails("src/a.ts", "// The rows stay as they are (the owner's choice).\nx();\n", "process");
  fails("src/a.ts", "// Kept after review round 2.\nx();\n", "process");
  fails("src/a.ts", "// Review round 2 asked for it.\nx();\n", "process");
  fails("src/a.ts", "// Fixes bug #123.\nx();\n", "id");
  fails("src/a.ts", "// Fixed by PR #123.\nx();\n", "id");
  fails("src/a.ts", "const half = count++ / 2; // TODO real\n", "todo");
  fails("src/a.ts", "const n = value! / 2; // TODO real\n", "todo");
  fails("src/a.ts", "foo()\n!/'/.test(url); // TODO real\n", "todo");
  fails("src/a.ts", "a = b\n++/'/.lastIndex; // TODO real\n", "todo");
  fails("src/a.ts", "foo()\n/* note */!/'/.test(url); // TODO real\n", "todo");
  fails("src/a.ts", "foo() /* a\nnote */!/'/.test(url); // TODO real\n", "todo");
  fails("src/a.ts", "// SPDX-License-Identifier: MIT\n// TODO: the phone's own size.\nx();\n", "todo");
  fails("src/a.ts", "// The copyright line was added for now.\nx();\n", "excuse");
  fails("src/a.ts", "// Each list within 15 seconds, so a home that answers none still lands (H-BOOT).\nx();\n", "id");
  fails("src/a.ts", "// Settings › Assistant › Advanced (V9).\nx();\n", "id");
  fails("src/a.ts", "// A part may go while the widget keeps something to show (review S4).\nx();\n", "id");
  fails("src/a.ts", "// Opened from a widget (docs:client-11).\nx();\n", "id");
  fails("src/a.ts", "// The oldest widget format Your Canvas 0.0.36 reads.\nx();\n", "version");
  fails("src/a.ts", "// Ships with protocol v0.1.83.\nx();\n", "version");
  fails("src/a.ts", "// Refreshed early: the token still works for now.\nx();\n", "excuse");
  fails("src/a.css", "/* The temporary screens on the alpha's tokens. */\na {}\n", "excuse");
  fails("src/a.ts", "// A workaround for the sheet's height.\nx();\n", "excuse");
  fails("src/a.ts", "// A stopgap until the engine says it.\nx();\n", "excuse");
  fails("src/a.ts", "// TODO: the phone's own size.\nx();\n", "todo");
  fails("src/a.ts", "x(); // FIXME\n", "todo");
  fails("src/a.ts", "// HACK around the bar.\nx();\n", "todo");
  fails("src/a.ts", "// The camera (after hq mockups-beta/telefoon-koppelen, frame 3).\nx();\n", "hq");
  fails("src/a.ts", "// See yourcanvas-hq's plan.\nx();\n", "hq");
  fails("src/a.tsx", "// eslint-disable-next-line react-hooks/exhaustive-deps\nuseEffect(() => {}, []);\n", "directive");
  fails("src/a.ts", "// ---- Ticks kept on this device ----\nx();\n", "banner");
  fails("src/a.css", "/* ---------- Settings › Connect ---------- */\na {}\n", "banner");
  fails("src/a.ts", "x();\n// ── The shapes ──\ny();\n", "banner");
  fails("src/a.ts", `x();\n${lines(11)}\ny();\n`, "block");
  fails("src/a.ts", `x();\n/*\n${lines(10, " * ")}\n */\ny();\n`, "block");
  fails("tools/a.sh", "#!/bin/bash\n# Packs the app for now.\nx\n", "excuse");
  fails(".github/workflows/ci.yml", "jobs:\n  # Kept until 0.0.40 lands.\n  a: 1\n", "version");
});

test("the warnings: a long block, a long header, a comment that repeats the name below it, an unexplained suppression", () => {
  warns("src/a.ts", `x();\n${lines(5)}\ny();\n`, "long");
  warns("src/a.ts", `${lines(7)}\nx();\n`, "long");
  passes("src/a.ts", `${lines(6)}\nx();\n`);
  warns("src/a.ts", "// Parse the config.\nfunction parseConfig() {}\n", "restates");
  warns("src/a.ts", "/** The canvases. */\nexport const canvases = [];\n", "restates");
  warns("src/a.ts", "class A {\n  // Starts the server\n  async startServer() {}\n}\n", "restates");
  warns("src/a.ts", "// @ts-ignore\nx();\n", "suppression");
  warns("src/a.ts", "// @ts-expect-error\nx();\n", "suppression");
  passes("src/a.ts", "// Every canvas, newest first: the menu lists them so.\nconst canvases = [];\n");
});

test("the exemptions pass", () => {
  passes("src/a.ts", "// SPDX-License-Identifier: MIT\n// Copyright 2026 the authors\nx();\n");
  passes("src/a.ts", '/// <reference types="vite/client" />\nx();\n');
  passes("bin/a.ts", "#!/usr/bin/env node\nx();\n");
  passes("src/a.ts", "// @ts-expect-error Node's types miss the option the runtime has.\nx();\n");
  passes(".github/workflows/ci.yml", "steps:\n  - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1\n");
  passes("test/a.test.ts", "// Sunday 2026-03-29T01:00:00Z is when the clocks go forward.\nx();\n");
  passes("src/store.ts", "const steps = [\n  // 22\n  `ALTER TABLE tiles ADD accent TEXT`,\n];\n");
  const api = `/**\n${lines(12, " * ")}\n */\nexport function sign() {}\n`;
  passes("src/a.ts", api, { tools: repo.tools, library: true });
  fails("src/a.ts", api, "block");
  passes("src/a.tsx", "// eslint-disable-next-line no-console\nx();\n", { tools: new Set(["eslint"]), library: false });
  passes("src/a.ts", "// A temporary folder of its own, removed after.\nx();\n");
  passes("src/a.ts", '// "Skip for now" keeps none.\nx();\n');
  passes("src/a.ts", "// The file is readable by its owner only.\nx();\n");
  passes("src/a.ts", "// A data connection starts with YC1, its token and a newline; X11 and Wayland alike; RC2-40 and RE2.\nx();\n");
  passes("src/a.ts", "// Christmas is 25 December, Easter Monday moves.\nx();\n");
  passes("src/a.ts", "// This file was automatically generated. Do not modify it.\n// Kept since review round 2 (the owner, 7 December 2026).\nx();\n");
});

test("comments are found where the language has them, never inside strings, templates, expressions or JSX text", () => {
  const found = (text: string, jsx = false) => jsComments(text, jsx).map((c) => text.slice(c.start, c.end));
  assert.deepEqual(found('const a = "// no"; // yes\n'), ["// yes"]);
  assert.deepEqual(found("const r = /\\/\\/[/*]/g; /* yes */\n"), ["/* yes */"]);
  assert.deepEqual(found("const t = `a ${b /* yes */} // no`;\n"), ["/* yes */"]);
  assert.deepEqual(found("const half = a / 2 / b; // yes\n"), ["// yes"]);
  assert.deepEqual(found("const r = ++i ? /a\\/\\/b/ : !x; // yes\n"), ["// yes"]);
  assert.deepEqual(found("if (x) return /a\\/b/.test(y); // yes\n"), ["// yes"]);
  assert.deepEqual(found("const p = <p>Don't // no {a /* yes */}</p>;\nconst q = 1; // yes\n", true), ["/* yes */", "// yes"]);
  assert.deepEqual(found("const f = <T,>(x: T) => x; // yes\n", true), ["// yes"]);
  assert.deepEqual(found("#!/usr/bin/env node\n// yes\n"), ["// yes"]);
  assert.deepEqual(rules("a.sh", 'echo "# no" ${x#y} # yes TODO\n'), ["todo:error"]);
  assert.deepEqual(rules("a.sh", "p=${p#\\'}; cut -d' ' -f1 <<< \"$x\"\ncat << 'EOF'\nit's # no TODO\nEOF\n# FIXME\n"), ["todo:error"]);
  assert.deepEqual(rules("ci.yml", "name: Don't stop # TODO\n"), ["todo:error"]);
  assert.deepEqual(rules("tools/setup", "#!/bin/sh\n# TODO\n"), ["todo:error"]);
  assert.deepEqual(rules("a.html", '<!-- TODO -->\n<script>const a = "<!-- no -->"; // FIXME\n</script>\n<style>/* XXX */</style>\n'), ["todo:error", "todo:error", "todo:error"]);
  assert.deepEqual(rules("a.swift", 'let s = "// no"\n// TODO\n'), ["todo:error"]);
});

test("a repo: the files git knows, the baseline's ids pass, a stale id fails, and the tool exits by it", (t) => {
  const root = mkdtempSync(path.join(os.tmpdir(), "yc-comments-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args: string[]) => execFileSync("git", args, { cwd: root });
  git("init", "-q");
  writeFileSync(path.join(root, ".gitignore"), "ignored.ts\n");
  writeFileSync(path.join(root, "a.ts"), "// TODO one\nx();\n");
  writeFileSync(path.join(root, "ignored.ts"), "// TODO two\nx();\n");
  mkdirSync(path.join(root, "nested"));
  execFileSync("git", ["init", "-q"], { cwd: path.join(root, "nested") });
  writeFileSync(path.join(root, "nested", "b.ts"), "// TODO three\nx();\n");
  const run = () => spawnSync(process.execPath, [path.resolve(import.meta.dirname, "../src/comments-tool.ts")], { cwd: root, encoding: "utf8" });
  const result = checkRepo(root);
  assert.deepEqual(result.failing.map((f) => `${f.file}:${f.line}`), ["a.ts:1"]);
  assert.equal(result.commentLines, 1);
  assert.equal(run().status, 1);
  writeFileSync(path.join(root, BASELINE_FILE), JSON.stringify([result.failing[0].id]));
  assert.equal(run().status, 0);
  writeFileSync(path.join(root, "a.ts"), "x();\n");
  const stale = run();
  assert.equal(stale.status, 1);
  assert.match(stale.stdout, /no longer fails/);
  writeFileSync(path.join(root, "a.ts"), "// FIXME\nx();\n");
  assert.equal(spawnSync(process.execPath, [path.resolve(import.meta.dirname, "../src/comments-tool.ts"), "--write-baseline"], { cwd: root }).status, 0);
  assert.equal(JSON.parse(readFileSync(path.join(root, BASELINE_FILE), "utf8")).length, 1);
  assert.equal(run().status, 0);
});

test("Markdown: package codes outside code, internal repos and a noncanonical project URL fail; who and when pass", () => {
  const md = (text: string) => checkMarkdown("docs/a.md", text).map((f) => `${f.line}:${f.rule}`);
  assert.deepEqual(md("The owner chose it (owner, 7 December 2026, V5).\n"), ["1:id"]);
  assert.deepEqual(md("Home is the word (C-HUB), packed (SET-COMPACT), K4e, package P4, gallery-3.\n"), ["1:id"]);
  assert.deepEqual(md("Read yourcanvas-hq/docs/plan.md first.\n"), ["1:hq"]);
  assert.deepEqual(md("Built by `yourcanvas-alpha-run`.\n"), ["1:hq"]);
  assert.deepEqual(md("Pinned on github.com/other/yourcanvas-client.\n"), ["1:company"]);
  assert.deepEqual(md("Intro.\n\nSince D31 the dock.\n"), ["3:id"]);
  assert.deepEqual(md("```\n```js still code\n```\nSince V5.\n"), ["4:id"]);
  assert.deepEqual(md([
    "The owner chose it (owner, 7 December 2026). Review round 2 asked for it.",
    "The series `M.NL.B.L23.D.R.A` and `L21`; ``a `V5` b``; ``a `tick` V5 b``.",
    "```json",
    '{ "pin": "V5", "code": "C-HUB" }',
    "```",
    "~~~",
    "P4",
    "~~~",
    "T3 Code on an Apple M4 and a Cortex-A72; CC0, CC BY-SA 4.0, CC-BY, X-WR-CALNAME, YYYY-MM-DD, ML-KEM.",
    "Pinned on github.com/YourCanvas/yourcanvas-protocol.",
  ].join("\n")), []);
});

test("a repo with a LICENSE has its Markdown read, except docs/BUGLOG.md; one without has not", (t) => {
  const root = mkdtempSync(path.join(os.tmpdir(), "yc-comments-md-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  execFileSync("git", ["init", "-q"], { cwd: root });
  mkdirSync(path.join(root, "docs"));
  mkdirSync(path.join(root, "node_modules", "x"), { recursive: true });
  writeFileSync(path.join(root, "README.md"), "Since V5.\n");
  writeFileSync(path.join(root, "docs", "BUGLOG.md"), "- Found by T1 in V5.\n");
  writeFileSync(path.join(root, "node_modules", "x", "README.md"), "Since V5.\n");
  assert.deepEqual(checkRepo(root).failing, []);
  writeFileSync(path.join(root, "LICENSE"), "MIT\n");
  const failing = checkRepo(root).failing;
  assert.deepEqual(failing.map((f) => `${f.file}:${f.line}:${f.rule}`), ["README.md:1:id"]);
  writeFileSync(path.join(root, BASELINE_FILE), JSON.stringify([failing[0].id]));
  assert.deepEqual(checkRepo(root).failing, []);
});

test("the package's bin is the built tool, which node runs as it is", () => {
  const root = path.resolve(import.meta.dirname, "..");
  const { bin } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { bin: Record<string, string> };
  assert.match(readFileSync(path.join(root, bin["yourcanvas-comments"]), "utf8"), /^#!\/usr\/bin\/env node\n/);
});
