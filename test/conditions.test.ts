import assert from "node:assert/strict";
import { test } from "node:test";
import { conditionWords, conditionWrong, MAX_DEPTH, MAX_LEAVES, meets, TESTS, type Condition } from "../src/widget/values.ts";

const NOW = Date.parse("2026-12-01T22:30:00Z");
const AT = { now: NOW, timeZone: "Europe/Amsterdam" };
const post = { title: "Investigating: Label creation is slow", score: 612, tags: ["API", "labels"], at: "2026-12-01T23:30:00Z", region: "zuid" };

test("each test says whether the item's field meets it", () => {
  const yes: Condition[] = [
    { field: "region", equals: "zuid" },
    { field: "region", in: ["zuid", "heel Nederland"] },
    { field: "score", above: 100 }, { field: "score", below: 1000 },
    { field: "title", contains: "LABEL" }, { field: "tags", contains: "api" },
    { field: "title", matches: "^(Investigating|Identified)" }, { field: "title", matches: "^investigating", flags: "i" },
    { field: "at", after: "now" }, { field: "at", before: "now", days: 1 },
    { field: "at", day: "tomorrow" }, { field: "at", weekday: ["wed"] },
  ];
  for (const c of yes) assert.equal(meets(post, c, AT), true, JSON.stringify(c));
  const no: Condition[] = [
    { field: "region", equals: "Zuid" }, { field: "region", in: ["noord"] }, { field: "score", above: 612 },
    { field: "title", matches: "^investigating" }, { field: "title", matches: "\\bslo\\b" },
    { field: "at", before: "now" }, { field: "at", day: "today" }, { field: "at", weekday: ["tue"] },
    { field: "missing", above: 0 }, { field: "missing", after: "now" }, { field: "region", weekday: ["wed"] },
  ];
  for (const c of no) assert.equal(meets(post, c, AT), false, JSON.stringify(c));
  assert.equal(meets(post, { field: "at", day: "today" }, { now: NOW, timeZone: "UTC" }), true);
  assert.equal(meets(post, { field: "at", weekday: ["tue"] }, { now: NOW, timeZone: "UTC" }), true);
  assert.equal(meets(612, { above: 600 }, AT), true);
});

test("a date without a time is that day wherever the person is: New York sees the same day as Amsterdam", () => {
  const holiday = { start: "2026-12-02", note: "2026-12-02 " };
  for (const timeZone of ["Europe/Amsterdam", "America/New_York", "Pacific/Auckland", "UTC"]) {
    const when = { now: Date.parse("2026-12-01T15:00:00Z"), timeZone };
    const today = timeZone === "Pacific/Auckland" ? "today" : "tomorrow";
    assert.equal(meets(holiday, { field: "start", day: today }, when), true, timeZone);
    assert.equal(meets(holiday, { field: "start", weekday: ["wed"] }, when), true, timeZone);
    assert.equal(meets(holiday, { field: "note", weekday: ["wed"] }, when), true, timeZone);
  }
  assert.equal(meets({ at: "2026-12-02T03:00:00Z" }, { field: "at", weekday: ["tue"] }, { timeZone: "America/New_York" }), true);
});

test("all, any and not combine conditions; a list means all", () => {
  const down: Condition = { any: [{ field: "title", matches: "^(Investigating|Identified|Monitoring)" }, { field: "title", contains: "outage" }] };
  assert.equal(meets(post, down, AT), true);
  assert.equal(meets({ title: "Resolved: all good" }, down, AT), false);
  assert.equal(meets(post, { not: down }, AT), false);
  assert.equal(meets(post, { all: [down, { field: "score", above: 1000 }] }, AT), false);
  assert.equal(meets(post, [down, { field: "score", above: 100 }], AT), true);
  assert.equal(meets(post, { not: { any: [{ field: "region", equals: "noord" }, { field: "region", equals: "midden" }] } }, AT), true);
});

test("a condition of the wrong shape is refused in words that name what a condition may be", () => {
  const wrong = (c: unknown, field: "required" | "none" = "required") => conditionWrong(c, "where", field);
  const tests = TESTS.map((t) => `"${t}"`).join(", ");
  const refused: Array<[unknown, string]> = [
    [{ field: "a", or: [1] }, `where has "or", which a condition has not: a condition is ${conditionWords(true)}; no expression.`],
    [{ field: "a", regex: "x" }, `where has "regex", which a condition has not: a condition is ${conditionWords(true)}; no expression.`],
    [{ field: "a", above: 1, below: 3 }, `where has exactly one test of ${tests}, and it has 2: "above", "below"; combine tests with "all", "any" or "not".`],
    [{ field: "a" }, `where has exactly one test of ${tests}; combine tests with "all", "any" or "not".`],
    [{ equals: 1 }, `where needs "field": ${conditionWords(true)}.`],
    [{ field: "price > 5", equals: true }, 'where has the expression "price > 5" as its field: write the test as a key, such as { "field": "price", "above": 5 }.'],
    [{ field: "a", equals: ">= 5" }, 'where has the expression ">= 5": write the test as a key, such as { "field": "price", "above": 5 }.'],
    [{ field: "a", above: "5" }, 'where "above" a number.'],
    [{ field: "a", in: [] }, 'where "in" a list of 1 to 20 values: texts, numbers, true, false or null.'],
    [{ field: "a", after: "2026-12-01" }, 'where "after" is "now" (with "days" to move it), not a date: the condition is judged when the task runs.'],
    [{ field: "a", day: "monday" }, 'where "day" is "today" or "tomorrow".'],
    [{ field: "a", weekday: ["sat", "sat"] }, 'where "weekday" is a list of days, each once: "mon", "tue", "wed", "thu", "fri", "sat", "sun".'],
    [{ field: "a", equals: 1, days: 2 }, 'where has "days", which only "after" or "before" takes.'],
    [{ field: "a", contains: "x", flags: "i" }, 'where has "flags", which only "matches" takes.'],
    [{ field: "a", matches: "(a)\\1" }, 'where "matches" a pattern that has a backreference such as \\1: a pattern only tests, it refers back to nothing.'],
    [{ field: "a", matches: "x", flags: "g" }, 'where "matches" a pattern that has the flags "g": only "i", to ignore case.'],
    [{ any: [{ field: "a", equals: 1 }], field: "b" }, 'where has "any", "field": "any" stands alone, with its conditions inside it.'],
    [{ not: [{ field: "a", equals: 1 }] }, 'where.not is one condition, not a list: { "not": { "any": [...] } } is none of them.'],
    [{ any: [] }, "where.any is an empty list: give it at least one condition."],
    [{ any: [{ all: [{ not: { any: [{ field: "a", equals: 1 }] } }] }] }, `where.any[0].all[0].not.any nests deeper than ${MAX_DEPTH}: keep "all", "any" and "not" within ${MAX_DEPTH} levels.`],
    [{ any: Array.from({ length: MAX_LEAVES + 1 }, (_, i) => ({ field: "a", equals: i })) }, `where has more than ${MAX_LEAVES} tests: keep one rule to ${MAX_LEAVES}.`],
    [{ any: [{ field: "a", equals: 1 }, { field: "b", nope: 1 }] }, `where.any[1] has "nope", which a condition has not: a condition is ${conditionWords(true)}; no expression.`],
    [{ field: "a", equals: 1 }, ""],
  ];
  for (const [c, words] of refused) assert.equal(wrong(c) ?? "", words, JSON.stringify(c));
  assert.equal(wrong({ field: "a", equals: 1 }, "none"), `where has "field": here the condition is on the value itself, ${conditionWords(false)}.`);
  assert.equal(wrong({ any: [{ above: 1 }, { below: -1 }] }, "none"), undefined);
  assert.equal(wrong({ all: [{ any: [{ not: { field: "a", equals: 1 } }] }] }), undefined, "three levels are allowed");
});
