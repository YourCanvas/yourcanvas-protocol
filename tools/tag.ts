import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const git = (dir: string, ...args: string[]): string =>
  execFileSync("git", args, { cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

const succeeds = (dir: string, ...args: string[]): boolean => spawnSync("git", args, { cwd: dir, stdio: "ignore" }).status === 0;

export function tagFor(dir: string): { tag: string; refusal?: string } {
  const { version } = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8")) as { version: string };
  const tag = `v${version}`;
  const refuse = (refusal: string) => ({ tag, refusal });
  if (git(dir, "status", "--porcelain") !== "") return refuse("the working tree has changes. Commit or stash them first.");
  git(dir, "fetch", "--quiet", "origin", "+refs/heads/main:refs/remotes/origin/main");
  if (!succeeds(dir, "merge-base", "--is-ancestor", "HEAD", "origin/main")) {
    return refuse("HEAD is not on origin/main. Push or merge it to main first, then tag the commit main has.");
  }
  if (succeeds(dir, "rev-parse", "--quiet", "--verify", `refs/tags/${tag}`) || git(dir, "ls-remote", "--tags", "origin", `refs/tags/${tag}`) !== "") {
    return refuse(`${tag} already exists. Raise the version in package.json and the README pin first.`);
  }
  const pins = [...readFileSync(path.join(dir, "README.md"), "utf8").matchAll(/github\.com\/YourCanvas\/yourcanvas-protocol\/releases\/download\/(v(\d+\.\d+\.\d+))\/yourcanvas-protocol-\2\.tgz"/g)].map((m) => m[1]);
  if (pins.length === 0 || pins.some((pin) => pin !== tag)) {
    return refuse(`the README pins ${pins.join(", ") || "nothing"}, not ${tag}.`);
  }
  return { tag };
}

if (import.meta.main) {
  const dir = process.cwd();
  const { tag, refusal } = tagFor(dir);
  if (refusal) {
    console.error(`pnpm tag: not tagging ${tag}: ${refusal}`);
    process.exit(1);
  }
  for (const script of ["typecheck", "lint", "test"]) {
    if (spawnSync("pnpm", [script], { cwd: dir, stdio: "inherit" }).status !== 0) {
      console.error(`pnpm tag: not tagging ${tag}: pnpm ${script} failed.`);
      process.exit(1);
    }
  }
  git(dir, "tag", "--annotate", tag, "--message", tag);
  console.log(`Tagged ${tag} at ${git(dir, "rev-parse", "--short", "HEAD")}. Push it with\n  git push origin ${tag}`);
}
