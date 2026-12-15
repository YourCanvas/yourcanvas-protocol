import assert from "node:assert/strict";
import { test } from "node:test";
import { DIAGNOSIS_LINES, LINE_CHARS, MARK_PATTERN, scrub, scrubLines } from "../src/diagnosis.ts";

const NAMES = ["Robin's MacBook Pro", "robins-mbp", "Thuis aan de gracht"];

const HOME: [string, string][] = [
  [
    "2026-12-08T08:41:30.002Z The supervisor 0.0.41 starts, with an engine machine of the kind krun.",
    "2026-12-08T08:41:30.002Z The supervisor 0.0.41 starts, with an engine machine of the kind krun.",
  ],
  [
    "2026-12-08T08:41:30.118Z The device list holds 3 paired devices: Robin's MacBook Pro (3f9a0c1e5b7d2a4c6e8f0a1b2c3d4e5f), Pixel (aa11bb22cc33dd44ee55ff6677889900).",
    "2026-12-08T08:41:30.118Z The device list holds 3 paired devices: [name] (3f9a0c1e5b7d2a4c6e8f0a1b2c3d4e5f), [name] (aa11bb22cc33dd44ee55ff6677889900).",
  ],
  [
    "2026-12-08T09:05:12.331Z The network changed: the front door is now reached as robins-mbp.local and 192.168.1.20.",
    "2026-12-08T09:05:12.331Z The network changed: the front door is now reached as [address] and [address].",
  ],
  [
    "The network changed: the front door is now reached as robins-mbp and fe80::1c2b:3a4d:5e6f:7a8b%en0 and [2a02:a45f:1d2:0:1c2b:3a4d:5e6f:7a8b]:8443.",
    "The network changed: the front door is now reached as [name] and [address] and [address]:8443.",
  ],
  [
    "2026-12-08T09:30:02.771Z A login for the account gmail-work was saved from the device Pixel (aa11bb22cc33dd44ee55ff6677889900).",
    "2026-12-08T09:30:02.771Z A login for the account [name] was saved from the device [name] (aa11bb22cc33dd44ee55ff6677889900).",
  ],
  [
    "The device Robin's MacBook Pro (3f9a0c1e5b7d2a4c6e8f0a1b2c3d4e5f) was paired through Connect, added on the host.",
    "The device [name] (3f9a0c1e5b7d2a4c6e8f0a1b2c3d4e5f) was paired through Connect, added on the host.",
  ],
  [
    "Connect was turned on from the device Pixel (aa11bb22cc33dd44ee55ff6677889900): this home's address on Connect is https://brave-otter-42.connect.yourcanvas.ai.",
    "Connect was turned on from the device [name] (aa11bb22cc33dd44ee55ff6677889900): this home's address on Connect is https://[name].connect.yourcanvas.ai.",
  ],
  [
    "Connect was turned off from the device Pixel (aa11bb22cc33dd44ee55ff6677889900): the name bcdfghjkmnpq is freed, and Connect's files are removed.",
    "Connect was turned off from the device [name] (aa11bb22cc33dd44ee55ff6677889900): the name [name] is freed, and Connect's files are removed.",
  ],
  [
    "The account service no longer knows the name of this home (bcdfghjkmnpq): Connect stopped.",
    "The account service no longer knows the name of this home ([name]): Connect stopped.",
  ],
  [
    "The Connect certificate for bcdfghjkmnpq could not be revoked (fetch failed): it runs out by itself, and the name points at nothing of this home.",
    "The Connect certificate for [name] could not be revoked (fetch failed): it runs out by itself, and the name points at nothing of this home.",
  ],
  [
    "The Connect certificate for brave-otter-42.connect.yourcanvas.ai was revoked.",
    "The Connect certificate for [name].connect.yourcanvas.ai was revoked.",
  ],
  [
    "A sign-in to the MCP server notion at https://mcp.notion.com/authorize?client_id=yc&state=Zk3pQ was started from the device Pixel (aa11bb22cc33dd44ee55ff6677889900).",
    "A sign-in to the MCP server [name] at https://[address]/authorize?[key] was started from the device [name] (aa11bb22cc33dd44ee55ff6677889900).",
  ],
  [
    "Your Canvas registered itself at https://auth.linear.app to sign in to MCP servers there.",
    "Your Canvas registered itself at https://[address] to sign in to MCP servers there.",
  ],
  [
    "The connection engine did not take the key list, so its machine stops and starts again empty: connect ECONNREFUSED 10.0.2.15:7300",
    "The connection engine did not take the key list, so its machine stops and starts again empty: connect ECONNREFUSED [address]:7300",
  ],
  [
    "The catalogue was not fetched from https://gallery.yourcanvas.ai/v1/index.json: it did not answer in time.",
    "The catalogue was not fetched from https://gallery.yourcanvas.ai/v1/index.json: it did not answer in time.",
  ],
  [
    "Wrote a first configuration: /Users/robin/Library/Application Support/yourcanvas-supervisor/configuration.json",
    "Wrote a first configuration: /Users/[name]/Library/Application Support/yourcanvas-supervisor/configuration.json",
  ],
  [
    "Erased. Start it again (start --home \"/home/pi/.yourcanvas\"), then pair a first device: pairing-link --home \"/home/pi/.yourcanvas\"",
    "Erased. Start it again (start --home \"/home/[name]/.yourcanvas\"), then pair a first device: pairing-link --home \"/home/[name]/.yourcanvas\"",
  ],
  [
    "The command restore failed: EACCES C:\\Users\\Robin Taylor\\AppData\\Local\\yourcanvas\\home",
    "The command restore failed: EACCES C:\\Users\\[name]\\AppData\\Local\\yourcanvas\\home",
  ],
  [
    "The Your Canvas account was signed out from the device Pixel (aa11bb22cc33dd44ee55ff6677889900); the account service could not be told",
    "The Your Canvas account was signed out from the device [name] (aa11bb22cc33dd44ee55ff6677889900); the account service could not be told",
  ],
  [
    "The assistant engine's key could not be had, so the connection engine refuses it: key=Qm9yZWFsLWtleS0xMjM0NTY3ODkw is not the one it holds.",
    "The assistant engine's key could not be had, so the connection engine refuses it: key=[key] is not the one it holds.",
  ],
];

const APP: [string, string][] = [
  ["2026-12-08T08:02:11.482Z The page is open.", "2026-12-08T08:02:11.482Z The page is open."],
  [
    "2026-12-08T08:02:11.913Z Paired as “Robin's MacBook Pro” with the front door at https://192.168.1.20:8443.",
    "2026-12-08T08:02:11.913Z Paired as “[name]” with the front door at https://[address]:8443.",
  ],
  [
    "The client is ready. Open it at: http://127.0.0.1:52817/#k=Zm9vYmFyYmF6cXV4MTIzNDU2Nzg5MDEy",
    "The client is ready. Open it at: http://127.0.0.1:52817/#[key]",
  ],
  [
    "The supervisor on this computer gave a pairing link, but pairing failed: https://192.168.1.20:8443/#first=ab12&pin=1234&connect=brave-otter-42.connect.yourcanvas.ai&connectKey=9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
    "The supervisor on this computer gave a pairing link, but pairing failed: https://[address]:8443/#[key]",
  ],
  [
    "2026-12-08T09:20:45.006Z https://brave-otter-42.connect.yourcanvas.ai: connect ETIMEDOUT; trying the next address.",
    "2026-12-08T09:20:45.006Z https://[name].connect.yourcanvas.ai: connect ETIMEDOUT; trying the next address.",
  ],
  [
    "Setting up this Mac: a port Your Canvas uses is taken here, so it takes another (7300 7301).",
    "Setting up this Mac: a port Your Canvas uses is taken here, so it takes another (7300 7301).",
  ],
  [
    "The app's update to release 0.0.41 failed: request to https://yourcanvas.ai/releases/0.0.41/Your%20Canvas.dmg?sig=abc failed",
    "The app's update to release 0.0.41 failed: request to https://yourcanvas.ai/releases/0.0.41/Your%20Canvas.dmg?[key] failed",
  ],
];

const SECRETS: [string, string][] = [
  ["Authorization: Bearer abc.def-ghi_jkl", "Authorization: [key]"],
  ["sent with Bearer sk_live_51HxYzAbCdEf", "sent with Bearer [key]"],
  ["Cookie: __Secure-session=abc123; theme=dark", "Cookie: [key]"],
  ["Set-Cookie: sid=9f8e7d; HttpOnly", "Set-Cookie: [key]"],
  ["got eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIxMjMifQ.c2lnbmF0dXJl back", "got [key] back"],
  ["-----BEGIN PRIVATE KEY-----\nMC4CAQAwBQYDK2VwBCIEIA\n-----END PRIVATE KEY----- done", "[key] done"],
  ['{"password":"hunter2","name":"x"}', '{"password":"[key]","name":"x"}'],
  ["password=hunter2&user=me", "password=[key]&user=me"],
  ["client_secret: s3cr3t-value", "client_secret: [key]"],
  ["connectKey=9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08", "connectKey=[key]"],
  ["mail robin.taylor@example.org about it", "mail [address] about it"],
  ["token 0123456789abcdef0123456789abcdef01234567 kept", "token [key] kept"],
  ["blob Zm9vYmFyYmF6cXV4MTIzNDU2Nzg5MDEyMzQ1Njc4OTA= end", "blob [key] end"],
  ["https://user:pw@example.com/x", "https://[key]@[address]/x"],
  ["ws://10.0.0.7:7300/events?token=abc", "ws://[address]:7300/events?[key]"],
];

const KEPT = [
  "2026-12-08T08:46:34.870Z Release 0.0.41 runs: both engines ran steadily after the update.",
  "The front door listens on loopback, port 8443.",
  "The relay at 127.0.0.1:7400 and [::1]:7400 answered.",
  "The widget weather-utrecht was liked in the gallery from the device [name] (aa11bb22cc33dd44ee55ff6677889900).",
  "The list of widgets was fetched from the gallery: 64 widgets.",
  "The account service no longer knows the name of this home: Connect stopped.",
  "/Users/Shared/yourcanvas and /Users/[name]/x",
  "The yourcanvas-assistant-engine/dist/main.js runtime/current/yourcanvas-connection-engine/Protocol2/index.js",
  "Times 08:02:11 and 15:00:00 and a MAC aa:bb:cc:dd:ee:ff stay.",
];

test("the home's own log lines lose their keys, names and addresses", () => {
  for (const [line, want] of HOME) assert.equal(scrub(line, { names: NAMES }), want);
});

test("the app's own log lines lose their keys, names and addresses", () => {
  for (const [line, want] of APP) assert.equal(scrub(line, { names: NAMES }), want);
});

test("keys, tokens, cookies, passwords and emails are taken out", () => {
  for (const [line, want] of SECRETS) assert.equal(scrub(line), want);
});

test("what holds nothing private stays as it is", () => {
  for (const line of KEPT) assert.equal(scrub(line), line);
});

test("scrubbing twice gives what scrubbing once gave", () => {
  for (const [line] of [...HOME, ...APP, ...SECRETS]) {
    const once = scrub(line, { names: NAMES });
    assert.equal(scrub(once, { names: NAMES }), once);
    assert.equal(scrub(once), once);
  }
});

test("a name is taken out wherever it stands, the longest first, whatever its case", () => {
  assert.equal(scrub("THUIS AAN DE GRACHT runs; Thuis is fine", { names: ["Thuis aan de gracht", "Thuis aan"] }), "[name] runs; Thuis is fine");
  assert.equal(scrub("a (b) c", { names: ["(b)", "a"] }), "a [name] c");
});

test("the marks are what MARK_PATTERN finds", () => {
  assert.deepEqual(scrub("Bearer abcdefgh at 10.1.2.3 by “Pim”").match(MARK_PATTERN), ["[key]", "[address]", "[name]"]);
});

test("scrubLines keeps the last 200 lines, each scrubbed", () => {
  const lines = Array.from({ length: 250 }, (_, i) => `line ${i} at 10.0.0.${i % 250}`);
  const out = scrubLines(lines);
  assert.equal(out.length, DIAGNOSIS_LINES);
  assert.equal(out[0], "line 50 at [address]");
});

test("a long line is cut and still scrubbed in good time, and lines stay apart", () => {
  const long = `${"a.".repeat(50_000)} 10.0.0.1`;
  const started = performance.now();
  const out = scrub(`${long}\nnext at 10.0.0.2`);
  assert.ok(performance.now() - started < 1000);
  const [first, second] = out.split("\n");
  assert.equal(first!.length, LINE_CHARS + 1);
  assert.equal(second, "next at [address]");
});

test("a key across lines goes whole, also its last short line, and also when it began before the last 200", () => {
  const pem = ["-----BEGIN RSA PRIVATE KEY-----", "MIIEowIBAAKCAQEAu1SU1LfVLPHCozMxH2Mo4lgOEePzNm0tRgeLezV6ffAt0gunVTLw7onLRnrq0", "aBcD12eFgH34", "-----END RSA PRIVATE KEY-----"];
  assert.deepEqual(scrubLines(["before", ...pem, "after"]), ["before", "[key]", "after"]);
  const long = [...pem.slice(0, 2), ...Array.from({ length: 250 }, () => "aBcD12eFgH34"), pem[3]!, "after"];
  assert.deepEqual(scrubLines(long), ["[key]", "after"]);
});
