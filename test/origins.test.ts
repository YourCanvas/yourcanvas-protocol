import assert from "node:assert/strict";
import { test } from "node:test";
import { onList } from "../src/format/origins.ts";

test("an entry stands for exactly its own address, not its site", () => {
  const list = ["https://mail.google.com"];
  assert.equal(onList(list, "https://mail.google.com"), true);
  assert.equal(onList(list, "https://mail.google.com/mail/u/0/"), true, "the origin of a whole address");
  assert.equal(onList(list, "https://mail.google.com:443"), true, "the default port is the same address");
  assert.equal(onList(list, "https://accounts.google.com"), false, "another host of the same site");
  assert.equal(onList(list, "https://google.com"), false);
  assert.equal(onList(list, "https://drive.google.com"), false);
  assert.equal(onList(list, "https://a.mail.google.com"), false, "a host under it");
  assert.equal(onList(list, "http://mail.google.com"), false, "plain http");
  assert.equal(onList(list, "https://mail.google.com:8443"), false, "another port");
});

test("an address with a port, an IP address or plain http is exact too", () => {
  assert.equal(onList(["http://10.0.0.5:8080"], "http://10.0.0.5:8080"), true);
  assert.equal(onList(["http://10.0.0.5:8080"], "http://10.0.0.5:8081"), false);
  assert.equal(onList(["https://10.0.0.5"], "https://10.0.0.6"), false);
  assert.equal(onList(["https://[::1]:8443"], "https://[::1]:8443"), true);
});

test("what is not an address, a host that ends in a dot, and an address without an origin are on no list", () => {
  assert.equal(onList(["https://mail.google.com"], "nonsense"), false);
  assert.equal(onList(["nonsense"], "https://mail.google.com"), false);
  assert.equal(onList(["https://mail.google.com."], "https://mail.google.com."), false);
  assert.equal(onList(["https://mail.google.com"], "https://mail.google.com."), false);
  assert.equal(onList(["data:text/plain,x"], "data:text/plain,x"), false);
});

test("a narrow pattern holds exactly one https label under its suffix, on the default port", () => {
  const list = ["https://*.cdn.whatsapp.net"];
  assert.equal(onList(list, "https://media-ams2-1.cdn.whatsapp.net"), true);
  assert.equal(onList(list, "https://media-ams4-1.cdn.whatsapp.net/v/t62.36144-24/x_n.enc"), true, "the origin of a whole address");
  assert.equal(onList(list, "https://media-ams2-1.cdn.whatsapp.net:443"), true, "the default port is the same address");
  assert.equal(onList(list, "https://cdn.whatsapp.net"), false, "the bare suffix");
  assert.equal(onList(list, "https://a.b.cdn.whatsapp.net"), false, "a label never holds a dot");
  assert.equal(onList(list, "https://media.cdn.whatsapp.net:8443"), false, "another port");
  assert.equal(onList(list, "http://media.cdn.whatsapp.net"), false, "plain http");
  assert.equal(onList(list, "wss://media.cdn.whatsapp.net"), false);
  assert.equal(onList(list, "https://mediacdn.whatsapp.net"), false, "a host that only ends in the suffix's text");
  assert.equal(onList(list, "https://media.cdn.whatsapp.net.evil.test"), false);
  assert.equal(onList(list, "https://*.cdn.whatsapp.net"), false, "a host with a * is on no list, also its own pattern's");
  assert.equal(onList(["https://*.cdn.whatsapp.net"], "https://media.cdn.whatsapp.net."), false);
  assert.equal(onList(["http://*.cdn.whatsapp.net", "https://*.cdn.whatsapp.net:8443"], "http://media.cdn.whatsapp.net"), false, "only https://*.<suffix> is a pattern");
  assert.equal(onList(["https://*.cdn.whatsapp.net"], "https://xn--b-zfa.cdn.whatsapp.net"), true, "a label in punycode");
});
