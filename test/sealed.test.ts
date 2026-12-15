import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { DoesNotOpen, readSealed, seal, sealedPath, unseal, writeSealed, writeWhole } from "../src/sealed.ts";

function tempDir(t: TestContext): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yc-sealed-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("a sealed file opens with its key under its own name only: not with another key, not under another name, not changed", (t) => {
  const dir = tempDir(t);
  const key = randomBytes(32);
  const file = path.join(dir, "sign-in-codex.json");
  writeSealed(file, key, '{"secret":"plain words"}\n');
  assert.equal(existsSync(file), false);
  assert.equal(statSync(sealedPath(file)).mode & 0o777, 0o600);
  assert.doesNotMatch(readFileSync(sealedPath(file), "utf8"), /plain words/);
  assert.equal(readSealed(file, key), '{"secret":"plain words"}\n');
  assert.throws(() => readSealed(file, randomBytes(32)), (e: Error) => e instanceof DoesNotOpen && e.message === "sign-in-codex.json does not open with this key.");
  const other = path.join(dir, "sign-in-claude-code.json");
  renameSync(sealedPath(file), sealedPath(other));
  assert.throws(() => readSealed(other, key), DoesNotOpen);
  const [a, b] = [seal(key, "r", "same"), seal(key, "r", "same")];
  assert.notEqual(a.split(".")[0], b.split(".")[0]);
  assert.notEqual(a.split(".")[1], b.split(".")[1]);
  const flipped = a.slice(0, -2) + (a.at(-2) === "A" ? "B" : "A") + a.at(-1);
  assert.throws(() => unseal(key, "r", flipped), DoesNotOpen);
  assert.throws(() => unseal(key, "r", "not sealed at all"), (e: Error) => e instanceof DoesNotOpen && e.message === "r is not in the sealed form.");
});

test("a file is written whole, readable by its owner only; when it cannot take the new one, the old stays and no half copy is left", (t) => {
  const dir = tempDir(t);
  const file = path.join(dir, "secret.json");
  writeWhole(file, "good\n");
  writeWhole(file, Buffer.from("better\n"));
  assert.equal(readFileSync(file, "utf8"), "better\n");
  assert.equal(statSync(file).mode & 0o777, 0o600);
  assert.deepEqual(readdirSync(dir), ["secret.json"]);

  const blocked = path.join(dir, "blocked");
  mkdirSync(blocked);
  writeFileSync(path.join(blocked, "inside"), "");
  assert.throws(() => writeWhole(blocked, "a secret\n"));
  assert.deepEqual(readdirSync(dir).sort(), ["blocked", "secret.json"]);
});
