import { createHash } from "node:crypto";
/** A DER length: short form below 128, else one or two bytes (a certificate is under 64 KiB). */
export const length = (n) => (n < 0x80 ? [n] : n < 0x100 ? [0x81, n] : [0x82, n >> 8, n & 0xff]);
export const tlv = (tag, ...parts) => {
    const body = Buffer.concat(parts);
    return Buffer.concat([Buffer.from([tag, ...length(body.length)]), body]);
};
export const seq = (...parts) => tlv(0x30, ...parts);
export const set = (...parts) => tlv(0x31, ...parts);
/** A positive INTEGER from its big-endian bytes: a zero byte first when the top bit is set. */
export const integer = (bytes) => tlv(0x02, bytes[0] & 0x80 ? Buffer.concat([Buffer.from([0]), bytes]) : bytes);
export const bits = (bytes, unused = 0) => tlv(0x03, Buffer.from([unused]), bytes);
export const octets = (bytes) => tlv(0x04, bytes);
export const TRUE = tlv(0x01, Buffer.from([0xff]));
export const explicit = (n, inner) => tlv(0xa0 + n, inner);
export function oid(dotted) {
    const [a, b, ...rest] = dotted.split(".").map(Number);
    const bytes = [40 * a + b];
    for (const n of rest) {
        const groups = [n & 0x7f];
        for (let v = n >> 7; v > 0; v >>= 7)
            groups.unshift((v & 0x7f) | 0x80);
        bytes.push(...groups);
    }
    return tlv(0x06, Buffer.from(bytes));
}
/** UTCTime, YYMMDDHHMMSSZ (good until 2049). */
export const utcTime = (date) => tlv(0x17, Buffer.from(date.toISOString().replace(/[-:T]/g, "").slice(2, 14) + "Z"));
/** A name of one common name, as UTF8String. */
export const commonName = (cn) => seq(set(seq(oid("2.5.4.3"), tlv(0x0c, Buffer.from(cn)))));
export const extension = (id, critical, value) => seq(oid(id), ...(critical ? [TRUE] : []), octets(value));
/** The algorithm identifier of ECDSA with SHA-256. */
export const ECDSA_SHA256 = seq(oid("1.2.840.10045.4.3.2"));
/** The public key as a SubjectPublicKeyInfo, DER. */
export const spki = (key) => key.export({ type: "spki", format: "der" });
/** The key identifier of a P-256 key: SHA-1 of the 65 bytes of the public key (RFC 5280, method 1). */
export const keyId = (key) => createHash("sha1").update(spki(key).subarray(-65)).digest();
/** A certificate's DER as PEM, 64 characters a line. */
export const pem = (der) => `-----BEGIN CERTIFICATE-----\n${der.toString("base64").replace(/.{64}/g, "$&\n").replace(/\n?$/, "\n")}-----END CERTIFICATE-----\n`;
