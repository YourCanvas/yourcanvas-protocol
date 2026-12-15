import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import { FormatError, loadPackage } from "../src/format/load.ts";
import { narrowSuffix, publicSuffixLabels } from "../src/format/public-suffix.ts";
import { isAddress, isOrigin, withSettings } from "../src/format/templates.ts";

const webmail = path.join(import.meta.dirname, "fixtures/catalogue/webmail");

test("the public suffix of a host, by the Public Suffix List", () => {
  for (const [host, n] of [
    ["cdn.whatsapp.net", 1], ["foo.co.uk", 2], ["a.b.c.test", 1], ["www.ck", 1], ["a.b.ck", 2],
    ["a.github.io", 2], ["x.kawasaki.jp", 3], ["city.kawasaki.jp", 2],
  ] as const) assert.equal(publicSuffixLabels(host), n, host);
});

test("a pattern's suffix is narrow only at least two labels past its public suffix, never an IP address", () => {
  for (const suffix of ["cdn.whatsapp.net", "media.example.co.uk", "a.example.test", "cdn.foo.github.io"]) assert.equal(narrowSuffix(suffix), true, suffix);
  for (const suffix of ["whatsapp.net", "foo.co.uk", "co.uk", "foo.github.io", "example.test", "2.3.4", "10.0.0.1", "a.b.ck"]) assert.equal(narrowSuffix(suffix), false, suffix);
});

function edited(t: TestContext, edit: (source: any) => void): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), "yce-pattern-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync(webmail, dir, { recursive: true });
  const file = path.join(dir, "source.json");
  const source = JSON.parse(readFileSync(file, "utf8"));
  edit(source);
  writeFileSync(file, JSON.stringify(source));
  return dir;
}

const rule = (t: TestContext, edit: (source: any) => void) => {
  try {
    loadPackage(edited(t, edit));
  } catch (error) {
    if (error instanceof FormatError) return error.rule;
    throw error;
  }
  return "accepted";
};

test("a narrow pattern stands in origins and loginOrigins, and nowhere else", (t) => {
  assert.equal(rule(t, (s) => s.origins.push("https://*.cdn.whatsapp.net")), "accepted");
  assert.equal(rule(t, (s) => (s.loginOrigins = ["https://*.cdn.whatsapp.net"])), "accepted");
  assert.equal(rule(t, (s) => s.operationOrigins.push("https://*.cdn.whatsapp.net")), "schema");
  assert.equal(rule(t, (s) => s.requests.push({ method: "POST", origin: "https://*.cdn.whatsapp.net", path: "/x" })), "schema");
  assert.equal(rule(t, (s) => (s.sockets = [{ origin: "wss://*.cdn.whatsapp.net", path: "/ws" }])), "schema");
  assert.equal(rule(t, (s) => ((s.origins = ["https://*.cdn.whatsapp.net"]), (s.login.url = "https://*.cdn.whatsapp.net/login"))), "login-url-on-origins");
  assert.equal(rule(t, (s) => s.origins.push("https://*.net")), "schema", "a suffix of one label");
  for (const wide of ["https://*.whatsapp.net", "https://*.foo.co.uk", "https://*.10.0.0.1"]) {
    assert.equal(rule(t, (s) => s.origins.push(wide)), "narrow-pattern", wide);
    assert.equal(rule(t, (s) => (s.loginOrigins = [wide])), "narrow-pattern", wide);
  }
  for (const odd of ["https://*.*.cdn.whatsapp.net", "https://a*.cdn.whatsapp.net", "http://*.cdn.whatsapp.net", "https://*.cdn.whatsapp.net:8443", "https://*.cdn.whatsapp.net/"]) {
    assert.equal(rule(t, (s) => s.origins.push(odd)), "schema", odd);
  }
});

test("a setting's value is never a pattern: a url or address setting refuses a *", () => {
  assert.equal(isOrigin("https://*.cdn.whatsapp.net"), false);
  assert.equal(isAddress("https://*.cdn.whatsapp.net/feed"), false);
  assert.equal(isOrigin("https://media.cdn.whatsapp.net"), true);
  const pkg = loadPackage(webmail);
  assert.match(pkg.settingsProblem({ server: "https://*.example.test" }) ?? "", /whole origin/);
  assert.throws(() => withSettings(pkg.source as Parameters<typeof withSettings>[0], { server: "https://*.example.test" }), /not a whole origin/);
});
