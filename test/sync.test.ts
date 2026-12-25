import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, hash } from "node:crypto";
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { zstdCompressSync } from "node:zlib";
import { publicKeyOf, readReleaseList, signReleaseList } from "../src/release.ts";
import { makeMap, MapRefused, MAX_MAP_JSON, readMap, sync, type SyncMap } from "../src/sync.ts";

const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const listed = (bytes: Buffer, name = "app.ycmap.zst") => ({ name, size: bytes.length, sha256: sha(bytes) });

const noises = new Map<string, Buffer>();

function noise(seed: string, size: number): Buffer {
  const id = `${seed}:${size}`;
  const made = noises.get(id);
  if (made) return made;
  const out = Buffer.alloc(size);
  for (let at = 0, i = 0; at < size; i++) at += hash("sha256", `${seed}:${i}`, "buffer").copy(out, at);
  noises.set(id, out);
  return out;
}

function tmp(t: TestContext): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yc-sync-"));
  t.after(() => {
    const open = (d: string) => {
      chmodSync(d, 0o755);
      for (const e of readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) open(path.join(d, e.name));
    };
    open(dir);
    rmSync(dir, { recursive: true, force: true });
  });
  return dir;
}

async function serve(t: TestContext, files: Record<string, Buffer>, how: { whole?: boolean; redirect?: boolean; expire?: number } = {}) {
  const seen = { bytes: 0, asks: 0, ranges: 0, redirects: 0 };
  const server = http.createServer((req, res) => {
    seen.asks++;
    let name = req.url!.slice(1);
    if (how.redirect && name.startsWith("r/")) {
      seen.redirects++;
      res.writeHead(302, { location: `/s${seen.redirects}/${name.slice(2)}` });
      return res.end();
    }
    const signed = /^s(\d+)\/(.*)$/.exec(name);
    if (signed) {
      if (how.expire !== undefined && Number(signed[1]) === 1 && seen.ranges >= how.expire) return res.writeHead(403).end();
      name = signed[2]!;
    }
    const body = files[name];
    if (body === undefined) return res.writeHead(404).end();
    const m = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range ?? "");
    if (how.whole || !m) {
      seen.bytes += body.length;
      return res.writeHead(200, { "content-length": body.length }).end(body);
    }
    const [start, end] = [Number(m[1]), Number(m[2])];
    const part = body.subarray(start, end + 1);
    seen.bytes += part.length;
    seen.ranges++;
    res.writeHead(206, { "content-range": `bytes ${start}-${end}/${body.length}`, "content-length": part.length }).end(part);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  return { url: `http://127.0.0.1:${(server.address() as { port: number }).port}`, seen };
}

function tree(root: string, version: number) {
  mkdirSync(path.join(root, "Framework/Versions/A"), { recursive: true });
  writeFileSync(path.join(root, "Framework/Versions/A/Engine"), Buffer.concat([noise("engine", 3_000_000), noise(`engine-tail-${version}`, 20_000)]));
  symlinkSync("A", path.join(root, "Framework/Versions/Current"));
  symlinkSync("Versions/Current/Engine", path.join(root, "Framework/Engine"));
  writeFileSync(path.join(root, "app.js"), `console.log("version ${version}");\n`);
  writeFileSync(path.join(root, "start"), "#!/bin/sh\nexec node app.js\n");
  chmodSync(path.join(root, "start"), 0o755);
  writeFileSync(path.join(root, `notes-${version}.txt`), noise(`notes-${version}`, 40_000));
  mkdirSync(path.join(root, "empty"));
  mkdirSync(path.join(root, "fixed"));
  writeFileSync(path.join(root, "fixed/wall.jpg"), noise("wall", 500_000));
  chmodSync(path.join(root, "fixed"), 0o555);
}

function walk(root: string, rel = ""): string[] {
  return readdirSync(path.join(root, rel)).sort().flatMap((name) => {
    const sub = rel ? `${rel}/${name}` : name;
    const st = lstatSync(path.join(root, sub));
    if (st.isSymbolicLink()) return [`${sub} -> ${readlinkSync(path.join(root, sub))}`];
    const mode = (st.mode & 0o777).toString(8);
    if (st.isDirectory()) return [`${sub}/ ${mode}`, ...walk(root, sub)];
    return [`${sub} ${mode} ${sha(readFileSync(path.join(root, sub)))}`];
  });
}

async function release(t: TestContext, version: number) {
  const dir = tmp(t);
  const app = path.join(dir, "app");
  mkdirSync(app);
  tree(app, version);
  const pack = path.join(dir, "app.ycpack");
  const bytes = await makeMap(app, pack);
  return { app, pack: readFileSync(pack), map: readMap(bytes, listed(bytes)) };
}

test("a release three versions on is rebuilt bit for bit from the first, links and modes kept, fetching only what changed", async (t) => {
  const old = await release(t, 1);
  const next = await release(t, 4);
  const { url, seen } = await serve(t, { "app.ycpack": next.pack });
  const into = path.join(tmp(t), "next");
  const result = await sync({ map: next.map, source: `${url}/app.ycpack`, seeds: [old.app], into });
  assert.equal(result.full, false);
  assert.deepEqual(walk(into), walk(next.app));
  assert.equal(result.fetched, seen.bytes, "the bytes it reports are the server's");
  assert.ok(seen.bytes > 40_000 && seen.bytes < 200_000, `fetched ${seen.bytes} of a ${next.pack.length} byte pack`);
  assert.ok(seen.asks <= 3, `${seen.asks} asks`);
});

test("it says how much it will fetch before it fetches, then how much came, up to all of it", async (t) => {
  const old = await release(t, 1);
  const next = await release(t, 2);
  const { url } = await serve(t, { "app.ycpack": next.pack });
  const said: { fetched: number; total: number }[] = [];
  const result = await sync({ map: next.map, source: `${url}/app.ycpack`, seeds: [old.app], into: path.join(tmp(t), "next"), onProgress: (p) => said.push(p) });
  assert.equal(result.full, false);
  assert.deepEqual(said[0], { fetched: 0, total: result.fetched });
  assert.ok(said.length > 1);
  for (const [i, p] of said.entries()) {
    assert.equal(p.total, result.fetched);
    if (i > 0) assert.ok(p.fetched >= said[i - 1]!.fetched);
  }
  assert.equal(said.at(-1)!.fetched, result.fetched);
});

test("a seed with a damaged file is healed from the source", async (t) => {
  const old = await release(t, 1);
  const next = await release(t, 1);
  const engine = path.join(old.app, "Framework/Versions/A/Engine");
  const bytes = readFileSync(engine);
  bytes.fill(7, 1_000_000, 1_000_100);
  writeFileSync(engine, bytes);
  const { url, seen } = await serve(t, { "app.ycpack": next.pack });
  const into = path.join(tmp(t), "next");
  const result = await sync({ map: next.map, source: `${url}/app.ycpack`, seeds: [old.app], into });
  assert.equal(result.full, false);
  assert.deepEqual(walk(into), walk(next.app));
  assert.ok(seen.bytes > 0 && seen.bytes < 600_000, `fetched ${seen.bytes}`);
});

test("a server that sends the whole file, or a seed with little in common, means full; nothing is left behind", async (t) => {
  const old = await release(t, 1);
  const next = await release(t, 2);
  const whole = await serve(t, { "app.ycpack": next.pack }, { whole: true });
  const into = path.join(tmp(t), "next");
  const r = await sync({ map: next.map, source: `${whole.url}/app.ycpack`, seeds: [old.app], into });
  assert.equal(r.full, true);
  assert.equal(r.fetched, 0);
  assert.equal(existsSync(into), false);
  const ranged = await serve(t, { "app.ycpack": next.pack });
  const none = await sync({ map: next.map, source: `${ranged.url}/app.ycpack`, seeds: [], into });
  assert.deepEqual(none, { full: true, reason: "most of it is missing", fetched: 0 });
  assert.equal(ranged.seen.asks, 0);
});

test("a redirect is followed once per sync, not once per range, and again when its address expires", async (t) => {
  const old = await release(t, 1);
  const next = await release(t, 2);
  for (const expire of [undefined, 1]) {
    const { url, seen } = await serve(t, { "app.ycpack": next.pack }, { redirect: true, expire });
    const into = path.join(tmp(t), "next");
    const result = await sync({ map: next.map, source: `${url}/r/app.ycpack`, seeds: [old.app], into });
    assert.equal(result.full, false);
    assert.deepEqual(walk(into), walk(next.app));
    assert.ok(seen.ranges >= 2, `${seen.ranges} ranges`);
    assert.equal(seen.redirects, expire === undefined ? 1 : 2);
  }
});

test("a chunk that unpacks past its size is refused, as is a map that does", async (t) => {
  const dir = tmp(t);
  const content = Buffer.from("x".repeat(1000));
  const bomb = zstdCompressSync(Buffer.alloc(50_000_000));
  const pack = Buffer.concat([bomb, Buffer.alloc(bomb.length * 2)]);
  const map: SyncMap = {
    format: 1, packed: true, size: pack.length,
    chunks: [[0, bomb.length, content.length, sha(content)]],
    entries: [{ type: "file", path: "a", mode: 0o644, size: content.length, sha256: sha(content), chunks: [0] }],
  };
  const { url } = await serve(t, { "p.ycpack": pack });
  const r = await sync({ map, source: `${url}/p.ycpack`, seeds: [], into: path.join(dir, "out") });
  assert.deepEqual(r, { full: true, reason: "a chunk does not unpack to its size", fetched: bomb.length });
  const big = zstdCompressSync(Buffer.alloc(MAX_MAP_JSON + 1, 32));
  assert.throws(() => readMap(big, listed(big)), (e) => e instanceof MapRefused && /limit/.test(e.message));
});

test("a map is read only when it is the one the release lists", async (t) => {
  const { app } = await release(t, 1);
  const bytes = await makeMap(app, path.join(tmp(t), "p"));
  assert.throws(() => readMap(bytes, { ...listed(bytes), sha256: "0".repeat(64) }), MapRefused);
  assert.throws(() => readMap(bytes, { ...listed(bytes), size: bytes.length + 1 }), MapRefused);
  const key = generateKeyPairSync("ed25519");
  const list = Buffer.from(JSON.stringify({ version: "0.1.1", releases: "https://x/v0.1.1", files: [listed(bytes, "yourcanvas-0.1.1-arm64.app.ycmap.zst")] }));
  const [file] = readReleaseList(list, signReleaseList(list, key.privateKey), [publicKeyOf(key.privateKey)]).files;
  assert.equal(readMap(bytes, file!).format, 1);
});

test("hostile paths and links are refused", () => {
  const file = (p: string) => ({ type: "file", path: p, mode: 0o644, size: 0, sha256: "0".repeat(64), chunks: [] });
  const refused = (entries: unknown[], why: RegExp) => {
    const json = zstdCompressSync(Buffer.from(JSON.stringify({ format: 1, packed: true, size: 0, chunks: [], entries })));
    assert.throws(() => readMap(json, listed(json)), (e) => e instanceof MapRefused && why.test(e.message), JSON.stringify(entries));
  };
  for (const p of ["../x", "/etc/passwd", "a/../../x", "a\0b", "a\\..\\x", "./a", "a//b", ""]) refused([file(p)], /leaves its folder/);
  refused([file("Readme"), file("README")], /twice/);
  refused([file("a/b")], /not in a folder/);
  refused([{ type: "symlink", path: "l", target: "d" }, file("l/x")], /not in a folder/);
  for (const target of ["..", "../../x", "/etc", "d/../../x", "d/s/../x", "", "a\0"]) refused([{ type: "dir", path: "d", mode: 0o755 }, { type: "symlink", path: "d/s", target }], /link in it leaves/);
  refused([{ type: "file", path: "a", mode: 0o4755, size: 0, sha256: "0".repeat(64), chunks: [] }], /not a file, a folder or a link/);
  refused([{ ...file("a"), size: 1, chunks: [0] }], /chunk it does not have/);
  const json = zstdCompressSync(Buffer.from(JSON.stringify({ format: 2, packed: true, size: 0, chunks: [], entries: [] })));
  assert.throws(() => readMap(json, listed(json)), /format/);
});

test("one plain file (an AppImage) is its own source: rebuilt from the old one by offset, zeros kept as holes", async (t) => {
  const dir = tmp(t);
  const image = (v: number) => Buffer.concat([noise("runtime", 200_000), Buffer.alloc(8_000_000), noise("squash", 2_000_000), noise(`code-${v}`, 30_000), noise("tail", 1_000_000)]);
  const oldFile = path.join(dir, "Your-Canvas-0.1.0.AppImage");
  const newFile = path.join(dir, "Your-Canvas-0.1.1.AppImage");
  writeFileSync(oldFile, image(0));
  writeFileSync(newFile, image(1));
  chmodSync(newFile, 0o755);
  const bytes = await makeMap(newFile);
  const map = readMap(bytes, listed(bytes));
  assert.equal(map.packed, false);
  const { url, seen } = await serve(t, { "Your-Canvas-0.1.1.AppImage": readFileSync(newFile) });
  const into = path.join(dir, "next");
  const result = await sync({ map, source: `${url}/Your-Canvas-0.1.1.AppImage`, seeds: [oldFile], into });
  assert.equal(result.full, false);
  const out = path.join(into, "Your-Canvas-0.1.1.AppImage");
  assert.deepEqual(readFileSync(out), readFileSync(newFile));
  assert.equal(statSync(out).mode & 0o777, 0o755);
  assert.ok(seen.bytes < 400_000, `fetched ${seen.bytes}`);
  if (process.platform === "linux") assert.ok(statSync(out).blocks * 512 < 6_000_000, "the zeros take no blocks");
});

test("a disk image with a pack is rebuilt from the image before it: its unchanged chunks taken, zeros kept as holes", async (t) => {
  const dir = tmp(t);
  const disk = (v: number) => Buffer.concat([noise(`super-${v}`, 4096), noise("libs", 3_000_000), Buffer.alloc(16_000_000), noise(`dbus-${v}`, 50_000), noise("chromium", 4_000_000), Buffer.alloc(8_000_000)]);
  const seed = path.join(dir, "engine-root-old.img");
  const built = path.join(dir, "engine-root.img");
  writeFileSync(seed, disk(0));
  writeFileSync(built, disk(1));
  const pack = path.join(dir, "engine-root.img.ycpack");
  const bytes = await makeMap(built, pack);
  const map = readMap(bytes, listed(bytes));
  assert.equal(map.packed, true);
  assert.ok(statSync(pack).size < 7_500_000, "the pack holds no zeros");
  const { url, seen } = await serve(t, { "engine-root.img.ycpack": readFileSync(pack) });
  const into = path.join(dir, ".engine-root.syncing");
  const result = await sync({ map, source: `${url}/engine-root.img.ycpack`, seeds: [seed], into });
  assert.equal(result.full, false);
  const out = path.join(into, "engine-root.img");
  assert.ok(readFileSync(out).equals(readFileSync(built)), "rebuilt bit for bit");
  assert.ok(seen.bytes < 600_000, `fetched ${seen.bytes}`);
  if (process.platform === "linux") assert.ok(statSync(out).blocks * 512 < 9_000_000, "the zeros take no blocks");
});

test("the chunking is part of the format: the same bytes cut where they always did", async (t) => {
  const file = path.join(tmp(t), "f");
  writeFileSync(file, noise("fixed", 1_000_000));
  const bytes = await makeMap(file);
  const sizes = readMap(bytes, listed(bytes)).chunks.map((c) => c[2]);
  assert.deepEqual(sizes, [26022, 40203, 70377, 66923, 77587, 77552, 72698, 45144, 20957, 71337, 76326, 75858, 90041, 17790, 36003, 68635, 66547]);
});

test("a map handed to sync directly is checked as one read from a release", async (t) => {
  const dir = tmp(t);
  const map = { format: 1, packed: true, size: 0, chunks: [], entries: [{ type: "dir", path: "../outside", mode: 0o755 }] } as SyncMap;
  await assert.rejects(sync({ map, source: "http://127.0.0.1:9/p", seeds: [], into: path.join(dir, "out") }), MapRefused);
  assert.equal(existsSync(path.join(dir, "outside")), false);
  assert.equal(existsSync(path.join(dir, "out")), false);
});
