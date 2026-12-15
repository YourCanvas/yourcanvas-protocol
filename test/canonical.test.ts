import assert from "node:assert/strict";
import { test } from "node:test";
import { canonical } from "../src/canonical.ts";

// Expected bytes from RFC 8785 itself (sections 3.2.2 and 3.2.3), not recomputed here.
test("canonical JSON matches the RFC 8785 example", () => {
  const input = JSON.parse(
    '{"numbers":[333333333.33333329,1E30,4.50,2e-3,0.000000000000000000000000001],' +
      '"string":"\\u20ac$\\u000F\\u000aA\'\\u0042\\u0022\\u005c\\\\\\"\\/","literals":[null,true,false]}',
  );
  assert.equal(
    canonical(input),
    '{"literals":[null,true,false],"numbers":[333333333.3333333,1e+30,4.5,0.002,1e-27],' +
      '"string":"€$\\u000f\\nA\'B\\"\\\\\\\\\\"/"}',
  );
});

test("keys sort by UTF-16 code units, as in RFC 8785", () => {
  const input = { "€": "Euro Sign", "\r": "Carriage Return", "\ufb33": "Hebrew Letter Dalet With Dagesh", "1": "One",
    "😀": "Emoji: Grinning Face", "\u0080": "Control", "ö": "Latin Small Letter O With Diaeresis" };
  assert.equal(canonical(input),
    '{"\\r":"Carriage Return","1":"One","\u0080":"Control","ö":"Latin Small Letter O With Diaeresis",' +
      '"€":"Euro Sign","😀":"Emoji: Grinning Face","\ufb33":"Hebrew Letter Dalet With Dagesh"}');
});

test("numbers serialise as in RFC 8785 appendix B", () => {
  const cases: Array<[string, string]> = [
    ["0000000000000000", "0"], ["8000000000000000", "0"], ["0000000000000001", "5e-324"], ["8000000000000001", "-5e-324"],
    ["7fefffffffffffff", "1.7976931348623157e+308"], ["ffefffffffffffff", "-1.7976931348623157e+308"],
    ["4340000000000000", "9007199254740992"], ["c340000000000000", "-9007199254740992"],
    ["4430000000000000", "295147905179352830000"], ["44b52d02c7e14af5", "9.999999999999997e+22"],
    ["44b52d02c7e14af6", "1e+23"], ["44b52d02c7e14af7", "1.0000000000000001e+23"],
    ["444b1ae4d6e2ef4e", "999999999999999700000"], ["444b1ae4d6e2ef4f", "999999999999999900000"],
    ["444b1ae4d6e2ef50", "1e+21"], ["3eb0c6f7a0b5ed8c", "9.999999999999997e-7"], ["3eb0c6f7a0b5ed8d", "0.000001"],
    ["41b3de4355555553", "333333333.3333332"], ["41b3de4355555554", "333333333.33333325"],
    ["41b3de4355555555", "333333333.3333333"], ["41b3de4355555556", "333333333.3333334"],
    ["41b3de4355555557", "333333333.33333343"], ["becbf647612f3696", "-0.0000033333333333333333"],
    ["43143ff3c1cb0959", "1424953923781206.2"],
  ];
  for (const [bits, text] of cases) {
    const number = new DataView(Uint8Array.from(Buffer.from(bits, "hex")).buffer).getFloat64(0);
    assert.equal(canonical(number), text, bits);
  }
});

test("arrays keep their order and objects nest, with no whitespace", () => {
  assert.equal(canonical({ b: [3, { d: 1, c: [] }], a: {} }), '{"a":{},"b":[3,{"c":[],"d":1}]}');
  assert.equal(canonical("Vrijdag   om 9 uur"), '"Vrijdag   om 9 uur"');
});

test("values JSON cannot carry are refused", () => {
  assert.throws(() => canonical({ a: Number.NaN }));
  assert.throws(() => canonical({ a: Infinity }));
  assert.throws(() => canonical({ a: undefined }));
  assert.throws(() => canonical([undefined]));
  assert.throws(() => canonical(() => 1));
  assert.throws(() => canonical(1n));
  assert.throws(() => canonical("\ud800"));
  assert.throws(() => canonical({ "\udc00": 1 }));
});
