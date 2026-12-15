import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

export function filesIn(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.relative(dir, path.join(e.parentPath, e.name)).split(path.sep).join("/"))
    .sort();
}

export function build(outDir: string): void {
  rmSync(outDir, { recursive: true, force: true });
  if (!filesIn(path.join(root, "src")).some((f) => f.endsWith(".ts"))) return;
  execFileSync(path.join(root, "node_modules", ".bin", "tsc"), ["-p", path.join(root, "tsconfig.json"), "--outDir", outDir], { cwd: root, stdio: "inherit" });
}

if (import.meta.main) build(path.join(root, "dist"));
