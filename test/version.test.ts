import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const { version } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { version: string };

function tagsHere(): string[] {
  if (process.env.GITHUB_REF_TYPE === "tag" && process.env.GITHUB_REF_NAME) return [process.env.GITHUB_REF_NAME];
  try {
    return execFileSync("git", ["tag", "--points-at", "HEAD"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
      .split("\n").filter((t) => /^v\d/.test(t));
  } catch {
    return [];
  }
}

const otherThan = (version: string, tags: string[]) => tags.filter((t) => t !== `v${version}`);

test("a tag names the version package.json says", () => {
  assert.deepEqual(otherThan(version, tagsHere()), [], `package.json says ${version}`);
});

test("the comparison: a tag of another version is caught, the same version or no tag passes", () => {
  assert.deepEqual(otherThan("0.1.29", ["v0.1.29"]), []);
  assert.deepEqual(otherThan("0.1.29", []), []);
  assert.deepEqual(otherThan("0.1.10", ["v0.1.29"]), ["v0.1.29"]);
  assert.deepEqual(otherThan("0.1.29", ["v0.1.29", "v0.1.30"]), ["v0.1.30"]);
});
