import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { assistantSocket, makeSocketFolder, mayConnect, socketFolder, socketFolderIs, supervisorSocket } from "../src/socket-folder.ts";

const LONG_HOME = `/Users/${"a".repeat(32)}/Library/Application Support/yourcanvas-supervisor`;

function tempDir(t: TestContext): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yc-sockets-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test("a home's socket folder is /tmp, its owner's start and 16 hex of its path: short, fixed per home, apart per owner", () => {
  assert.match(supervisorSocket(LONG_HOME), /^\/tmp\/ycs-[0-9a-f]{16}\/supervisor\.sock$/);
  assert.match(assistantSocket(path.join(LONG_HOME, "assistant-engine")), /^\/tmp\/yca-[0-9a-f]{16}\/engine\.sock$/);
  assert.equal(path.dirname(supervisorSocket(LONG_HOME)), socketFolder("supervisor", LONG_HOME));
  assert.equal(socketFolder("supervisor", "relative/home"), socketFolder("supervisor", path.resolve("relative/home")));
  assert.notEqual(socketFolder("supervisor", LONG_HOME), socketFolder("supervisor", path.join(LONG_HOME, "engine-machine")));
  assert.equal(socketFolder("supervisor", LONG_HOME).slice(9), socketFolder("assistant engine", LONG_HOME).slice(9));
  assert.notEqual(socketFolder("supervisor", LONG_HOME), socketFolder("assistant engine", LONG_HOME));
});

test("a folder is made closed to others; one open to others, a link or a file is not own, and nothing in it is connected to", (t) => {
  const dir = tempDir(t);
  const folder = path.join(dir, "sockets");
  assert.equal(socketFolderIs(folder), "missing");
  assert.equal(mayConnect(path.join(folder, "engine.sock")), false);
  assert.equal(makeSocketFolder(folder), true);
  assert.equal(makeSocketFolder(folder), true, "again: the same folder");
  assert.equal(socketFolderIs(folder), "own");
  assert.equal(mayConnect(path.join(folder, "engine.sock")), true);

  chmodSync(folder, 0o755);
  assert.equal(makeSocketFolder(folder), false);
  assert.equal(mayConnect(path.join(folder, "engine.sock")), false);

  rmSync(folder, { recursive: true });
  mkdirSync(path.join(dir, "elsewhere"), { mode: 0o700 });
  symlinkSync(path.join(dir, "elsewhere"), folder);
  assert.equal(socketFolderIs(folder), "not own");
  assert.equal(makeSocketFolder(folder), false);
  rmSync(folder);
  writeFileSync(folder, "");
  assert.equal(makeSocketFolder(folder), false);
});
