import assert from "node:assert/strict";
import { test } from "node:test";
import { makePattern, MAX_PATTERN, MAX_TEXT, type Pattern } from "../src/widget/pattern.ts";

const p = (source: string, flags = "") => {
  const got = makePattern(source, flags);
  assert.equal(typeof got, "object", `${source}: ${String(got)}`);
  return got as Pattern;
};

test("a pattern finds a match anywhere in the text, as a regular expression does", () => {
  const cases: Array<[string, string, boolean]> = [
    ["investigating", "Investigating: label creation is slow", false],
    ["^(Investigating|Identified|Monitoring)", "Identified: API errors", true],
    ["^(Investigating|Identified|Monitoring)", "Resolved: Identified earlier", false],
    ["slow$", "Label creation is slow", true],
    ["\\bAPI\\b", "the API is down", true],
    ["\\bAPI\\b", "RAPID", false],
    ["\\d{4}-\\d{2}-\\d{2}", "on 2026-12-19 it starts", true],
    ["^\\d{1,3}(?:\\.\\d+)?$", "12.5", true],
    ["^\\d{1,3}(?:\\.\\d+)?$", "1234", false],
    ["[^a-z ]", "only small words", false],
    ["colou?r", "the color", true],
    ["a.c", "a\nc", false],
    ["(ab)+c", "xxababc", true],
    ["x{2,}", "axa", false],
    ["\\$\\d+", "costs $40", true],
    ["", "anything", true],
    ["[a\\-z]", "-", true],
    ["\\s\\S", " x", true],
  ];
  for (const [source, text, expected] of cases) {
    assert.equal(p(source).test(text), expected, `${source} on ${JSON.stringify(text)}`);
    assert.equal(new RegExp(source).test(text), expected, `the same as JavaScript: ${source}`);
  }
  assert.equal(p("investigating", "i").test("Investigating: label creation is slow"), true);
  assert.equal(p("[A-Z]+", "i").test("abc"), true);
});

test("a pattern is refused for what it may not have, in words", () => {
  const refused: Array<[string, string]> = [
    ["(a)\\1", "a backreference such as \\1: a pattern only tests, it refers back to nothing"],
    ["(?=a)b", "lookaround or a named group, such as (?= or (?<"],
    ["(?<n>a)", "lookaround or a named group, such as (?= or (?<"],
    ["\\p{L}", "\\p: no named groups or Unicode properties"],
    ["\\q", "\\q, which a pattern has not: \\d \\D \\w \\W \\s \\S \\b \\B \\t \\n, or a backslash before a sign"],
    ["(ab", "a ( without its )"],
    ["ab)", "a ) without its ("],
    ["[ab", "a [ without its ]"],
    ["*a", "* with nothing before it to repeat"],
    ["a{101}", "{101}: n and m at most 100, m not below n"],
    ["a{3,2}", "{3,2}: n and m at most 100, m not below n"],
    ["[z-a]", "the range z-a, which runs backwards"],
    ["^*", "a repeated ^, $ or \\b"],
    ["(a{100}){100}", "so many repeats that it grows too large: repeat less, or fewer times"],
    ["(((((){100}){100}){100}){100}){100}", "so many repeats that it grows too large: repeat less, or fewer times"],
    ["a".repeat(MAX_PATTERN + 1), `more than ${MAX_PATTERN} characters`],
  ];
  const started = performance.now();
  for (const [source, words] of refused) assert.equal(makePattern(source), words, source);
  assert.ok(performance.now() - started < 1000, "refusing takes no time either, also for repeats of nothing");
  assert.equal(makePattern("a", "g"), 'the flags "g": only "i", to ignore case');
});

test("the patterns that make a backtracking engine hang take a few milliseconds on the longest text", () => {
  const evil = ["(a+)+$", "(a|aa)*b", "(.*a){12}", "^(\\w+\\s?)*$", ".*x.*y.*z", "(a|a?)+b", "(x+x+)+y", "^(a?){25}a{25}$"];
  const texts = ["a".repeat(MAX_TEXT * 2) + "!", "x".repeat(MAX_TEXT), "ab ".repeat(MAX_TEXT)];
  for (const source of evil) {
    const pattern = p(source);
    const started = performance.now();
    for (const text of texts) pattern.test(text);
    assert.ok(performance.now() - started < 1000, `${source} took ${Math.round(performance.now() - started)} ms`);
  }
  assert.equal(p("b").test("a".repeat(MAX_TEXT) + "b"), false);
});
