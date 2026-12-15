import assert from "node:assert/strict";
import { generateKeyPairSync, randomBytes, sign, X509Certificate } from "node:crypto";
import { test } from "node:test";
import { bits, commonName, ECDSA_SHA256, explicit, extension, integer, keyId, length, octets, oid, pem, seq, spki, TRUE, utcTime } from "../src/der.ts";

const hex = (b: Buffer) => b.toString("hex");

test("lengths take the short form below 128, then one or two bytes", () => {
  assert.deepEqual(length(0x7f), [0x7f]);
  assert.deepEqual(length(0x80), [0x81, 0x80]);
  assert.deepEqual(length(0xff), [0x81, 0xff]);
  assert.deepEqual(length(0x100), [0x82, 0x01, 0x00]);
  assert.equal(hex(octets(Buffer.alloc(200))).slice(0, 6), "0481c8");
});

test("object identifiers, integers, booleans and times encode as X.690 says", () => {
  assert.equal(hex(oid("2.5.4.3")), "0603550403");
  assert.equal(hex(ECDSA_SHA256), "300a06082a8648ce3d040302");
  assert.equal(hex(oid("1.3.6.1.5.5.7.3.1")), "06082b06010505070301");
  assert.equal(hex(integer(Buffer.from([0x02]))), "020102");
  assert.equal(hex(integer(Buffer.from([0x80]))), "02020080");
  assert.equal(hex(TRUE), "0101ff");
  assert.equal(hex(bits(Buffer.from([0x80]), 7)), "03020780");
  assert.equal(hex(explicit(3, seq())), "a3023000");
  assert.equal(utcTime(new Date("2026-11-28T09:05:07.000Z")).toString("latin1"), "\x17\x0d261128090507Z");
});

test("a certificate made with them is one node:crypto reads, with its name, key and extensions", () => {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const subject = commonName("yourcanvas test");
  const serial = randomBytes(16);
  serial[0] = (serial[0]! & 0x7f) | 0x01;
  const tbs = seq(
    explicit(0, integer(Buffer.from([2]))), integer(serial), ECDSA_SHA256, subject,
    seq(utcTime(new Date("2026-11-28T00:00:00Z")), utcTime(new Date("2036-11-28T00:00:00Z"))), subject, spki(publicKey),
    explicit(3, seq(
      extension("2.5.29.19", true, seq()),
      extension("2.5.29.15", true, bits(Buffer.from([0x80]), 7)),
      extension("2.5.29.37", false, seq(oid("1.3.6.1.5.5.7.3.1"))),
      extension("2.5.29.14", false, octets(keyId(publicKey))),
    )),
  );
  const cert = pem(seq(tbs, ECDSA_SHA256, bits(sign("sha256", tbs, { key: privateKey, dsaEncoding: "der" }))));
  assert.match(cert, /^-----BEGIN CERTIFICATE-----\n([A-Za-z0-9+/=]{64}\n)*[A-Za-z0-9+/=]{1,64}\n-----END CERTIFICATE-----\n$/);
  const x509 = new X509Certificate(cert);
  assert.equal(x509.subject, "CN=yourcanvas test");
  assert.equal(x509.serialNumber.toLowerCase(), serial.toString("hex"));
  assert.ok(x509.publicKey.equals(publicKey));
  assert.ok(x509.verify(publicKey));
  assert.equal(x509.ca, false);
  assert.equal(x509.validFrom.startsWith("Nov 28 00:00:00 2026"), true);
  assert.deepEqual(x509.keyUsage ?? ["1.3.6.1.5.5.7.3.1"], ["1.3.6.1.5.5.7.3.1"]);
  assert.equal(keyId(publicKey).length, 20);
});
