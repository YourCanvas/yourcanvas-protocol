/** The name's alphabet: no vowels, so a name spells no word. */
export declare const NAME_ALPHABET = "bcdfghjkmnpqrstvwxyz23456789";
/** How many characters a name has (57 bits). */
export declare const NAME_LENGTH = 12;
/** Whether `name` is a Connect name: 12 characters of NAME_ALPHABET, lower case, exactly as the account service makes them. */
export declare const isConnectName: (name: unknown) => name is string;
/** How many random bytes makeConnectName is given: enough that it never runs short in practice (1 in 2^200). */
export declare const NAME_RANDOM_BYTES = 64;
/**
 * A new name from random bytes (`crypto.getRandomValues(new Uint8Array(NAME_RANDOM_BYTES))`): each byte below the
 * largest multiple of the alphabet's length picks one character, the others are skipped, so every character is as
 * likely as the next. Throws when the bytes run short, never returns a shorter name.
 */
export declare function makeConnectName(random: Uint8Array): string;
/** The TLS exporter's label for the tunnel's greeting, and how many bytes of it the greeting covers. */
export declare const TUNNEL_EXPORTER_LABEL = "EXPORTER-yourcanvas-connect-tunnel";
export declare const TUNNEL_EXPORTER_BYTES = 32;
/** The ALPN of the tunnel's control connection. */
export declare const TUNNEL_ALPN = "yc-tunnel/1";
/** The ALPN of a data connection: TLS 1.3 to the relay's own name and key, as the control connection. */
export declare const DATA_ALPN = "yc-data/1";
/** How far a signed call's time (`at`) may be from the account service's clock, either way. */
export declare const CONNECT_CLOCK_WINDOW_MS: number;
/** The first line of each text, its version the number at its end; a text of another version is another first line. */
export declare const PROOF_FIRST_LINES: {
    readonly tunnel: "yourcanvas connect tunnel 1";
    readonly ticket: "yourcanvas connect ticket 1";
    readonly nameGiven: "yourcanvas connect name given 1";
    readonly challengeSet: "yourcanvas connect challenge set 1";
    readonly challengeCleared: "yourcanvas connect challenge cleared 1";
    readonly nameFreed: "yourcanvas connect name freed 1";
};
/**
 * The tunnel's greeting: `yourcanvas connect tunnel 1\n` and the 32 bytes of this TLS connection's exporter
 * (TUNNEL_EXPORTER_LABEL, no context), so the proof is good on this one connection only.
 */
export declare function tunnelGreetingBytes(exporter: Uint8Array): Uint8Array;
/** A ticket asked for (POST /api/connect/ticket): `yourcanvas connect ticket 1\n<name>\n<at>`, `at` in milliseconds since 1970. */
export declare function ticketProofBytes(name: string, at: number): Uint8Array;
/**
 * A name asked for (POST /api/connect/homes), with the host's account token beside it: there is no name yet, so it
 * carries the Connect key's public half (raw Ed25519, base64url): `yourcanvas connect name given 1\n<key>\n<at>`.
 */
export declare function nameGivenProofBytes(key: string, at: number): Uint8Array;
/** A challenge set (PUT /api/connect/homes/<name>/challenge): `yourcanvas connect challenge set 1\n<name>\n<at>\n<value>`. */
export declare function challengeSetProofBytes(name: string, at: number, value: string): Uint8Array;
/** A challenge cleared (DELETE /api/connect/homes/<name>/challenge): `yourcanvas connect challenge cleared 1\n<name>\n<at>`. */
export declare function challengeClearedProofBytes(name: string, at: number): Uint8Array;
/** A name freed by its home (DELETE /api/connect/homes/<name>): `yourcanvas connect name freed 1\n<name>\n<at>`. */
export declare function nameFreedProofBytes(name: string, at: number): Uint8Array;
/** Whether `value` is a DNS-01 challenge's TXT value: 43 base64url characters (SHA-256, base64url). */
export declare const isChallengeValue: (value: unknown) => value is string;
/** The ticket's `aud`. */
export declare const TICKET_AUDIENCE = "connect";
/** How long a ticket lives at most: `exp` is at most this many seconds after `iat`. */
export declare const TICKET_SECONDS = 600;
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
export declare const TEST_LIMITS: Readonly<ConnectLimits>;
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
export declare class TicketInvalid extends Error {
}
/**
 * A ticket's claims (the JWT's payload, its signature already checked against the account service's keys), checked
 * strictly: exactly these claims, each of its form, `exp` after `iat` by at most TICKET_SECONDS. With `issuer`, `iss`
 * must be it; with `now` (milliseconds), the ticket must not have run out and not be made in the future (beyond the
 * clock window). Throws TicketInvalid.
 */
export declare function ticketClaims(payload: unknown, { issuer, now }?: {
    issuer?: string;
    now?: number;
}): TicketClaims;
/**
 * The name in a link's `connect` value, `<name>.<the Connect domain>[:port]` (`b2c3d4f5g6h7.connect.yourcanvas.ai:9443`
 * in the test); undefined when the value is not one: the first label is a name, two labels or more follow.
 */
export declare function connectNameIn(value: unknown): string | undefined;
/** Whether a link's `home` value is the home network's `host[:port]` (`pi4.local:7443`, an IPv4 or a bracketed IPv6 address). */
export declare const isHomeAddress: (value: unknown) => value is string;
/** Whether a link's `connectKey` is the SHA-256 of the Connect certificate's public key (its SubjectPublicKeyInfo): 64 lower-case hex. */
export declare const isConnectKey: (value: unknown) => value is string;
/** The most bytes of JSON one frame of the control connection holds. */
export declare const MAX_FRAME_BYTES: number;
/** Bytes on the tunnel that are not of their form: a frame or a first line cut short, too large, or malformed. */
export declare class TunnelInvalid extends Error {
}
/** A frame of the control connection: four bytes of length (big-endian), then that many bytes of JSON, one object. */
export declare function encodeFrame(value: Record<string, unknown>): Uint8Array;
/**
 * Reads the frames of a control connection as its bytes come: `push` gives every frame made whole by a chunk, in
 * order; `end`, when the connection ends, throws if a frame was cut short. Both throw TunnelInvalid for a length of 0
 * or above MAX_FRAME_BYTES (as soon as the four bytes are in, before the rest is waited for), for bytes that are not
 * UTF-8, or JSON that is not one object. After a throw the connection is to be closed: the reader takes nothing more.
 */
export declare class FrameReader {
    #private;
    push(chunk: Uint8Array): Array<Record<string, unknown>>;
    end(): void;
}
/** Whether `token` is a data connection's one-time token: 32 random bytes, base64url (43 characters). */
export declare const isToken: (token: unknown) => token is string;
/** How long a data connection's first line is: `YC1 `, the token, `\n`. */
export declare const DATA_LINE_BYTES: number;
/** A data connection's first line, sent by the home inside its TLS: `YC1 <token>\n`. */
export declare function encodeDataLine(token: string): Uint8Array;
/**
 * A data connection's first line read from the first bytes of a connection: the token and how many bytes the line
 * took (DATA_LINE_BYTES; what follows is not the line's), or undefined while the bytes so far could still become one.
 * Throws TunnelInvalid as soon as a byte cannot be the line's (a TLS hello's first byte included), so a reader
 * never waits for more of what is not a line. A connection that ends while it is undefined was cut short: refuse it.
 */
export declare function readDataLine(bytes: Uint8Array): {
    token: string;
    size: number;
} | undefined;
/** How many data connections wait at the relay per home, and so the most tokens in one message. */
export declare const WAITING_AT_MOST = 4;
/** How long a data connection waits at the relay before it is closed; the home dials a new one when one ends. */
export declare const WAITING_MS = 60000;
export declare const PING_INTERVAL_MS = 20000;
export declare const PING_TIMEOUT_MS = 10000;
/** How long the relay holds a phone's connection while it asks for a waiting one with `want`. */
export declare const WANT_MS = 3000;
/** The codes a relay refuses a ticket with, and those it says `bye` with. */
export declare const REFUSED_CODES: readonly ["connect ticket refused", "connect proof refused", "connect replaced too often"];
export declare const BYE_CODES: readonly ["replaced", "ticket ended"];
/** What the home sends on the control connection. */
export type HomeMessage = 
/** A ticket (a compact JWT) and the Connect key's signature over tunnelGreetingBytes of this connection, base64url. */
{
    type: "ticket";
    ticket: string;
    proof: string;
}
/** The home asks for `count` more tokens (1 to WAITING_AT_MOST). */
 | {
    type: "more";
    count: number;
} | {
    type: "ping";
} | {
    type: "pong";
};
/** What the relay sends on the control connection. */
export type RelayMessage = 
/** The ticket is taken; `tokens` (none to WAITING_AT_MOST, each once) for data connections. */
{
    type: "ok";
    tokens: string[];
} | {
    type: "refused";
    code: (typeof REFUSED_CODES)[number];
} | {
    type: "tokens";
    tokens: string[];
}
/** A phone waits and no data connection does: dial one with this token, at once. */
 | {
    type: "want";
    token: string;
} | {
    type: "bye";
    code: (typeof BYE_CODES)[number];
} | {
    type: "ping";
} | {
    type: "pong";
};
/** A frame from the home (FrameReader's), read as its message; throws TunnelInvalid for any other type or field. */
export declare const readHomeMessage: (frame: Record<string, unknown>) => HomeMessage;
/** A frame from the relay, read as its message; throws TunnelInvalid for any other type or field. */
export declare const readRelayMessage: (frame: Record<string, unknown>) => RelayMessage;
/** The frame of a home's message, checked as the relay reads it. */
export declare const encodeHomeMessage: (m: HomeMessage) => Uint8Array;
/** The frame of a relay's message, checked as the home reads it. */
export declare const encodeRelayMessage: (m: RelayMessage) => Uint8Array;
/** The longest line: an IPv6 address of eight full groups (39 characters) and `\n`. */
export declare const PHONE_LINE_MAX_BYTES = 40;
/** An IP address in its one way to be written (see above); undefined for anything else. */
export declare function phoneAddress(address: unknown): string | undefined;
/** The relay's line for a phone at `address` (as a socket gives it: IPv4, IPv6, or IPv4 mapped into IPv6). */
export declare function encodePhoneLine(address: string): Uint8Array;
/**
 * The relay's line read from the first bytes of a joined data connection: the phone's address and how many bytes the
 * line took (what follows is the phone's), or undefined while the bytes so far could still become one. Throws
 * TunnelInvalid for a byte that cannot be in it, no `\n` within PHONE_LINE_MAX_BYTES, or an address not written in its
 * one way. A connection that ends while it is undefined was cut short: refuse it.
 */
export declare function readPhoneLine(bytes: Uint8Array): {
    address: string;
    size: number;
} | undefined;
