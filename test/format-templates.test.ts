import assert from "node:assert/strict";
import { test } from "node:test";
import { address, fillSelector } from "../src/format/templates.ts";

const origins = ["http://127.0.0.1:8080"];
const settings = { server: "http://127.0.0.1:8080" };

test("a whole-origin setting goes into an address as it is", () => {
  assert.equal(address({ goto: "{settings.server}/inbox" }, { settings }, origins), "http://127.0.0.1:8080/inbox");
});

test("a whole-origin setting that is not a whole origin is refused", () => {
  for (const server of ["http://127.0.0.1:8080/inbox", "javascript:alert(1)", "127.0.0.1", "https://mail.example.test.", "http://mail.example.test.:8080"]) {
    assert.throws(() => address({ goto: "{settings.server}/inbox" }, { settings: { server } }, origins), /not a whole origin/);
  }
});

test("every other template is URL-encoded as a part of the address", () => {
  const input = { id: "a/b?c#d e", q: "x&y=z" };
  assert.equal(
    address({ goto: "/message/{input.id}", query: { q: "{input.q}" } }, { input }, origins),
    "http://127.0.0.1:8080/message/a%2Fb%3Fc%23d%20e?q=x%26y%3Dz",
  );
});

test("an address may have a # part; a value in it is encoded, so it cannot add another", () => {
  const step = { goto: "/mail/u/0/#all/{input.id}", query: { q: "{input.q}" } };
  assert.equal(address(step, { input: { id: "18c2f#x/y", q: "1" } }, origins), "http://127.0.0.1:8080/mail/u/0/?q=1#all/18c2f%23x%2Fy");
  assert.equal(address({ goto: "{settings.server}#inbox" }, { settings }, origins), "http://127.0.0.1:8080/#inbox");
});

test("a relative address resolves against the first operation origin", () => {
  assert.equal(address({ goto: "/inbox" }, {}, ["https://mail.example.test", "https://other.example.test"]), "https://mail.example.test/inbox");
});

test("of a list of addresses, the first with a value for every part is taken", () => {
  const goto = ["/message/{input.id}", "/inbox"];
  assert.equal(address({ goto }, { input: { id: "m-1" } }, origins), "http://127.0.0.1:8080/message/m-1");
  for (const id of [undefined, null, ""]) assert.equal(address({ goto }, { input: { id } }, origins), "http://127.0.0.1:8080/inbox");
});

test("a query entry with when is added only when its path is true", () => {
  const step = { goto: "/inbox", query: { unread: { when: "input.unreadOnly", value: "1" } } };
  assert.equal(address(step, { input: { unreadOnly: true } }, origins), "http://127.0.0.1:8080/inbox?unread=1");
  assert.equal(address(step, { input: {} }, origins), "http://127.0.0.1:8080/inbox");
});

test("a value is looked up through own properties only", () => {
  assert.equal(address({ goto: ["/x/{input.constructor}", "/inbox"] }, { input: {} }, origins), "http://127.0.0.1:8080/inbox");
});

test("{input.x} in a selector is escaped as a CSS value, so it cannot change the selector", () => {
  assert.equal(fillSelector("li[data-id='{input.id}']", { input: { id: "m-1001" } }), "li[data-id='m-1001']");
  assert.equal(fillSelector("li[data-id='{input.id}'] .subject", { input: { id: "x'] , body" } }), "li[data-id='x\\'\\]\\ \\,\\ body'] .subject");
  assert.equal(fillSelector('[title="{input.q}"]', { input: { q: 'a"b\\c\n' } }), '[title="a\\"b\\\\c\\a "]');
  assert.equal(fillSelector("#m{input.n}", { input: { n: 12 } }), "#m\\31 2");
  assert.equal(fillSelector("li.message", {}), "li.message");
  assert.throws(() => fillSelector("li[data-id='{input.id}']", { input: {} }), /\{input\.id\} has no value/);
});
