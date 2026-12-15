import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { tagFor } from "../tools/tag.ts";

const git = (dir: string, ...args: string[]) =>
  execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", ...args], { cwd: dir, stdio: "ignore" });

function write(dir: string, version: string, pin = version) {
  writeFileSync(path.join(dir, "package.json"), JSON.stringify({ version }));
  writeFileSync(path.join(dir, "README.md"), `"@yourcanvas/protocol": "https://github.com/YourCanvas/yourcanvas-protocol/releases/download/v${pin}/yourcanvas-protocol-${pin}.tgz"\n`);
}

function commit(dir: string, version: string, pin = version) {
  write(dir, version, pin);
  git(dir, "add", "package.json", "README.md");
  git(dir, "commit", "--quiet", "--message", version);
}

function checkout(t: TestContext): string {
  const root = mkdtempSync(path.join(os.tmpdir(), "yc-protocol-tag-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const origin = path.join(root, "origin.git");
  const dir = path.join(root, "work");
  git(root, "init", "--quiet", "--bare", "--initial-branch=main", origin);
  git(root, "clone", "--quiet", origin, dir);
  git(dir, "symbolic-ref", "HEAD", "refs/heads/main");
  commit(dir, "1.0.0");
  git(dir, "push", "--quiet", "origin", "main");
  return dir;
}

test("a clean checkout of origin/main is tagged v plus package.json's version", (t) => {
  assert.deepEqual(tagFor(checkout(t)), { tag: "v1.0.0" });
});

test("a tree with changes is refused", (t) => {
  const dir = checkout(t);
  writeFileSync(path.join(dir, "notes.txt"), "draft");
  assert.match(tagFor(dir).refusal ?? "", /working tree has changes/);
});

test("a commit not yet on origin/main is refused", (t) => {
  const dir = checkout(t);
  commit(dir, "1.0.1");
  assert.deepEqual(tagFor(dir), { tag: "v1.0.1", refusal: "HEAD is not on origin/main. Push or merge it to main first, then tag the commit main has." });
});

test("a commit off main's history is refused", (t) => {
  const dir = checkout(t);
  git(dir, "checkout", "--quiet", "-b", "side");
  commit(dir, "1.0.1");
  git(dir, "push", "--quiet", "origin", "side");
  assert.match(tagFor(dir).refusal ?? "", /not on origin\/main/);
});

test("a version whose tag exists, here or only on origin, is refused", (t) => {
  const dir = checkout(t);
  git(dir, "tag", "v1.0.0");
  assert.match(tagFor(dir).refusal ?? "", /v1\.0\.0 already exists/);
  git(dir, "push", "--quiet", "origin", "v1.0.0");
  git(dir, "tag", "--delete", "v1.0.0");
  assert.match(tagFor(dir).refusal ?? "", /v1\.0\.0 already exists/);
});

test("a README that pins another version is refused", (t) => {
  const dir = checkout(t);
  commit(dir, "1.0.1", "1.0.0");
  git(dir, "push", "--quiet", "origin", "main");
  assert.deepEqual(tagFor(dir), { tag: "v1.0.1", refusal: "the README pins v1.0.0, not v1.0.1." });
});
