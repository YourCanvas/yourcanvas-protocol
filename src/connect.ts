import { isPublicKey, utf8 } from "./signing.ts";

/** The name's alphabet: no vowels, so a name spells no word. */
export const NAME_ALPHABET = "bcdfghjkmnpqrstvwxyz23456789";
/** How many characters a name has (57 bits). */
export const NAME_LENGTH = 12;
const NAME = new RegExp(`^[${NAME_ALPHABET}]{${NAME_LENGTH}}$`);

/** Whether `name` is a Connect name: 12 characters of NAME_ALPHABET, lower case, exactly as the account service makes them. */
export const isConnectName = (name: unknown): name is string => typeof name === "string" && NAME.test(name);

/** How many random bytes makeConnectName is given: enough that it never runs short in practice (1 in 2^200). */
export const NAME_RANDOM_BYTES = 64;

/**
 * A new name from random bytes (`crypto.getRandomValues(new Uint8Array(NAME_RANDOM_BYTES))`): each byte below the
 * largest multiple of the alphabet's length picks one character, the others are skipped, so every character is as
 * likely as the next. Throws when the bytes run short, never returns a shorter name.
 */
export function makeConnectName(random: Uint8Array): string {
  const below = 256 - (256 % NAME_ALPHABET.length);
  let name = "";
  for (const b of random) {
    if (b >= below) continue;
    name += NAME_ALPHABET[b % NAME_ALPHABET.length];
    if (name.length === NAME_LENGTH) return name;
  }
  throw new RangeError("Too few random bytes for a Connect name.");
}

/** The TLS exporter's label for the tunnel's greeting, and how many bytes of it the greeting covers. */
export const TUNNEL_EXPORTER_LABEL = "EXPORTER-yourcanvas-connect-tunnel";
export const TUNNEL_EXPORTER_BYTES = 32;
/** The ALPN of the tunnel's control connection. */
export const TUNNEL_ALPN = "yc-tunnel/1";
/** The ALPN of a data connection: TLS 1.3 to the relay's own name and key, as the control connection. */
export const DATA_ALPN = "yc-data/1";

/** How far a signed call's time (`at`) may be from the account service's clock, either way. */
export const CONNECT_CLOCK_WINDOW_MS = 2 * 60_000;

/** The first line of each text, its version the number at its end; a text of another version is another first line. */
export const PROOF_FIRST_LINES = {
  tunnel: "yourcanvas connect tunnel 1",
  ticket: "yourcanvas connect ticket 1",
  nameGiven: "yourcanvas connect name given 1",
  challengeSet: "yourcanvas connect challenge set 1",
  challengeCleared: "yourcanvas connect challenge cleared 1",
  nameFreed: "yourcanvas connect name freed 1",
} as const;

function need(ok: boolean, what: string): void {
  if (!ok) throw new TypeError(`Not a Connect ${what}.`);
}

const isAt = (at: unknown): at is number => typeof at === "number" && Number.isSafeInteger(at) && at >= 0;

const lines = (...parts: string[]): Uint8Array => utf8(parts.join("\n"));

/**
 * The tunnel's greeting: `yourcanvas connect tunnel 1\n` and the 32 bytes of this TLS connection's exporter
 * (TUNNEL_EXPORTER_LABEL, no context), so the proof is good on this one connection only.
 */
export function tunnelGreetingBytes(exporter: Uint8Array): Uint8Array {
  need(exporter instanceof Uint8Array && exporter.length === TUNNEL_EXPORTER_BYTES, "TLS exporter value (32 bytes)");
  const head = utf8(`${PROOF_FIRST_LINES.tunnel}\n`);
  const out = new Uint8Array(head.length + exporter.length);
  out.set(head);
  out.set(exporter, head.length);
  return out;
}

/** A ticket asked for (POST /api/connect/ticket): `yourcanvas connect ticket 1\n<name>\n<at>`, `at` in milliseconds since 1970. */
export function ticketProofBytes(name: string, at: number): Uint8Array {
  need(isConnectName(name), "name");
  need(isAt(at), "time");
  return lines(PROOF_FIRST_LINES.ticket, name, String(at));
}

/**
 * A name asked for (POST /api/connect/homes), with the host's account token beside it: there is no name yet, so it
 * carries the Connect key's public half (raw Ed25519, base64url): `yourcanvas connect name given 1\n<key>\n<at>`.
 */
export function nameGivenProofBytes(key: string, at: number): Uint8Array {
  need(isPublicKey(key), "key");
  need(isAt(at), "time");
  return lines(PROOF_FIRST_LINES.nameGiven, key, String(at));
}

/** A challenge set (PUT /api/connect/homes/<name>/challenge): `yourcanvas connect challenge set 1\n<name>\n<at>\n<value>`. */
export function challengeSetProofBytes(name: string, at: number, value: string): Uint8Array {
  need(isConnectName(name), "name");
  need(isAt(at), "time");
  need(isChallengeValue(value), "challenge value");
  return lines(PROOF_FIRST_LINES.challengeSet, name, String(at), value);
}

/** A challenge cleared (DELETE /api/connect/homes/<name>/challenge): `yourcanvas connect challenge cleared 1\n<name>\n<at>`. */
export function challengeClearedProofBytes(name: string, at: number): Uint8Array {
  need(isConnectName(name), "name");
  need(isAt(at), "time");
  return lines(PROOF_FIRST_LINES.challengeCleared, name, String(at));
}

/** A name freed by its home (DELETE /api/connect/homes/<name>): `yourcanvas connect name freed 1\n<name>\n<at>`. */
export function nameFreedProofBytes(name: string, at: number): Uint8Array {
  need(isConnectName(name), "name");
  need(isAt(at), "time");
  return lines(PROOF_FIRST_LINES.nameFreed, name, String(at));
}

/** Whether `value` is a DNS-01 challenge's TXT value: 43 base64url characters (SHA-256, base64url). */
export const isChallengeValue = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);

/** The ticket's `aud`. */
export const TICKET_AUDIENCE = "connect";
/** How long a ticket lives at most: `exp` is at most this many seconds after `iat`. */
export const TICKET_SECONDS = 600;

/** The limits of one home, in its ticket, so the relay needs no settings per home. */
export interface ConnectLimits {
  /** Connections open at once. */
  connections: number;
  /** Connections open at once from one address (an IPv6 address by its /64). */
  connectionsPerAddress: number;
  /** Bytes a day, both ways together, until midnight UTC. */
  bytesPerDay: number;
  /** New connections a second, with `connectionsBurst` at a burst. */
  connectionsPerSecond: number;
  connectionsBurst: number;
  /** Bits a second each way, with `burstBytes` at a burst. */
  bitsPerSecond: number;
  burstBytes: number;
  /** Seconds a connection may go without a byte either way. */
  idleSeconds: number;
}

export const TEST_LIMITS: Readonly<ConnectLimits> = Object.freeze({
  connections: 64,
  connectionsPerAddress: 24,
  bytesPerDay: 20_000_000_000,
  connectionsPerSecond: 20,
  connectionsBurst: 100,
  bitsPerSecond: 10_000_000,
  burstBytes: 2_000_000,
  idleSeconds: 600,
});

const LIMIT_KEYS = Object.keys(TEST_LIMITS) as Array<keyof ConnectLimits>;

/** A ticket's claims (a JWT, EdDSA, signed by the account service). It names no account, only the name. */
export interface TicketClaims {
  /** The account service's public URL. */
  iss: string;
  aud: typeof TICKET_AUDIENCE;
  sub: string;
  /** The Connect key's public half: raw Ed25519, base64url. */
  cnf: string;
  /** Seconds since 1970. */
  iat: number;
  exp: number;
  lim: ConnectLimits;
}

/** A ticket whose claims are not of their shape, or not for this issuer or this time; the message says which. */
export class TicketInvalid extends Error {}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0;
const isSeconds = (v: unknown): v is number => isCount(v) && v < 10_000_000_000;
const onlyKeys = (v: Record<string, unknown>, keys: readonly string[]): boolean => Object.keys(v).every((k) => keys.includes(k)) && keys.every((k) => k in v);

function isIssuer(issuer: unknown): issuer is string {
  if (typeof issuer !== "string") return false;
  try {
    const url = new URL(issuer);
    return url.protocol === "https:" && url.origin === issuer;
  } catch {
    return false;
  }
}

/**
 * A ticket's claims (the JWT's payload, its signature already checked against the account service's keys), checked
 * strictly: exactly these claims, each of its form, `exp` after `iat` by at most TICKET_SECONDS. With `issuer`, `iss`
 * must be it; with `now` (milliseconds), the ticket must not have run out and not be made in the future (beyond the
 * clock window). Throws TicketInvalid.
 */
export function ticketClaims(payload: unknown, { issuer, now }: { issuer?: string; now?: number } = {}): TicketClaims {
  const refuse = (why: string): never => {
    throw new TicketInvalid(`The ticket is not valid: ${why}.`);
  };
  if (!isObject(payload)) return refuse("its claims are not an object");
  if (!onlyKeys(payload, ["iss", "aud", "sub", "cnf", "iat", "exp", "lim"])) return refuse("it has other claims than iss, aud, sub, cnf, iat, exp and lim");
  const { iss, aud, sub, cnf, iat, exp, lim } = payload;
  if (!isIssuer(iss)) refuse("iss is not an https origin");
  if (issuer !== undefined && iss !== issuer) refuse("iss is another issuer");
  if (aud !== TICKET_AUDIENCE) refuse(`aud is not ${TICKET_AUDIENCE}`);
  if (!isConnectName(sub)) refuse("sub is not a name");
  if (!isPublicKey(cnf)) refuse("cnf is not a raw Ed25519 key in base64url");
  if (!isSeconds(iat) || !isSeconds(exp)) return refuse("iat or exp is not a time in seconds");
  if (exp <= iat || exp - iat > TICKET_SECONDS) refuse(`exp is not after iat by at most ${TICKET_SECONDS} seconds`);
  if (!isObject(lim) || !onlyKeys(lim, LIMIT_KEYS) || !LIMIT_KEYS.every((k) => isCount(lim[k]))) refuse("lim is not the limits, each a whole number above 0");
  const limits = lim as unknown as ConnectLimits;
  if (limits.connectionsPerAddress > limits.connections) refuse("lim allows more connections from one address than in all");
  if (now !== undefined) {
    if (exp * 1000 <= now) refuse("it has run out");
    if (iat * 1000 > now + CONNECT_CLOCK_WINDOW_MS) refuse("it is made in the future");
  }
  return { iss: iss as string, aud: TICKET_AUDIENCE, sub: sub as string, cnf: cnf as string, iat, exp, lim: { ...limits } };
}

function hostOf(value: unknown): URL | undefined {
  if (typeof value !== "string" || value === "" || /[/?#@\\\s]/.test(value)) return undefined;
  try {
    const url = new URL(`https://${value}`);
    return url.host === value && url.port !== "0" ? url : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The name in a link's `connect` value, `<name>.<the Connect domain>[:port]` (`b2c3d4f5g6h7.connect.yourcanvas.ai:9443`
 * in the test); undefined when the value is not one: the first label is a name, two labels or more follow.
 */
export function connectNameIn(value: unknown): string | undefined {
  const url = hostOf(value);
  const labels = url?.hostname.split(".") ?? [];
  return labels.length >= 3 && isConnectName(labels[0]) && labels.every((l) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(l)) ? labels[0] : undefined;
}

/** Whether a link's `home` value is the home network's `host[:port]` (`pi4.local:7443`, an IPv4 or a bracketed IPv6 address). */
export const isHomeAddress = (value: unknown): value is string => hostOf(value) !== undefined;

/** Whether a link's `connectKey` is the SHA-256 of the Connect certificate's public key (its SubjectPublicKeyInfo): 64 lower-case hex. */
export const isConnectKey = (value: unknown): value is string => typeof value === "string" && /^[0-9a-f]{64}$/.test(value);

/** The most bytes of JSON one frame of the control connection holds. */
export const MAX_FRAME_BYTES = 8 * 1024;

/** Bytes on the tunnel that are not of their form: a frame or a first line cut short, too large, or malformed. */
export class TunnelInvalid extends Error {}

/** A frame of the control connection: four bytes of length (big-endian), then that many bytes of JSON, one object. */
export function encodeFrame(value: Record<string, unknown>): Uint8Array {
  if (!isObject(value)) throw new TypeError("A frame is one JSON object.");
  const body = utf8(JSON.stringify(value));
  if (body.length > MAX_FRAME_BYTES) throw new TunnelInvalid(`A frame is at most ${MAX_FRAME_BYTES} bytes of JSON; this one is ${body.length}.`);
  const out = new Uint8Array(4 + body.length);
  new DataView(out.buffer).setUint32(0, body.length);
  out.set(body, 4);
  return out;
}

const strictText = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });

/**
 * Reads the frames of a control connection as its bytes come: `push` gives every frame made whole by a chunk, in
 * order; `end`, when the connection ends, throws if a frame was cut short. Both throw TunnelInvalid for a length of 0
 * or above MAX_FRAME_BYTES (as soon as the four bytes are in, before the rest is waited for), for bytes that are not
 * UTF-8, or JSON that is not one object. After a throw the connection is to be closed: the reader takes nothing more.
 */
export class FrameReader {
  #held: Uint8Array = new Uint8Array(0);
  #broken = false;

  push(chunk: Uint8Array): Array<Record<string, unknown>> {
    if (this.#broken) throw new TunnelInvalid("The tunnel's frames were refused already.");
    const held = new Uint8Array(this.#held.length + chunk.length);
    held.set(this.#held);
    held.set(chunk, this.#held.length);
    const frames: Array<Record<string, unknown>> = [];
    let at = 0;
    try {
      while (held.length - at >= 4) {
        const size = new DataView(held.buffer, held.byteOffset + at, 4).getUint32(0);
        if (size === 0 || size > MAX_FRAME_BYTES) throw new TunnelInvalid(`A frame of ${size} bytes: it is 1 to ${MAX_FRAME_BYTES}.`);
        if (held.length - at - 4 < size) break;
        frames.push(frameValue(held.subarray(at + 4, at + 4 + size)));
        at += 4 + size;
      }
    } catch (error) {
      this.#broken = true;
      this.#held = new Uint8Array(0);
      throw error;
    }
    this.#held = held.slice(at);
    return frames;
  }

  end(): void {
    if (this.#held.length > 0) {
      this.#broken = true;
      throw new TunnelInvalid(`The connection ended inside a frame (${this.#held.length} bytes of it).`);
    }
  }
}

function frameValue(body: Uint8Array): Record<string, unknown> {
  let value: unknown;
  try {
    value = JSON.parse(strictText.decode(body));
  } catch {
    throw new TunnelInvalid("A frame that is not UTF-8 JSON.");
  }
  if (!isObject(value)) throw new TunnelInvalid("A frame that is not one JSON object.");
  return value;
}

/** Whether `token` is a data connection's one-time token: 32 random bytes, base64url (43 characters). */
export const isToken = (token: unknown): token is string => typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);

const DATA_LINE_HEAD = "YC1 ";
/** How long a data connection's first line is: `YC1 `, the token, `\n`. */
export const DATA_LINE_BYTES = DATA_LINE_HEAD.length + 43 + 1;

/** A data connection's first line, sent by the home inside its TLS: `YC1 <token>\n`. */
export function encodeDataLine(token: string): Uint8Array {
  if (!isToken(token)) throw new TypeError("Not a Connect token.");
  return utf8(`${DATA_LINE_HEAD}${token}\n`);
}

const isTokenByte = (b: number): boolean => (b >= 0x30 && b <= 0x39) || (b >= 0x41 && b <= 0x5a) || (b >= 0x61 && b <= 0x7a) || b === 0x2d || b === 0x5f;

/**
 * A data connection's first line read from the first bytes of a connection: the token and how many bytes the line
 * took (DATA_LINE_BYTES; what follows is not the line's), or undefined while the bytes so far could still become one.
 * Throws TunnelInvalid as soon as a byte cannot be the line's (a TLS hello's first byte included), so a reader
 * never waits for more of what is not a line. A connection that ends while it is undefined was cut short: refuse it.
 */
export function readDataLine(bytes: Uint8Array): { token: string; size: number } | undefined {
  const n = Math.min(bytes.length, DATA_LINE_BYTES);
  for (let i = 0; i < n; i++) {
    const b = bytes[i]!;
    const ok = i < DATA_LINE_HEAD.length ? b === DATA_LINE_HEAD.charCodeAt(i) : i < DATA_LINE_BYTES - 1 ? isTokenByte(b) : b === 0x0a;
    if (!ok) throw new TunnelInvalid("Not a data connection's first line.");
  }
  if (n < DATA_LINE_BYTES) return undefined;
  return { token: new TextDecoder().decode(bytes.subarray(DATA_LINE_HEAD.length, DATA_LINE_BYTES - 1)), size: DATA_LINE_BYTES };
}

// Each frame is one message with its `type`, and exactly the fields of that type. The home sends `ticket` first and
// again with a third of the ticket's life left; the relay answers each with `ok` or `refused`. A refused greeting is
// followed by the relay closing; a refused new ticket leaves the tunnel to end with the ticket it has. Either side
// sends `ping` every PING_INTERVAL_MS and closes after PING_TIMEOUT_MS without its `pong`. `bye` is the relay's last frame.

/** How many data connections wait at the relay per home, and so the most tokens in one message. */
export const WAITING_AT_MOST = 4;
/** How long a data connection waits at the relay before it is closed; the home dials a new one when one ends. */
export const WAITING_MS = 60_000;
export const PING_INTERVAL_MS = 20_000;
export const PING_TIMEOUT_MS = 10_000;
/** How long the relay holds a phone's connection while it asks for a waiting one with `want`. */
export const WANT_MS = 3_000;

/** The codes a relay refuses a ticket with, and those it says `bye` with. */
export const REFUSED_CODES = ["connect ticket refused", "connect proof refused", "connect replaced too often"] as const;
export const BYE_CODES = ["replaced", "ticket ended"] as const;

/** What the home sends on the control connection. */
export type HomeMessage =
  /** A ticket (a compact JWT) and the Connect key's signature over tunnelGreetingBytes of this connection, base64url. */
  | { type: "ticket"; ticket: string; proof: string }
  /** The home asks for `count` more tokens (1 to WAITING_AT_MOST). */
  | { type: "more"; count: number }
  | { type: "ping" }
  | { type: "pong" };

/** What the relay sends on the control connection. */
export type RelayMessage =
  /** The ticket is taken; `tokens` (none to WAITING_AT_MOST, each once) for data connections. */
  | { type: "ok"; tokens: string[] }
  | { type: "refused"; code: (typeof REFUSED_CODES)[number] }
  | { type: "tokens"; tokens: string[] }
  /** A phone waits and no data connection does: dial one with this token, at once. */
  | { type: "want"; token: string }
  | { type: "bye"; code: (typeof BYE_CODES)[number] }
  | { type: "ping" }
  | { type: "pong" };

const isJwt = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(v);
const isSignature = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{86}$/.test(v);
const isTokens = (v: unknown, least: number): v is string[] =>
  Array.isArray(v) && v.length >= least && v.length <= WAITING_AT_MOST && v.every(isToken) && new Set(v).size === v.length;
const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T => list.includes(v as T);

type Fields = Record<string, (m: Record<string, unknown>) => boolean>;
const HOME: Fields = {
  ticket: (m) => onlyKeys(m, ["type", "ticket", "proof"]) && isJwt(m.ticket) && isSignature(m.proof),
  more: (m) => onlyKeys(m, ["type", "count"]) && isCount(m.count) && (m.count as number) <= WAITING_AT_MOST,
  ping: (m) => onlyKeys(m, ["type"]),
  pong: (m) => onlyKeys(m, ["type"]),
};
const RELAY: Fields = {
  ok: (m) => onlyKeys(m, ["type", "tokens"]) && isTokens(m.tokens, 0),
  refused: (m) => onlyKeys(m, ["type", "code"]) && isOneOf(REFUSED_CODES, m.code),
  tokens: (m) => onlyKeys(m, ["type", "tokens"]) && isTokens(m.tokens, 1),
  want: (m) => onlyKeys(m, ["type", "token"]) && isToken(m.token),
  bye: (m) => onlyKeys(m, ["type", "code"]) && isOneOf(BYE_CODES, m.code),
  ping: (m) => onlyKeys(m, ["type"]),
  pong: (m) => onlyKeys(m, ["type"]),
};

function message(fields: Fields, frame: Record<string, unknown>, from: string): Record<string, unknown> {
  const type = frame.type;
  if (typeof type !== "string" || !Object.hasOwn(fields, type) || !fields[type]!(frame)) {
    throw new TunnelInvalid(`Not a message of the ${from}${typeof type === "string" ? ` (type ${JSON.stringify(type.slice(0, 40))})` : ""}.`);
  }
  return frame;
}

/** A frame from the home (FrameReader's), read as its message; throws TunnelInvalid for any other type or field. */
export const readHomeMessage = (frame: Record<string, unknown>): HomeMessage => message(HOME, frame, "home") as HomeMessage;
/** A frame from the relay, read as its message; throws TunnelInvalid for any other type or field. */
export const readRelayMessage = (frame: Record<string, unknown>): RelayMessage => message(RELAY, frame, "relay") as RelayMessage;

/** The frame of a home's message, checked as the relay reads it. */
export const encodeHomeMessage = (m: HomeMessage): Uint8Array => encodeFrame(readHomeMessage({ ...m }));
/** The frame of a relay's message, checked as the home reads it. */
export const encodeRelayMessage = (m: RelayMessage): Uint8Array => encodeFrame(readRelayMessage({ ...m }));

// Inside a joined data connection's TLS the relay writes one line before the phone's bytes: the phone's address and
// `\n`. IPv4 in dots, IPv6 as RFC 5952 writes it, an IPv4 address mapped into IPv6 as the IPv4 address, no zone, no
// port, so the home's limits per address count one phone once.

/** The longest line: an IPv6 address of eight full groups (39 characters) and `\n`. */
export const PHONE_LINE_MAX_BYTES = 40;

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

function ipv6Groups(text: string): number[] | undefined {
  const halves = text.split("::");
  if (halves.length > 2) return undefined;
  const part = (s: string, last: boolean): number[] | undefined => {
    if (s === "") return [];
    const out: number[] = [];
    const pieces = s.split(":");
    for (const [i, p] of pieces.entries()) {
      if (last && i === pieces.length - 1 && IPV4.test(p)) {
        const [a, b, c, d] = p.split(".").map(Number) as [number, number, number, number];
        out.push((a << 8) | b, (c << 8) | d);
      } else if (/^[0-9a-f]{1,4}$/.test(p)) out.push(parseInt(p, 16));
      else return undefined;
    }
    return out;
  };
  const head = part(halves[0]!, halves.length === 1);
  const tail = halves.length === 2 ? part(halves[1]!, true) : [];
  if (!head || !tail) return undefined;
  if (halves.length === 1) return head.length === 8 ? head : undefined;
  const zeros = 8 - head.length - tail.length;
  return zeros >= 1 ? [...head, ...new Array<number>(zeros).fill(0), ...tail] : undefined;
}

/** An IP address in its one way to be written (see above); undefined for anything else. */
export function phoneAddress(address: unknown): string | undefined {
  if (typeof address !== "string") return undefined;
  if (IPV4.test(address)) return address;
  const groups = ipv6Groups(address.toLowerCase());
  if (!groups) return undefined;
  if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) return [groups[6]! >> 8, groups[6]! & 0xff, groups[7]! >> 8, groups[7]! & 0xff].join(".");
  let best = -1;
  let bestLength = 1;
  for (let i = 0; i < 8; ) {
    let j = i;
    while (j < 8 && groups[j] === 0) j++;
    if (j - i > bestLength) [best, bestLength] = [i, j - i];
    i = j === i ? i + 1 : j;
  }
  const hex = groups.map((g) => g.toString(16));
  return best < 0 ? hex.join(":") : `${hex.slice(0, best).join(":")}::${hex.slice(best + bestLength).join(":")}`;
}

/** The relay's line for a phone at `address` (as a socket gives it: IPv4, IPv6, or IPv4 mapped into IPv6). */
export function encodePhoneLine(address: string): Uint8Array {
  const written = phoneAddress(address);
  if (!written) throw new TypeError("Not an IP address.");
  return utf8(`${written}\n`);
}

const isAddressByte = (b: number): boolean => (b >= 0x30 && b <= 0x3a) || (b >= 0x61 && b <= 0x66) || b === 0x2e;

/**
 * The relay's line read from the first bytes of a joined data connection: the phone's address and how many bytes the
 * line took (what follows is the phone's), or undefined while the bytes so far could still become one. Throws
 * TunnelInvalid for a byte that cannot be in it, no `\n` within PHONE_LINE_MAX_BYTES, or an address not written in its
 * one way. A connection that ends while it is undefined was cut short: refuse it.
 */
export function readPhoneLine(bytes: Uint8Array): { address: string; size: number } | undefined {
  const n = Math.min(bytes.length, PHONE_LINE_MAX_BYTES);
  for (let i = 0; i < n; i++) {
    if (bytes[i] === 0x0a) {
      const address = new TextDecoder().decode(bytes.subarray(0, i));
      if (phoneAddress(address) !== address) throw new TunnelInvalid("The phone's address is not written in its one way.");
      return { address, size: i + 1 };
    }
    if (!isAddressByte(bytes[i]!)) throw new TunnelInvalid("Not the relay's line with the phone's address.");
  }
  if (n === PHONE_LINE_MAX_BYTES) throw new TunnelInvalid(`The relay's line is longer than ${PHONE_LINE_MAX_BYTES} bytes.`);
  return undefined;
}
