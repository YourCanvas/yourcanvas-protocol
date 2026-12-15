import assert from "node:assert/strict";
import { test } from "node:test";
import { displayApproval, displayStandingGrant, isUrlHost } from "../src/approval.ts";

const bytes = (text: string) => new TextEncoder().encode(text);
// sha256('{"body":"Hoi","subject":"Vrijdag","to":"anna@mail.test"}'), computed with `shasum -a 256`.
const INPUT = '{"body":"Hoi","subject":"Vrijdag","to":"anna@mail.test"}';
const INPUT_SHA = "0c53ed4888cba9887e7a842151ee3e0fbf66cf48cbc7538b59126a7a384804e5";
const fields = (inputSha256: string) =>
  `{"account":{"id":"a-1","name":"anna@mail.test","source":"webmail"},"digest":"d1","engine":"e-1","expiresAt":"2026-11-21T09:15:00.000Z","inputSha256":"${inputSha256}","nonce":"n-1","operation":"mail.send"}`;

test("the display shows the fields and the input decoded from the bytes it is given", async () => {
  const shown = await displayApproval(bytes(fields(INPUT_SHA)), bytes(INPUT));
  assert.deepEqual(shown, {
    ok: true,
    fields: {
      account: { id: "a-1", name: "anna@mail.test", source: "webmail" }, digest: "d1", engine: "e-1",
      expiresAt: "2026-11-21T09:15:00.000Z", inputSha256: INPUT_SHA, nonce: "n-1", operation: "mail.send",
    },
    input: { body: "Hoi", subject: "Vrijdag", to: "anna@mail.test" },
  });
});

test("an input whose SHA-256 is not the one in the fields is refused", async () => {
  const shown = await displayApproval(bytes(fields(INPUT_SHA)), bytes(INPUT.replace("anna", "mallory")));
  assert.equal(shown.ok, false);
  assert.match((shown as { reason: string }).reason, /input/i);
});

test("fields or input that are not canonical JSON are refused", async () => {
  const spaced = INPUT.replace(",", ", ");
  const spacedSha = "0".repeat(64);
  assert.equal((await displayApproval(bytes(fields(INPUT_SHA)), bytes(spaced))).ok, false);
  assert.equal((await displayApproval(bytes(fields(spacedSha).replace(",", ", ")), bytes(INPUT))).ok, false);
  assert.equal((await displayApproval(bytes("not json"), bytes(INPUT))).ok, false);
});

test("fields without an input digest, an input that is no object, and bytes that are not UTF-8 are refused", async () => {
  assert.equal((await displayApproval(bytes('{"digest":"d1"}'), bytes(INPUT))).ok, false);
  assert.equal((await displayApproval(bytes("[1]"), bytes(INPUT))).ok, false);
  const list = "[1,2]";
  assert.equal((await displayApproval(bytes(fields("ed0a4ffa1b1e2c8a7c2f3c2a8f0c1d8b1c1b3b0c5a7f2a2d1c5e5b6f2d3e1a0b")), bytes(list))).ok, false);
  assert.equal((await displayApproval(bytes(fields(INPUT_SHA)), Uint8Array.of(0x7b, 0xff, 0x7d))).ok, false);
});

test("an MCP server's fields name its host: without one they are refused", async () => {
  const mcp = (host: string) =>
    `{"account":{"id":"m-1","name":"Issues","source":"mcp:m-1"},"digest":"d1","engine":"e-1","expiresAt":"2026-11-21T09:15:00.000Z",${host}"inputSha256":"${INPUT_SHA}","nonce":"n-1","operation":"create_issue"}`;
  const shown = await displayApproval(bytes(mcp('"host":"mcp.issues.example:8443",')), bytes(INPUT));
  assert.equal(shown.ok, true);
  assert.equal((shown as { fields: { host?: string } }).fields.host, "mcp.issues.example:8443");
  for (const host of ["", '"host":"",', '"host":7,']) {
    const refused = await displayApproval(bytes(mcp(host)), bytes(INPUT));
    assert.equal(refused.ok, false, host);
    assert.match((refused as { reason: string }).reason, /host/);
  }
});

test("an MCP server's host is the URL's host exactly: anything else is refused, so the card always names a destination", async () => {
  const mcp = (host: string) =>
    `{"account":{"id":"m-1","name":"Issues","source":"mcp:m-1"},"digest":"d1","engine":"e-1","expiresAt":"2026-11-21T09:15:00.000Z","host":${JSON.stringify(host)},"inputSha256":"${INPUT_SHA}","nonce":"n-1","operation":"create_issue"}`;
  assert.equal(new URL("https://MCP.Example:443/mcp").host, "mcp.example");
  for (const host of ["mcp.example", "mcp.example:8443", "[::1]:8080", "192.168.1.20:3000", "xn--bcher-kva.example", new URL("http://[::1]:8080/").host]) {
    assert.equal(isUrlHost(host), true, host);
    assert.equal((await displayApproval(bytes(mcp(host)), bytes(INPUT))).ok, true, host);
  }
  for (const host of ["   ", "\n", "\t", " mcp.example", "mcp.example ", "mcp\n.example", "mcp.exa\u0000mple", "MCP.EXAMPLE", "mcp.example/x", "me@mcp.example",
    "::1", "[::1]:", "mcp.example:", "mcp.example:99999", "bücher.example", "mcp.example?x", "mcp.example#x", "mcp.example‮"]) {
    assert.equal(isUrlHost(host), false, JSON.stringify(host));
    const refused = await displayApproval(bytes(mcp(host)), bytes(INPUT));
    assert.equal(refused.ok, false, JSON.stringify(host));
    assert.match((refused as { reason: string }).reason, /host/);
  }
});

const GRANT = '{"account":{"id":"a-1","name":"anna@mail.test","source":"webmail"},"digest":"d1","engine":"e-1","grantedAt":"2026-12-07T09:00:00.000Z","kind":"standing","mode":"free","operation":"mail.archive"}';

test("a standing grant shows its fields, decoded from the bytes the device signs", () => {
  assert.deepEqual(displayStandingGrant(bytes(GRANT)), {
    ok: true,
    fields: {
      account: { id: "a-1", name: "anna@mail.test", source: "webmail" }, digest: "d1", engine: "e-1",
      grantedAt: "2026-12-07T09:00:00.000Z", kind: "standing", mode: "free", operation: "mail.archive",
    },
  });
});

test("a grant's bytes are never an approval's, nor the other way round", async () => {
  assert.equal((await displayApproval(bytes(GRANT), bytes(INPUT))).ok, false);
  assert.equal(displayStandingGrant(bytes(fields(INPUT_SHA))).ok, false);
});

test("a grant that is not exactly a standing grant's fields, or not canonical, is refused", () => {
  const edit = (change: (g: Record<string, any>) => void) => {
    const g = JSON.parse(GRANT);
    change(g);
    const sorted = (v: any): any => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
    return bytes(JSON.stringify(sorted(g)));
  };
  for (const change of [
    (g: any) => (g.kind = "approval"), (g: any) => (g.mode = "ask"), (g: any) => delete g.engine, (g: any) => (g.digest = ""),
    (g: any) => (g.nonce = "n-1"), (g: any) => (g.inputSha256 = INPUT_SHA), (g: any) => (g.expiresAt = g.grantedAt),
    (g: any) => (g.grantedAt = "today"), (g: any) => (g.account.extra = "x"), (g: any) => delete g.account.name, (g: any) => (g.account = "a-1"),
    (g: any) => (g.operation = 7),
  ]) {
    const shown = displayStandingGrant(edit(change));
    assert.equal(shown.ok, false, String(change));
  }
  assert.equal(displayStandingGrant(bytes(GRANT.replace(",", ", "))).ok, false);
  assert.equal(displayStandingGrant(bytes("[1]")).ok, false);
  assert.equal(displayStandingGrant(Uint8Array.of(0x7b, 0xff, 0x7d)).ok, false);
});

test("a tool of an MCP server is never granted here", () => {
  const shown = displayStandingGrant(bytes(GRANT.replace('"source":"webmail"', '"source":"mcp:m-1"')));
  assert.equal(shown.ok, false);
  assert.match((shown as { reason: string }).reason, /MCP/);
});
