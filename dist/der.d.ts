import { type KeyObject } from "node:crypto";
/** A DER length: short form below 128, else one or two bytes (a certificate is under 64 KiB). */
export declare const length: (n: number) => number[];
export declare const tlv: (tag: number, ...parts: Buffer[]) => Buffer;
export declare const seq: (...parts: Buffer[]) => Buffer;
export declare const set: (...parts: Buffer[]) => Buffer;
/** A positive INTEGER from its big-endian bytes: a zero byte first when the top bit is set. */
export declare const integer: (bytes: Buffer) => Buffer;
export declare const bits: (bytes: Buffer, unused?: number) => Buffer;
export declare const octets: (bytes: Buffer) => Buffer;
export declare const TRUE: Buffer;
export declare const explicit: (n: number, inner: Buffer) => Buffer;
export declare function oid(dotted: string): Buffer;
/** UTCTime, YYMMDDHHMMSSZ (good until 2049). */
export declare const utcTime: (date: Date) => Buffer;
/** A name of one common name, as UTF8String. */
export declare const commonName: (cn: string) => Buffer;
export declare const extension: (id: string, critical: boolean, value: Buffer) => Buffer;
/** The algorithm identifier of ECDSA with SHA-256. */
export declare const ECDSA_SHA256: Buffer;
/** The public key as a SubjectPublicKeyInfo, DER. */
export declare const spki: (key: KeyObject) => Buffer;
/** The key identifier of a P-256 key: SHA-1 of the 65 bytes of the public key (RFC 5280, method 1). */
export declare const keyId: (key: KeyObject) => Buffer;
/** A certificate's DER as PEM, 64 characters a line. */
export declare const pem: (der: Buffer) => string;
