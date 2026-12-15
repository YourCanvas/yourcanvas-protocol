import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { test } from "node:test";
import { allowsMacTeamChange, signMacTeamTransition, compareVersions, latestReleases, ListRefused, publicKeyOf, readReleaseList, RELEASE_KEYS, signReleaseList } from "../src/release.ts";


const release = generateKeyPairSync("ed25519");
const stranger = generateKeyPairSync("ed25519");
const KEYS = [publicKeyOf(release.privateKey)];
const FILE = { name: "engine-root-0.0.12-arm64.img.zst", size: 351063976, sha256: "a".repeat(64) };
const list = (value: unknown) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const LIST = list({ version: "0.0.12", releases: "https://github.com/o/r/releases/download/v0.0.12", repos: {}, files: [FILE] });

test("a list signed by the release key is read; its other fields are left", () => {
  assert.deepEqual(readReleaseList(LIST, signReleaseList(LIST, release.privateKey), KEYS), {
    version: "0.0.12", releases: "https://github.com/o/r/releases/download/v0.0.12", addresses: ["https://github.com/o/r/releases/download/v0.0.12"], files: [FILE], urgent: false,
  });
});

test("a list marked urgent says so; a mark that is not true is refused", () => {
  const bytes = list({ version: "0.0.13", releases: "https://x/v0.0.13", urgent: true, files: [FILE] });
  assert.equal(readReleaseList(bytes, signReleaseList(bytes, release.privateKey), KEYS).urgent, true);
  for (const urgent of [false, "yes", 1, null]) {
    const wrong = list({ version: "0.0.13", releases: "https://x/v0.0.13", urgent, files: [FILE] });
    assert.throws(() => readReleaseList(wrong, signReleaseList(wrong, release.privateKey), KEYS), (e) => e instanceof ListRefused && /urgent/.test(e.message), String(urgent));
  }
});

test("a list naming the website's folder and GitHub's release as the fallback gives both addresses, the website's first", () => {
  const bytes = list({ version: "0.0.14", releases: "https://yourcanvas.ai/releases/v0.0.14", fallback: "https://github.com/o/r/releases/download/v0.0.14", files: [FILE] });
  const read = readReleaseList(bytes, signReleaseList(bytes, release.privateKey), KEYS);
  assert.equal(read.releases, "https://yourcanvas.ai/releases/v0.0.14");
  assert.deepEqual(read.addresses, ["https://yourcanvas.ai/releases/v0.0.14", "https://github.com/o/r/releases/download/v0.0.14"]);
});

test("a list signed by another key, changed after signing or with a bad signature is refused", () => {
  const refused = (bytes: Buffer, sig: Buffer, why: RegExp) => assert.throws(() => readReleaseList(bytes, sig, KEYS), (e) => e instanceof ListRefused && why.test(e.message));
  refused(LIST, signReleaseList(LIST, stranger.privateKey), /not signed by the release key/);
  refused(Buffer.from(LIST.toString().replace("0.0.12\"", "0.0.13\"")), signReleaseList(LIST, release.privateKey), /not signed/);
  refused(LIST, Buffer.from("not base64!\n"), /not signed/);
  refused(LIST, Buffer.alloc(2048, 65), /not signed/);
  assert.throws(() => readReleaseList(LIST, signReleaseList(LIST, release.privateKey)), ListRefused, "the pinned key is not a test key");
});

test("a list signed by the current key or by its reserve is read; a third key is refused", () => {
  const current = generateKeyPairSync("ed25519");
  const reserve = generateKeyPairSync("ed25519");
  const keys = [publicKeyOf(current.privateKey), publicKeyOf(reserve.privateKey)];
  for (const key of [current, reserve]) assert.equal(readReleaseList(LIST, signReleaseList(LIST, key.privateKey), keys).version, "0.0.12");
  assert.throws(() => readReleaseList(LIST, signReleaseList(LIST, stranger.privateKey), keys), (e) => e instanceof ListRefused && /not signed/.test(e.message));
});

test("the release keys are two, the current one and its reserve, each an Ed25519 public key", () => {
  assert.equal(RELEASE_KEYS.length, 2);
  assert.equal(new Set(RELEASE_KEYS).size, 2);
  for (const key of RELEASE_KEYS) assert.equal(Buffer.from(key, "base64url").length, 32, key);
  assert.equal(RELEASE_KEYS[0], "5kq2hLGe-wrhMrTyUUppE_LCbS2g2E9x1qzfi0gObH4", "the key the workflow signs with now comes first");
});

test("a signed list of the wrong shape is refused", () => {
  for (const [value, why] of [
    [{ version: "12", releases: "https://x", files: [] }, /version/],
    [{ version: "0.0.12", releases: "file:///etc", files: [] }, /address/],
    [{ version: "0.0.12", releases: "https://x", fallback: "file:///etc", files: [] }, /fallback address/],
    [{ version: "0.0.12", releases: "https://x", fallback: ["https://y"], files: [] }, /fallback address/],
    [{ version: "0.0.12", releases: "https://x", files: [{ ...FILE, name: "../x" }] }, /file in it/],
    [{ version: "0.0.12", releases: "https://x", files: [{ ...FILE, size: 0 }] }, /file in it/],
    [{ version: "0.0.12", releases: "https://x", files: [FILE, FILE] }, /twice/],
  ] as const) {
    const bytes = list(value);
    assert.throws(() => readReleaseList(bytes, signReleaseList(bytes, release.privateKey), KEYS), (e) => e instanceof ListRefused && why.test(e.message));
  }
});

test("versions in order: numbers, not text; a pre-release before its release", () => {
  assert.ok(compareVersions("0.0.12", "0.0.11") > 0);
  assert.ok(compareVersions("0.0.9", "0.0.10") < 0);
  assert.ok(compareVersions("1.0.0", "0.99.99") > 0);
  assert.equal(compareVersions("0.0.12", "0.0.12"), 0);
  assert.ok(compareVersions("0.0.12-rc.1", "0.0.12") < 0);
  assert.ok(compareVersions("0.0.0-trial.10", "0.0.0-trial.9") > 0);
});

test("the newest release's address, from a release's of GitHub's shape or a folder of the website", () => {
  assert.equal(latestReleases("https://github.com/YourCanvas/yourcanvas/releases/download/v0.0.11"), "https://github.com/YourCanvas/yourcanvas/releases/latest/download");
  assert.equal(latestReleases("http://127.0.0.1:9/releases/download/v0.0.900"), "http://127.0.0.1:9/releases/latest/download");
  assert.equal(latestReleases("https://yourcanvas.ai/releases/v0.0.14"), "https://yourcanvas.ai/releases/latest");
  assert.equal(latestReleases("http://127.0.0.1:9/v0.0.0-trial.3"), "http://127.0.0.1:9/latest");
  assert.equal(latestReleases("http://127.0.0.1:9/releases/0.0.11"), undefined);
});

test("Mac publisher changes need independent approval for this app, direction and release window", () => {
  const fields = { fromTeam: "A1B2C3D4E5", toTeam: "F6G7H8J9K0", bundleId: "ai.yourcanvas.client", minVersion: "0.1.1", notAfter: "2030-01-01T00:00:00.000Z" };
  const { fromTeam, toTeam } = fields;
  const offline = [publicKeyOf(stranger.privateKey)];
  const grant = { ...fields, signature: signMacTeamTransition(fields, stranger.privateKey) };
  const parse = (macTeamTransition: unknown, version = "0.1.1") => {
    const bytes = list({ version, releases: "https://example.org", files: [FILE], macTeamTransition });
    return readReleaseList(bytes, signReleaseList(bytes, release.privateKey), KEYS);
  };
  const end = Date.parse(fields.notAfter);
  const approved = (value: unknown, version?: string) => allowsMacTeamChange(parse(value, version), fromTeam, toTeam, end - 1, offline);
  assert.ok(approved(grant));
  assert.ok(approved(grant, "0.1.9"));
  assert.equal(approved(grant, "0.1.0"), false);
  assert.equal(approved(undefined), false);
  assert.equal(approved({ ...grant, signature: signMacTeamTransition(fields, release.privateKey) }), false);
  assert.equal(approved({ ...grant, minVersion: "0.1.0" }), false);
  assert.equal(allowsMacTeamChange(parse(grant), fromTeam, toTeam, end, offline), false);
  assert.equal(allowsMacTeamChange(parse(grant), toTeam, fromTeam, end - 1, offline), false);
  assert.equal(allowsMacTeamChange(parse(grant), fromTeam, toTeam, end - 1), false);
  for (const bad of [null, [], { ...grant, extra: true }, { ...grant, fromTeam: toTeam }, { ...grant, toTeam: "" },
    { ...grant, notAfter: "2030-02-31T00:00:00.000Z" }, { ...grant, signature: "" }, { ...grant, minVersion: "next" }]) {
    assert.throws(() => parse(bad), ListRefused);
  }
});
