import assert from "node:assert/strict";
import { test } from "node:test";
import type { Field, Fields } from "../src/format/types.ts";
import { hostOf, MissingValue, paragraphText, plainText, shape, toDate, toNumber, valueOfField } from "../src/format/conversions.ts";

test("numbers come out of the texts sites show", () => {
  const cases: Array<[string, number | undefined]> = [
    ["12 comments", 12], ["1,234", 1234], ["1.234", 1234], ["1,234,567 views", 1234567], ["2.5", 2.5], ["1,5", 1.5],
    ["1.2k", 1200], ["1.2K Likes", 1200], ["1,2k", 1200], ["14k", 14000], ["4,5M", 4500000], ["3 B", 3e9],
    ["-3 points", -3], ["−7", -7], ["1.234,5", 1234.5], ["12 Replies. Reply", 12], ["5 Mbps", 5], ["860", 860],
    ["[score hidden]", undefined], ["", undefined],
  ];
  for (const [text, want] of cases) assert.equal(toNumber(text), want, text);
});

const NOW = Date.parse("2026-11-20T15:30:00Z");
const nl = { now: NOW, locale: "nl-NL", timeZone: "Europe/Amsterdam" };
const en = { now: NOW, locale: "en-US", timeZone: "Europe/Amsterdam" };

test("dates with a year, a zone or a Unix time read as they are", () => {
  const cases: Array<[string, string]> = [
    ["2026-11-20T10:00:00Z", "2026-11-20T10:00:00.000Z"],
    ["2026-11-20T10:00:00.250+01:00", "2026-11-20T09:00:00.250Z"],
    ["2026-11-20T10:00", "2026-11-20T09:00:00.000Z"],
    ["2026-06-20 10:00", "2026-06-20T08:00:00.000Z"],
    ["2026-11-20", "2026-11-20"],
    ["1795190000000", "2026-11-20T15:53:20.000Z"],
    ["1795190000", "2026-11-20T15:53:20.000Z"],
  ];
  for (const [text, want] of cases) assert.equal(toDate(text, nl), want, text);
});

test("relative dates read against the time of the read, in the profile's language", () => {
  const cases: Array<[string, typeof nl, string]> = [
    ["5m", nl, "2026-11-20T15:25:00.000Z"],
    ["2h", en, "2026-11-20T13:30:00.000Z"],
    ["3u", nl, "2026-11-20T12:30:00.000Z"],
    ["3 u", nl, "2026-11-20T12:30:00.000Z"],
    ["3d", en, "2026-11-17T15:30:00.000Z"],
    ["5 minutes ago", en, "2026-11-20T15:25:00.000Z"],
    ["1 hour ago", en, "2026-11-20T14:30:00.000Z"],
    ["2 days ago", en, "2026-11-18T15:30:00.000Z"],
    ["5 min. geleden", nl, "2026-11-20T15:25:00.000Z"],
    ["2 uur geleden", nl, "2026-11-20T13:30:00.000Z"],
    ["3 dagen geleden", nl, "2026-11-17T15:30:00.000Z"],
    ["1 maand geleden", nl, "2026-10-20T14:30:00.000Z"],
    ["now", en, "2026-11-20T15:30:00.000Z"],
    ["nu", nl, "2026-11-20T15:30:00.000Z"],
  ];
  for (const [text, clock, want] of cases) assert.equal(toDate(text, clock), want, text);
});

test("today, yesterday and a time alone are local to the profile", () => {
  const cases: Array<[string, typeof nl, string]> = [
    ["Today 16:02", en, "2026-11-20T15:02:00.000Z"],
    ["Vandaag 16:02", nl, "2026-11-20T15:02:00.000Z"],
    ["gisteren 09:15", nl, "2026-11-19T08:15:00.000Z"],
    ["Yesterday at 9:15 PM", en, "2026-11-19T20:15:00.000Z"],
    ["Today", en, "2026-11-20"],
    ["gisteren", nl, "2026-11-19"],
    ["16:02", nl, "2026-11-20T15:02:00.000Z"],
    ["3:42 PM", en, "2026-11-20T14:42:00.000Z"],
    ["17:00", nl, "2026-11-19T16:00:00.000Z"],
    ["Today 16:02", { ...en, timeZone: "UTC" }, "2026-11-20T16:02:00.000Z"],
  ];
  for (const [text, clock, want] of cases) assert.equal(toDate(text, clock), want, text);
  assert.equal(toDate("Today", { ...nl, now: Date.parse("2026-11-20T23:30:00Z") }), "2026-11-21");
});

test("a local time the fall-back night shows twice is the later moment not after the read, else the earlier", () => {
  const at = (now: string) => ({ ...nl, now: Date.parse(now) });
  const cases: Array<[string, string, string]> = [
    ["2026-10-25T02:30", "2026-10-25T01:45:00Z", "2026-10-25T01:30:00.000Z"],
    ["2026-10-25T02:30", "2026-10-25T00:45:00Z", "2026-10-25T00:30:00.000Z"],
    ["2026-10-25T02:30", "2026-10-25T01:15:00Z", "2026-10-25T00:30:00.000Z"],
    ["2026-10-25T02:30", "2026-10-25T09:00:00Z", "2026-10-25T01:30:00.000Z"],
    ["2026-10-25T02:30", "2026-10-20T09:00:00Z", "2026-10-25T00:30:00.000Z"],
    ["02:30", "2026-10-25T01:45:00Z", "2026-10-25T01:30:00.000Z"],
    ["Today 02:30", "2026-10-25T01:31:00Z", "2026-10-25T01:30:00.000Z"],
    ["02:30", "2026-10-25T00:40:00Z", "2026-10-25T00:30:00.000Z"],
    ["2026-10-25T03:30", "2026-10-25T09:00:00Z", "2026-10-25T02:30:00.000Z"],
    ["2026-10-25T01:30", "2026-10-25T09:00:00Z", "2026-10-24T23:30:00.000Z"],
    ["2026-03-29T02:30", "2026-03-29T09:00:00Z", "2026-03-29T01:30:00.000Z"],
  ];
  for (const [text, now, want] of cases) assert.equal(toDate(text, at(now)), want, `${text} at ${now}`);
});

test("written dates read in the profile's language; without a year the most recent not in the future", () => {
  const cases: Array<[string, typeof nl, string]> = [
    ["vr 20 nov", nl, "2026-11-20"],
    ["Fri 20 Nov", en, "2026-11-20"],
    ["21 nov", nl, "2025-11-21"],
    ["3 mrt 2025", nl, "2025-03-03"],
    ["3 Mar 2025", en, "2025-03-03"],
    ["3 Mar 2025", nl, "2025-03-03"],
    ["20 nov. 2026", nl, "2026-11-20"],
    ["20 november 2026 16:02", nl, "2026-11-20T15:02:00.000Z"],
    ["Nov 20, 2026", en, "2026-11-20"],
    ["Nov 20th", en, "2026-11-20"],
    ["Fri, Nov 20, 2026, 3:14 PM", en, "2026-11-20T14:14:00.000Z"],
    ["Fri, 20 Nov 2026 10:00:00 GMT", en, "2026-11-20T10:00:00.000Z"],
    ["20 Nov 2026 10:00 +0200", en, "2026-11-20T08:00:00.000Z"],
    ["29 feb", nl, "2024-02-29"],
    ["20.11.2026", nl, "2026-11-20"],
    ["2026/11/20", en, "2026-11-20"],
    ["3/4/2026", nl, "2026-04-03"],
    ["3/4/2026", en, "2026-03-04"],
    ["11/20", en, "2026-11-20"],
    ["20.11.2026", nl, "2026-11-20"],
    ["2026/11/20", en, "2026-11-20"],
  ];
  for (const [text, clock, want] of cases) assert.equal(toDate(text, clock), want, `${text} (${clock.locale})`);
});

test("a weekday alone is the most recent such day not in the future, as a chat list shows the last week", () => {
  const cases: Array<[string, typeof nl, string]> = [
    ["maandag", nl, "2026-11-16"],
    ["Tuesday", en, "2026-11-17"],
    ["vr", nl, "2026-11-20"],
    ["Saturday", en, "2026-11-14"],
    ["wo 14:05", nl, "2026-11-18T13:05:00.000Z"],
    ["vr 23:30", nl, "2026-11-13T22:30:00.000Z"],
  ];
  for (const [text, clock, want] of cases) assert.equal(toDate(text, clock), want, `${text} (${clock.locale})`);
});

test("what is not a date fails, a year and month alone included", () => {
  const cases: Array<[string, typeof nl]> = [
    ["2026-11", nl], ["nov 2026", nl], ["November 2026", en], ["11/2026", en], ["2026", en], ["nov", nl],
    ["vr 20 nov", en], ["Geheim adres 12", nl], ["Ad 2026", en], ["Ad 12", en], ["morgen", nl], ["31 nov 2026", nl],
    ["25:00", nl], ["20 nov 25:00", nl], ["Today 16:61", en], ["2.5", en], ["", en], ["99999999999999999999", en], ["12", nl],
  ];
  for (const [text, clock] of cases) assert.equal(toDate(text, clock), undefined, `${text} (${clock.locale})`);
});

test("a result takes each field's first alternative with a value, its default, or fails naming the field", () => {
  const fields: Fields = {
    items: { css: "li", each: {
      id: { get: "@data-id" },
      sub: { css: ".sub", after: "r/", before: "/" },
      link: { css: "a", get: "@href", type: "url" },
      likes: { css: ".likes", type: "number", default: null },
      when: [{ css: "time", get: "@title", type: "date" }, { css: "time", get: "@datetime", type: "date" }],
      unread: { self: ".unread", get: "exists" },
    } },
  };
  const at = { url: "https://site.test/inbox/", clock: nl };
  const row = (o: Record<string, unknown>) => ({ id: ["m1"], sub: ["  r/utrecht/new "], link: ["../m/1"], likes: ["1,2k"], when: [null, "2026-11-20T10:00:00Z"], unread: [true], ...o });
  assert.deepEqual(shape(fields, { items: [[row({}), row({ likes: ["geen"], when: ["vr 20 nov", null] })]] }, at), {
    items: [
      { id: "m1", sub: "utrecht", link: "https://site.test/m/1", likes: 1200, when: "2026-11-20T10:00:00.000Z", unread: true },
      { id: "m1", sub: "utrecht", link: "https://site.test/m/1", likes: null, when: "2026-11-20", unread: true },
    ],
  });
  const broken = (o: Record<string, unknown>, closedShadowRoot?: true) => () =>
    shape(fields, { items: [[row({}), row(o)]] }, { ...at, closedShadowRoot });
  assert.throws(broken({ id: [null] }), { message: "items[1].id: the row has no data-id", reason: "missing-value" });
  assert.throws(broken({ sub: ["utrecht"] }), { message: 'items[1].sub: the text has no "r/"' });
  assert.throws(broken({ when: [null, "morgen"] }), { message: "items[1].when: nothing matches time, or it has no title" });
  assert.throws(broken({ link: [null] }), { message: "items[1].link: nothing matches a, or it has no href" });
  assert.throws(broken({ when: ["Geheim adres 12", "Geheim adres 12"], likes: ["Geheim"] }), (error: Error) => !error.message.includes("Geheim"));
  assert.throws(broken({ id: [null] }, true), {
    message: "items[1].id: the row has no data-id; the page holds a closed shadow root, which no reader can look into",
    reason: "closed-shadow-root",
  });
});

test("markup is read as plain text in paragraphs, and host as an address's host name, in a signed-in read too", () => {
  const fields: Fields = {
    text: { get: "@data-cachedhtml", type: "markup", default: "" },
    host: { get: "@data-url", type: "host", default: null },
  };
  const at = { url: "https://old.reddit.test/r/utrecht/", clock: nl };
  const html = `<div class="md"><p>Wie weet <a href="javascript:alert(1)">een</a> fietsenmaker?</p><p>Liefst <b>centrum</b>.<br>Dank!</p><script>steal()</script><img src=x onerror=alert(2)></div>`;
  assert.deepEqual(shape(fields, { text: [html], host: ["https://www.NU.nl/a/1"] }, at), { text: "Wie weet een fietsenmaker?\n\nLiefst centrum.\nDank!", host: "nu.nl" });
  assert.deepEqual(shape(fields, { text: [null], host: ["/r/utrecht/comments/1"] }, at), { text: "", host: "old.reddit.test" }, "relative against the page");
  assert.deepEqual(shape(fields, { text: [""], host: ["javascript:alert(1)"] }, at), { text: "", host: null });
  assert.equal(hostOf("  ", "https://old.reddit.test/"), undefined, "a blank address is none, not the page's own");
});

test("plain text and paragraphs from hostile markup: only what a person reads is left", () => {
  const hostile = `Eerste <a href="javascript:alert(1)">link</a>.<p>Tweede <i>alinea</i>,<br>regel.<script>steal()</script>` +
    `<img src="https://t.test/x.gif" onerror="alert(2)"><style>*{display:none}</style><p><b><i><u>Diep</u> genest</i></b> ` +
    `&lt;b&gt;tekst&lt;/b&gt; &#x27;q&#x27;<iframe src="https://x.test">binnen</iframe><svg onload="alert(3)"><text>s</text></svg>` +
    `<!-- <b>verborgen</b> --><p><script>ongesloten`;
  assert.equal(paragraphText(hostile), "Eerste link.\n\nTweede alinea,\nregel.\n\nDiep genest <b>tekst</b> 'q'", "written as text, a tag stays text");
  assert.equal(plainText(hostile), "Eerste link. Tweede alinea, regel. Diep genest <b>tekst</b> 'q'");
  assert.equal(paragraphText("  <p></p><p> </p>één<br><br><br><br>twee "), "één\n\ntwee", "no run of empty lines, nothing around");
  assert.equal(paragraphText(`Zie <a title="a > b" href='https://x.test/?q=>'>dit</a><p class=">">en <br data-x="<p>">dat`), "Zie dit\n\nen\ndat",
    "a > inside an attribute's quotes ends no tag, so nothing of an attribute leaks");
  assert.equal(paragraphText(`Lees <a href=https://x.test/O'Reilly title=x>het boek</a> nu`), "Lees het boek nu", "a quote in an unquoted value is a character");
  assert.equal(paragraphText(`<a href=/search?q=O'Reilly&tag='books>Lees</a> <b x=>y</b>`), "Lees y", "and so is an = in one");
  const unquoted = `<a ${"x=y'z ".repeat(5000)}`;
  const from = performance.now();
  assert.equal(paragraphText(unquoted), unquoted.trim(), "a tag of unquoted values that never ends stays text");
  assert.ok(performance.now() - from < 500, "and is read without long backtracking");
  const long = `<a ${'x="1" '.repeat(5000)}`;
  const at = performance.now();
  assert.equal(paragraphText(long), long.trim(), "a tag that never ends stays text");
  assert.ok(performance.now() - at < 500, "and is read without long backtracking");
});

test("an account field gives the account's name from what the page shows: the text between after and before, trimmed", () => {
  const at = { url: "https://example.test/", clock: en };
  const gmail: Field = { page: "a[href^='https://accounts.google.com/SignOutOptions']", get: "@aria-label", after: "(", before: ")" };
  const x: Field = { page: "nav a[href^='/']", get: "@href", after: "/" };
  assert.equal(valueOfField(gmail, ["Google Account: Anna Jansen  \n(anna.jansen@gmail.com)"], at, "account"), "anna.jansen@gmail.com");
  assert.equal(valueOfField(x, ["/anna_jansen"], at, "account"), "anna_jansen");
  assert.equal(valueOfField({ page: "#header span.user > a" }, ["  anna-jansen "], at, "account"), "anna-jansen");
  assert.throws(() => valueOfField(gmail, ["Google Account: Anna Jansen"], at, "account"), (e) => e instanceof MissingValue && e.message === 'account: the text has no "("' && e.reason === "missing-value");
  assert.throws(() => valueOfField(gmail, [null], at, "account"), (e) => e instanceof MissingValue && /^account: nothing on the page matches .*, or it has no aria-label$/.test(e.message));
  assert.throws(() => valueOfField(gmail, [undefined], { ...at, closedShadowRoot: true }, "account"), (e) => e instanceof MissingValue && e.reason === "closed-shadow-root");
});
