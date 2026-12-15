import assert from "node:assert/strict";
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from "node:crypto";
import { test } from "node:test";
import { canonical } from "../src/canonical.ts";
import {
  CLOCK_WINDOW_MS, cryptoKeySigner, HEADERS, importPublicKey, newNonce, OLDEST_PROTOCOL, PROTOCOL, PROTOCOL_HEADER, protocolDiffers, readSignatureHeaders, sha256hex, signatureHeaders,
  signedBytes, verifyBytes, verifyRequest, withinClockWindow, type SignatureHeaders,
} from "../src/signing.ts";

// An Ed25519 key of the RFC 8032 test vectors (section 7.1, test 1).
const JWK = { kty: "OKP", crv: "Ed25519", d: "nWGxne_9WmC6hEr0kuwsxERJxWl7MmkZcDusAxyuf2A", x: "11qYAYKxCrfVS_7TyWQHOg7hcvPapiMlrwIaaPcHURo" };
const privateKey = createPrivateKey({ key: JWK, format: "jwk" });
const signer = cryptoKeySigner(privateKey.toCryptoKey("Ed25519", false, ["sign"]));
const PUBLIC = JWK.x;

const request = { method: "POST", path: "/actions/act-1/approve?wait=1", body: '{"fields":"x"}' };
const signedAt = 1_764_000_000_000;

async function signed(over: Partial<typeof request> = {}, key = signer, device = "dev-1") {
  const r = { ...request, ...over };
  return signatureHeaders(key, device, r.method, r.path, r.body, { time: signedAt, nonce: "AAAAAAAAAAAAAAAAAAAAAAAA" });
}

test("a device signs the canonical JSON of the method, the path as sent, the body's SHA-256, time, nonce and device", async () => {
  const fields = { method: "POST", path: "/x?a=1", body: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", time: 5, nonce: "n", device: "d" };
  assert.equal(new TextDecoder().decode(signedBytes(fields)), canonical(fields));
  assert.equal(await sha256hex(""), fields.body);
  assert.equal(await sha256hex(new TextEncoder().encode("Hoi")), createHash("sha256").update("Hoi").digest("hex"));
});

test("the headers carry the device, time, nonce and a signature node:crypto checks over the same bytes", async () => {
  const headers = await signed();
  assert.deepEqual(Object.keys(headers).sort(), [HEADERS.device, HEADERS.nonce, HEADERS.signature, HEADERS.time, PROTOCOL_HEADER].sort());
  assert.equal(headers[PROTOCOL_HEADER], String(PROTOCOL));
  assert.equal(headers[HEADERS.device], "dev-1");
  assert.equal(headers[HEADERS.time], String(signedAt));
  const bytes = signedBytes({ ...request, body: createHash("sha256").update(request.body).digest("hex"), time: signedAt, nonce: "AAAAAAAAAAAAAAAAAAAAAAAA", device: "dev-1" });
  // Ed25519 is deterministic: WebCrypto gives the signature node:crypto gives.
  assert.equal(headers[HEADERS.signature], sign(null, bytes, privateKey).toString("base64url"));
  assert.ok(verify(null, bytes, createPublicKey(privateKey), Buffer.from(headers[HEADERS.signature]!, "base64url")));
});

test("the protocol number a request says: one from OLDEST_PROTOCOL to PROTOCOL passes, one outside or none is refused with the range", async () => {
  assert.ok(OLDEST_PROTOCOL <= PROTOCOL);
  assert.equal(protocolDiffers(await signed()), undefined);
  for (let n = OLDEST_PROTOCOL; n <= PROTOCOL; n++) assert.equal(protocolDiffers({ [PROTOCOL_HEADER]: String(n) }), undefined, String(n));
  const refused = (sent: number | null) => ({ code: "protocol differs", sent, reads: PROTOCOL, oldest: OLDEST_PROTOCOL });
  assert.deepEqual(protocolDiffers({ [PROTOCOL_HEADER]: String(PROTOCOL + 1) }), refused(PROTOCOL + 1));
  assert.deepEqual(protocolDiffers({ [PROTOCOL_HEADER]: String(OLDEST_PROTOCOL - 1) }), refused(OLDEST_PROTOCOL - 1));
  for (const v of [undefined, "", "one", "1.0", ["1"]]) assert.deepEqual(protocolDiffers({ [PROTOCOL_HEADER]: v }), refused(null), String(v));
});

test("a signed request passes the check against its device's public key", async () => {
  const read = readSignatureHeaders(await signed()) as SignatureHeaders;
  assert.deepEqual(read, { device: "dev-1", time: signedAt, nonce: "AAAAAAAAAAAAAAAAAAAAAAAA", signature: read.signature });
  assert.equal(await verifyRequest(PUBLIC, request, read), true);
  assert.equal(await verifyRequest(PUBLIC, { ...request, body: new TextEncoder().encode(request.body) }, read), true);
});

test("a request altered after signing fails the check: its method, path, query or body", async () => {
  const read = readSignatureHeaders(await signed()) as SignatureHeaders;
  for (const altered of [{ method: "GET" }, { path: "/actions/act-2/approve?wait=1" }, { path: "/actions/act-1/approve" }, { body: '{"fields":"y"}' }, { body: "" }]) {
    assert.equal(await verifyRequest(PUBLIC, { ...request, ...altered }, read), false, JSON.stringify(altered));
  }
  for (const field of ["device", "time", "nonce"] as const) {
    const other = { ...read, [field]: field === "time" ? signedAt + 1 : "BBBBBBBBBBBBBBBBBBBBBBBB" };
    assert.equal(await verifyRequest(PUBLIC, request, other), false, field);
  }
});

test("a signature by another key fails the check", async () => {
  const other = cryptoKeySigner(generateKeyPairSync("ed25519").privateKey.toCryptoKey("Ed25519", false, ["sign"]));
  const read = readSignatureHeaders(await signed({}, other)) as SignatureHeaders;
  assert.equal(await verifyRequest(PUBLIC, request, read), false);
});

test("headers left out read as unsigned, headers not of their form as malformed", async () => {
  const headers = await signed();
  assert.equal(readSignatureHeaders({}), "unsigned");
  for (const name of Object.values(HEADERS)) {
    assert.equal(readSignatureHeaders({ ...headers, [name]: undefined }), "unsigned", name);
    assert.equal(readSignatureHeaders({ ...headers, [name]: [headers[name]!] }), "unsigned", `${name} twice`);
  }
  for (const [name, value] of [[HEADERS.time, "12a"], [HEADERS.time, "1".repeat(17)], [HEADERS.nonce, "short"], [HEADERS.nonce, "A".repeat(129)],
    [HEADERS.nonce, "AAAAAAAAAAAAAAAA+"], [HEADERS.signature, "A".repeat(85)], [HEADERS.signature, `${"A".repeat(85)}=`]] as const) {
    assert.equal(readSignatureHeaders({ ...headers, [name]: value }), "malformed", `${name} ${value}`);
  }
});

test("a key that is not a raw Ed25519 key in base64url checks nothing", async () => {
  const read = readSignatureHeaders(await signed()) as SignatureHeaders;
  for (const key of ["", PUBLIC.slice(1), `${PUBLIC}A`, PUBLIC.replace("_", "/"), "-".repeat(43)]) {
    assert.equal(await verifyRequest(key, request, read), false, key);
  }
  assert.equal(await importPublicKey(PUBLIC.slice(2)), undefined);
  assert.ok(await importPublicKey(PUBLIC));
});

test("an approval's signature over the fields' bytes is checked with the same key", async () => {
  const fields = new TextEncoder().encode('{"digest":"d1","nonce":"n-1"}');
  const signature = await signer.sign(fields);
  assert.equal(signature, sign(null, fields, privateKey).toString("base64url"));
  assert.equal(await verifyBytes(PUBLIC, fields, signature), true);
  assert.equal(await verifyBytes(PUBLIC, new TextEncoder().encode('{"digest":"d2","nonce":"n-1"}'), signature), false);
  assert.equal(await verifyBytes(PUBLIC, fields, signature.slice(0, -2)), false);
});

test("the time is good within two minutes of the clock, either way", () => {
  assert.equal(CLOCK_WINDOW_MS, 120_000);
  assert.equal(withinClockWindow(signedAt, signedAt + CLOCK_WINDOW_MS), true);
  assert.equal(withinClockWindow(signedAt, signedAt - CLOCK_WINDOW_MS), true);
  assert.equal(withinClockWindow(signedAt, signedAt + CLOCK_WINDOW_MS + 1), false);
  assert.equal(withinClockWindow(signedAt + CLOCK_WINDOW_MS + 1, signedAt), false);
});

test("each nonce is new, and of the form the check takes", () => {
  const a = newNonce();
  assert.match(a, /^[A-Za-z0-9_-]{24}$/);
  assert.notEqual(a, newNonce());
});
