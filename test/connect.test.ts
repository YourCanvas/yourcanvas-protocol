import assert from "node:assert/strict";
import { test } from "node:test";
import {
  challengeClearedProofBytes, encodePhoneLine, PHONE_LINE_MAX_BYTES, readPhoneLine, encodeHomeMessage, encodeRelayMessage, type HomeMessage, PING_INTERVAL_MS, PING_TIMEOUT_MS, readHomeMessage, readRelayMessage, type RelayMessage, WAITING_AT_MOST, WAITING_MS, WANT_MS, challengeSetProofBytes, connectNameIn, DATA_LINE_BYTES, encodeDataLine, encodeFrame, FrameReader, isToken, MAX_FRAME_BYTES, readDataLine, TunnelInvalid, isChallengeValue, isConnectKey, isHomeAddress, isConnectName, makeConnectName, NAME_ALPHABET, NAME_RANDOM_BYTES, nameFreedProofBytes, nameGivenProofBytes, PROOF_FIRST_LINES, TEST_LIMITS, ticketClaims,
  TicketInvalid, ticketProofBytes, TUNNEL_EXPORTER_LABEL, tunnelGreetingBytes,
} from "../src/connect.ts";

const NAME = "b2c3d4f5g6h7";
const KEY = "11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo";
const VALUE = "LoqXcYV8q5ONbJQxbmR7SCTNo3tiAXDfowyjxAjEuX0";
const AT = 1_795_334_400_000;
const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes);

test("the tunnel's greeting is its first line and the connection's 32 exporter bytes, nothing more", () => {
  assert.equal(TUNNEL_EXPORTER_LABEL, "EXPORTER-yourcanvas-connect-tunnel");
  const exporter = Uint8Array.from({ length: 32 }, (_, i) => i);
  const bytes = tunnelGreetingBytes(exporter);
  assert.deepEqual(bytes, Uint8Array.from([...new TextEncoder().encode("yourcanvas connect tunnel 1\n"), ...exporter]));
  for (const wrong of [new Uint8Array(31), new Uint8Array(33), new Uint8Array(0)]) assert.throws(() => tunnelGreetingBytes(wrong), TypeError);
});

test("each signed call has a text of its own, pinned to the byte", () => {
  assert.equal(text(ticketProofBytes(NAME, AT)), "yourcanvas connect ticket 1\nb2c3d4f5g6h7\n1795334400000");
  assert.equal(text(nameGivenProofBytes(KEY, AT)), `yourcanvas connect name given 1\n${KEY}\n1795334400000`);
  assert.equal(text(challengeSetProofBytes(NAME, AT, VALUE)), `yourcanvas connect challenge set 1\nb2c3d4f5g6h7\n1795334400000\n${VALUE}`);
  assert.equal(text(challengeClearedProofBytes(NAME, AT)), "yourcanvas connect challenge cleared 1\nb2c3d4f5g6h7\n1795334400000");
  assert.equal(text(nameFreedProofBytes(NAME, AT)), "yourcanvas connect name freed 1\nb2c3d4f5g6h7\n1795334400000");
});

test("no two texts share a first line, so one call's proof is never another's", () => {
  const firsts = Object.values(PROOF_FIRST_LINES);
  assert.equal(new Set(firsts).size, firsts.length);
  for (const first of firsts) assert.match(first, /^yourcanvas connect [a-z ]+ \d+$/);
  const texts = [ticketProofBytes(NAME, AT), challengeClearedProofBytes(NAME, AT), nameFreedProofBytes(NAME, AT)].map(text);
  assert.equal(new Set(texts).size, texts.length);
});

test("a text is not built from a name, time, key or value out of form: nothing can add a line", () => {
  for (const name of ["", "B2C3D4F5G6H7", "b2c3d4f5g6h", "b2c3d4f5g6h7x", "a2c3d4f5g6h7", "b2c3d4f5g6h1", "b2c3d4f5g6h\n"]) {
    assert.throws(() => ticketProofBytes(name, AT), TypeError, JSON.stringify(name));
    assert.throws(() => nameFreedProofBytes(name, AT), TypeError);
    assert.throws(() => challengeClearedProofBytes(name, AT), TypeError);
  }
  for (const at of [-1, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1, "1795334400000" as unknown as number]) {
    assert.throws(() => ticketProofBytes(NAME, at), TypeError, String(at));
    assert.throws(() => nameGivenProofBytes(KEY, at), TypeError);
  }
  for (const key of ["", KEY.slice(1), `${KEY}=`, `${KEY.slice(1)}\n`]) assert.throws(() => nameGivenProofBytes(key, AT), TypeError);
  for (const value of ["", VALUE.slice(1), `${VALUE.slice(1)}=`, `${VALUE.slice(1)}\n`, `${VALUE}A`]) {
    assert.throws(() => challengeSetProofBytes(NAME, AT, value), TypeError);
  }
});

test("a ticket's claims are exactly iss, aud connect, sub a name, cnf a raw key, iat, exp at most ten minutes on, and the limits", () => {
  const claims = { iss: "https://account.yourcanvas.ai", aud: "connect", sub: NAME, cnf: KEY, iat: 1_795_334_400, exp: 1_795_335_000, lim: { ...TEST_LIMITS } };
  assert.deepEqual(ticketClaims(claims), claims);
  assert.deepEqual(ticketClaims(claims, { issuer: "https://account.yourcanvas.ai", now: AT + 599_000 }), claims);
  assert.deepEqual(TEST_LIMITS, { connections: 64, connectionsPerAddress: 24, bytesPerDay: 20_000_000_000, connectionsPerSecond: 20, connectionsBurst: 100, bitsPerSecond: 10_000_000, burstBytes: 2_000_000, idleSeconds: 600 });
  const bad: Array<[string, unknown]> = [
    ["not an object", "ticket"],
    ["an array", [claims]],
    ["an account in it", { ...claims, account: "acc-1" }],
    ["no lim", { ...claims, lim: undefined }],
    ["iss over http", { ...claims, iss: "http://account.yourcanvas.ai" }],
    ["iss with a path", { ...claims, iss: "https://account.yourcanvas.ai/api" }],
    ["aud gallery", { ...claims, aud: "gallery" }],
    ["aud as a list", { ...claims, aud: ["connect"] }],
    ["sub in capitals", { ...claims, sub: NAME.toUpperCase() }],
    ["sub an account", { ...claims, sub: "acc-1" }],
    ["cnf as a JWK", { ...claims, cnf: { jwk: { kty: "OKP", crv: "Ed25519", x: KEY } } }],
    ["exp before iat", { ...claims, exp: claims.iat }],
    ["exp eleven minutes on", { ...claims, exp: claims.iat + 660 }],
    ["iat in milliseconds", { ...claims, iat: AT, exp: AT + 600 }],
    ["a limit missing", { ...claims, lim: { ...TEST_LIMITS, idleSeconds: undefined } }],
    ["a limit more", { ...claims, lim: { ...TEST_LIMITS, homes: 3 } }],
    ["a limit of 0", { ...claims, lim: { ...TEST_LIMITS, connections: 0 } }],
    ["a limit as text", { ...claims, lim: { ...TEST_LIMITS, connections: "64" } }],
    ["more per address than in all", { ...claims, lim: { ...TEST_LIMITS, connectionsPerAddress: 65 } }],
  ];
  for (const [why, payload] of bad) {
    const clean = isPlain(payload) ? Object.fromEntries(Object.entries(payload).filter(([, v]) => v !== undefined)) : payload;
    if (isPlain(clean) && isPlain(clean.lim)) clean.lim = Object.fromEntries(Object.entries(clean.lim).filter(([, v]) => v !== undefined));
    assert.throws(() => ticketClaims(clean), TicketInvalid, why);
  }
  assert.throws(() => ticketClaims(claims, { issuer: "https://elsewhere.example" }), TicketInvalid, "another issuer");
  assert.throws(() => ticketClaims(claims, { now: claims.exp * 1000 }), TicketInvalid, "run out");
  assert.throws(() => ticketClaims(claims, { now: claims.iat * 1000 - 121_000 }), TicketInvalid, "made in the future");
  assert.doesNotThrow(() => ticketClaims(claims, { now: claims.iat * 1000 - 119_000 }), "within the clock window");
});

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

test("a name is 12 characters without vowels, made from random bytes with each character as likely", () => {
  assert.equal(NAME_ALPHABET, "bcdfghjkmnpqrstvwxyz23456789");
  assert.ok(isConnectName(NAME));
  for (const name of ["", "B2C3D4F5G6H7", "b2c3d4f5g6h", "b2c3d4f5g6h7b", "a2c3d4f5g6h7", "b0c3d4f5g6h7", "b2c3d4f5g6h1", "b2c3d4f5g6-7", " b2c3d4f5g6h7", 12, null]) {
    assert.equal(isConnectName(name), false, JSON.stringify(name));
  }
  assert.equal(makeConnectName(Uint8Array.from([0, 1, 252, 255, 27, 28, 55, 56, 2, 3, 4, 5, 6, 7, 8])), "bc9b9bdfghjk");
  assert.throws(() => makeConnectName(new Uint8Array(11)), RangeError);
  assert.throws(() => makeConnectName(Uint8Array.from({ length: 64 }, () => 253)), RangeError);
  const counts = new Map<string, number>();
  for (let i = 0; i < 2000; i++) {
    const name = makeConnectName(crypto.getRandomValues(new Uint8Array(NAME_RANDOM_BYTES)));
    assert.ok(isConnectName(name), name);
    for (const c of name) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  assert.equal(counts.size, 28);
  for (const [c, n] of counts) assert.ok(n > 600 && n < 1100, `${c} ${n}`);
});

test("a challenge value is 43 base64url characters, the SHA-256 a DNS-01 TXT record holds", () => {
  assert.ok(isChallengeValue(VALUE));
  for (const value of ["", VALUE.slice(1), `${VALUE}A`, `${VALUE.slice(1)}=`, `${VALUE.slice(1)}+`, `${VALUE.slice(1)}/`, `${VALUE.slice(1)} `, 43]) {
    assert.equal(isChallengeValue(value), false, JSON.stringify(value));
  }
});

test("Connect's refusals and reasons are in the one list of codes, each with who gives it and the values its words need", async () => {
  const { readFileSync } = await import("node:fs");
  const codes = JSON.parse(readFileSync(new URL("../contracts/codes.json", import.meta.url), "utf8"));
  const byCode = new Map<string, { required: string[]; "x-by": string[] }>(codes.$defs.coded.oneOf.map((e: { properties: { code: { const: string } } }) => [e.properties.code.const, e]));
  const want: Record<string, [string[], string[]]> = {
    "connect off": [["account service", "supervisor"], []],
    "connect busy": [["account service"], []],
    "connect name gone": [["account service", "supervisor"], []],
    "connect homes at most": [["account service"], ["max"]],
    "connect challenge too often": [["account service"], []],
    "connect clock differs": [["account service"], ["now"]],
    "connect proof refused": [["account service", "relay"], []],
    "connect ticket refused": [["relay"], []],
    "connect replaced too often": [["relay"], []],
    replaced: [["relay"], []],
    "ticket ended": [["relay"], []],
    "connect certificate not renewed": [["supervisor"], []],
    "connect relay unreachable": [["supervisor"], []],
  };
  for (const [code, [by, values]] of Object.entries(want)) {
    const e = byCode.get(code);
    assert.ok(e, code);
    assert.deepEqual(e["x-by"], by, code);
    assert.deepEqual(e.required, ["code", ...values], code);
  }
});

test("the pairing link's Connect values: the Connect address with its name, the home network's address, the key's SHA-256", () => {
  assert.equal(connectNameIn(`${NAME}.connect.yourcanvas.ai:9443`), NAME);
  assert.equal(connectNameIn(`${NAME}.connect.yourcanvas.ai`), NAME);
  assert.equal(connectNameIn(`${NAME}.connect.example`), NAME);
  for (const value of [
    "", `${NAME}.connect.yourcanvas.ai:443`, `${NAME.toUpperCase()}.connect.yourcanvas.ai:9443`, `${NAME}.ai:9443`, `${NAME}:9443`,
    `x.${NAME}.connect.yourcanvas.ai`, `a2c3d4f5g6h7.connect.yourcanvas.ai`, `${NAME}.connect.yourcanvas.ai:0`, `${NAME}.connect.yourcanvas.ai:65536`,
    `${NAME}.connect.yourcanvas.ai:09443`, `${NAME}.connect.yourcanvas.ai/`, `${NAME}.connect.yourcanvas.ai:9443/x`, `user@${NAME}.connect.yourcanvas.ai`,
    `https://${NAME}.connect.yourcanvas.ai`, `${NAME}.connect..ai`, `${NAME}.connect.yourcanvas.ai.`, `${NAME}.conn_ect.yourcanvas.ai`, ` ${NAME}.connect.yourcanvas.ai`, 9443,
  ]) assert.equal(connectNameIn(value), undefined, JSON.stringify(value));

  for (const value of ["pi4.local:7443", "192.168.1.20:7443", "[fd00::20]:7443", "home.example.nl", "pi4:7443"]) assert.ok(isHomeAddress(value), value);
  for (const value of ["", "Pi4.local:7443", "pi4.local:443", "pi4.local:7443/", "pi4.local:7443#x", "pi4.local:7443?x", "me@pi4.local:7443", "fd00::20", "pi4.local:", "pi4 .local", "https://pi4.local:7443", null]) {
    assert.equal(isHomeAddress(value), false, JSON.stringify(value));
  }

  const key = "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08";
  assert.ok(isConnectKey(key));
  for (const value of ["", key.toUpperCase(), key.slice(1), `${key}0`, `${key.slice(1)}g`, `sha256:${key}`]) assert.equal(isConnectKey(value), false, value);
});

test("a frame is four bytes of length and one JSON object of at most 8 KB, read back as its bytes come", () => {
  const greeting = { ticket: "eyJ.x.y", proof: KEY };
  const frame = encodeFrame(greeting);
  assert.deepEqual([...frame.subarray(0, 4)], [0, 0, 0, frame.length - 4]);
  assert.deepEqual(JSON.parse(text(frame.subarray(4))), greeting);
  const reader = new FrameReader();
  const got: unknown[] = [];
  for (const b of frame) got.push(...reader.push(Uint8Array.of(b)));
  got.push(...reader.push(Uint8Array.from([...encodeFrame({ ping: 1 }), ...encodeFrame({ ok: true, tokens: [] })])));
  reader.end();
  assert.deepEqual(got, [greeting, { ping: 1 }, { ok: true, tokens: [] }]);
  const fits = { p: "x".repeat(MAX_FRAME_BYTES - 8) };
  assert.equal(encodeFrame(fits).length, 4 + MAX_FRAME_BYTES);
  assert.deepEqual(new FrameReader().push(encodeFrame(fits)), [fits]);
  assert.throws(() => encodeFrame({ p: "x".repeat(MAX_FRAME_BYTES - 7) }), TunnelInvalid);
  for (const wrong of [[] as unknown, "ping", null]) assert.throws(() => encodeFrame(wrong as Record<string, unknown>), TypeError);
});

test("a frame cut short, too large or malformed is refused, a large one before its body is waited for", () => {
  const cut = new FrameReader();
  assert.deepEqual(cut.push(encodeFrame({ ping: 1 }).subarray(0, 7)), []);
  assert.throws(() => cut.end(), TunnelInvalid, "cut in the body");
  const head = new FrameReader();
  assert.deepEqual(head.push(Uint8Array.of(0, 0)), []);
  assert.throws(() => head.end(), TunnelInvalid, "cut in the length");
  const length = (n: number) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n); return b; };
  const framed = (body: Uint8Array) => Uint8Array.from([...length(body.length), ...body]);
  const bad: Array<[string, Uint8Array]> = [
    ["8 KB and one byte, from its length alone", length(MAX_FRAME_BYTES + 1)],
    ["4 GB", Uint8Array.of(0xff, 0xff, 0xff, 0xff)],
    ["empty", length(0)],
    ["not JSON", framed(new TextEncoder().encode("{ping"))],
    ["an array", framed(new TextEncoder().encode("[1]"))],
    ["a string", framed(new TextEncoder().encode('"ping"'))],
    ["null", framed(new TextEncoder().encode("null"))],
    ["not UTF-8", framed(Uint8Array.of(0x7b, 0x22, 0xff, 0x22, 0x3a, 0x31, 0x7d))],
    ["with a BOM", framed(Uint8Array.of(0xef, 0xbb, 0xbf, 0x7b, 0x7d))],
    ["a TLS hello", Uint8Array.of(0x16, 0x03, 0x01, 0x02, 0x00, 0x01)],
  ];
  for (const [why, bytes] of bad) {
    const reader = new FrameReader();
    assert.throws(() => reader.push(bytes), TunnelInvalid, why);
    assert.throws(() => reader.push(encodeFrame({ ping: 1 })), TunnelInvalid, `${why}: nothing more is taken`);
  }
  assert.throws(() => new FrameReader().push(Uint8Array.from([...encodeFrame({ ping: 1 }), ...length(0)])), TunnelInvalid);
});

test("a data connection's first line is YC1, its token and a newline; read strictly, refused at its first wrong byte", () => {
  const token = "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8";
  assert.ok(isToken(token));
  const line = encodeDataLine(token);
  assert.equal(text(line), `YC1 ${token}\n`);
  assert.equal(line.length, DATA_LINE_BYTES);
  assert.deepEqual(readDataLine(line), { token, size: 48 });
  assert.deepEqual(readDataLine(Uint8Array.from([...line, 0x16, 0x03])), { token, size: 48 });
  for (let i = 0; i < line.length; i++) assert.equal(readDataLine(line.subarray(0, i)), undefined, `${i} bytes`);
  const bad: Array<[string, string | Uint8Array]> = [
    ["a TLS hello", Uint8Array.of(0x16, 0x03, 0x01)],
    ["another version", `YC2 ${token}\n`],
    ["lower case", `yc1 ${token}\n`],
    ["two spaces", `YC1  ${token}\n`],
    ["a short token", `YC1 ${token.slice(1)}\n`],
    ["a long token", `YC1 ${token}A\n`],
    ["CRLF", `YC1 ${token}\r\n`],
    ["padding", `YC1 ${token.slice(1)}=\n`],
    ["base64, not base64url", `YC1 ${token.slice(1)}+\n`],
    ["no newline, more bytes", `YC1 ${token}xxxx`],
    ["the wrong byte early", "YC1 AA$"],
  ];
  for (const [why, input] of bad) assert.throws(() => readDataLine(typeof input === "string" ? new TextEncoder().encode(input) : input), TunnelInvalid, why);
  for (const wrong of ["", token.slice(1), `${token}\n`, `${token.slice(1)}=`]) assert.throws(() => encodeDataLine(wrong), TypeError);
});

test("the control connection's messages: each type with exactly its fields, read back from its frame", () => {
  const t1 = "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8";
  const t2 = "ICEiIyQlJicoKSorLC0uLzAxMjM0NTY3ODk6Ozw9Pj8";
  const ticket = "eyJhbGciOiJFZERTQSJ9.eyJzdWIiOiJiMmMzZDRmNWc2aDcifQ.c2lnbmF0dXJl";
  const proof = "A".repeat(86);
  const home: HomeMessage[] = [{ type: "ticket", ticket, proof }, { type: "more", count: 1 }, { type: "more", count: WAITING_AT_MOST }, { type: "ping" }, { type: "pong" }];
  const relay: RelayMessage[] = [
    { type: "ok", tokens: [t1, t2] }, { type: "ok", tokens: [] }, { type: "refused", code: "connect ticket refused" }, { type: "refused", code: "connect proof refused" },
    { type: "refused", code: "connect replaced too often" }, { type: "tokens", tokens: [t1] }, { type: "want", token: t1 },
    { type: "bye", code: "replaced" }, { type: "bye", code: "ticket ended" }, { type: "ping" }, { type: "pong" },
  ];
  for (const m of home) assert.deepEqual(new FrameReader().push(encodeHomeMessage(m)).map(readHomeMessage), [m]);
  for (const m of relay) assert.deepEqual(new FrameReader().push(encodeRelayMessage(m)).map(readRelayMessage), [m]);
  assert.deepEqual(JSON.parse(text(encodeHomeMessage({ type: "ping" }).subarray(4))), { type: "ping" });
  assert.deepEqual([WAITING_AT_MOST, WAITING_MS, PING_INTERVAL_MS, PING_TIMEOUT_MS, WANT_MS], [4, 60_000, 20_000, 10_000, 3_000]);

  const badHome: Array<Record<string, unknown>> = [
    {}, { type: "hello" }, { type: "PING" }, { type: "ping", at: 1 }, { type: "toString" }, { type: "__proto__" }, { type: 1 },
    { ticket, proof }, { type: "ticket", ticket }, { type: "ticket", ticket: "not a jwt", proof }, { type: "ticket", ticket: `${ticket}.x`, proof },
    { type: "ticket", ticket, proof: proof.slice(1) }, { type: "ticket", ticket, proof, name: "b2c3d4f5g6h7" },
    { type: "more" }, { type: "more", count: 0 }, { type: "more", count: WAITING_AT_MOST + 1 }, { type: "more", count: 1.5 }, { type: "more", count: "1" },
    { type: "ok", tokens: [] },
  ];
  for (const m of badHome) assert.throws(() => readHomeMessage(m), TunnelInvalid, JSON.stringify(m));
  const badRelay: Array<Record<string, unknown>> = [
    {}, { ok: true, tokens: [t1] }, { code: "replaced" }, { type: "ok" }, { type: "ok", tokens: [t1, t1] }, { type: "ok", tokens: [t1, t2, t1.replace("A", "B"), t2.replace("I", "J"), t1.replace("A", "C")] },
    { type: "ok", tokens: [`${t1}=`] }, { type: "ok", tokens: t1 }, { type: "refused", code: "replaced" }, { type: "refused", code: "connect off" }, { type: "refused" },
    { type: "tokens", tokens: [] }, { type: "want" }, { type: "want", token: t1.slice(1) }, { type: "want", tokens: [t1] }, { type: "bye", code: "connect ticket refused" },
    { type: "bye", code: "replaced", at: 1 }, { type: "more", count: 1 }, { type: "ticket", ticket, proof },
  ];
  for (const m of badRelay) assert.throws(() => readRelayMessage(m), TunnelInvalid, JSON.stringify(m));
  assert.throws(() => encodeRelayMessage({ type: "ok", tokens: [t1, t1] }), TunnelInvalid, "the encoder checks as the reader does");
  assert.throws(() => encodeHomeMessage({ type: "more", count: 9 }), TunnelInvalid);
});

test("the relay's line with the phone's address: IPv4, IPv6 in its one way, a mapped IPv4 as IPv4", () => {
  const written: Array<[string, string]> = [
    ["192.0.2.7", "192.0.2.7"], ["0.0.0.0", "0.0.0.0"], ["255.255.255.255", "255.255.255.255"],
    ["::ffff:192.0.2.7", "192.0.2.7"], ["::FFFF:c000:0207", "192.0.2.7"],
    ["2001:db8::1", "2001:db8::1"], ["2001:0DB8:0000:0000:0000:0000:0000:0001", "2001:db8::1"], ["2001:db8:0:0:1:0:0:1", "2001:db8::1:0:0:1"],
    ["2001:db8:0:1:1:1:1:1", "2001:db8:0:1:1:1:1:1"], ["::", "::"], ["::1", "::1"], ["fe80::", "fe80::"], ["2a01:4f8:a0:521a::7", "2a01:4f8:a0:521a::7"],
    ["::192.0.2.7", "::c000:207"], ["ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff", "ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff"],
  ];
  for (const [given, line] of written) {
    assert.equal(text(encodePhoneLine(given)), `${line}\n`, given);
    const bytes = Uint8Array.from([...encodePhoneLine(given), 0x16, 0x03, 0x01]);
    assert.deepEqual(readPhoneLine(bytes), { address: line, size: line.length + 1 }, given);
    for (let i = 0; i <= line.length; i++) assert.equal(readPhoneLine(bytes.subarray(0, i)), undefined, `${given}, ${i} bytes`);
  }
  assert.equal(encodePhoneLine("ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff").length, PHONE_LINE_MAX_BYTES);
  for (const wrong of ["", "192.0.2", "192.0.2.256", "192.0.2.07", "1:2:3:4:5:6:7", "1:2:3:4:5:6:7:8:9", "1::2::3", "fe80::1%en0", "[2001:db8::1]", "192.0.2.7:443", "12345::", "::g", "1:2:3:4:5:6:7:8::", "1.2.3.4::", "1.2.3.4::1", "::1.2.3.4:1"]) {
    assert.throws(() => encodePhoneLine(wrong), TypeError, wrong);
  }
  const enc = (s: string) => new TextEncoder().encode(s);
  const bad: Array<[string, Uint8Array]> = [
    ["upper case", enc("2001:DB8::1\n")], ["leading zeros", enc("2001:0db8::1\n")], ["not compressed", enc("2001:db8:0:0:0:0:0:1\n")],
    ["a single zero compressed", enc("2001:db8::1:1:1:1:1\n")], ["mapped", enc("::ffff:192.0.2.7\n")], ["a zone", enc("fe80::1%en0\n")],
    ["a port", enc("[2001:db8::1]:443\n")], ["CRLF", enc("192.0.2.7\r\n")], ["empty", enc("\n")], ["a TLS hello", Uint8Array.of(0x16, 0x03, 0x01)],
    ["not an address", enc("::::\n")], ["no newline in 40 bytes", enc("1".repeat(40))], ["a space", enc("192.0.2.7 \n")],
  ];
  for (const [why, bytes] of bad) assert.throws(() => readPhoneLine(bytes), TunnelInvalid, why);
});

test("an IPv6 address is written as the URL standard writes a host, for thousands of addresses with runs of zeros", () => {
  for (let n = 0; n < 5000; n++) {
    const groups = Array.from({ length: 8 }, () => (Math.random() < 0.5 ? 0 : Math.floor(Math.random() * 0x10000)));
    if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) continue;
    const full = groups.map((g) => g.toString(16).padStart(4, "0")).join(":");
    const want = new URL(`http://[${full}]/`).hostname.slice(1, -1);
    assert.equal(text(encodePhoneLine(full)), `${want}\n`, full);
    assert.deepEqual(readPhoneLine(encodePhoneLine(full)), { address: want, size: want.length + 1 });
  }
});
