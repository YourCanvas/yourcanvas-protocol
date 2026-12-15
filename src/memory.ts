/** The instructions, in characters (code points). */
export const INSTRUCTIONS_CHARS = 4000;

/** One fact, in characters, on one line. */
export const FACT_CHARS = 300;

/** The facts a home keeps. */
export const FACTS_MOST = 2000;

/** The changes one memory proposal holds. */
export const CHANGES_MOST = 3;

/** The facts one message may remember at once. */
export const REMEMBER_MOST = 3;

/** The facts one search gives. */
export const SEARCH_MOST = 20;

/** A count of characters left shows from this many on. */
export const COUNT_FROM = 200;

/** What of the memory a run is given, in UTF-8 bytes; the rest an agent run finds with search_memory. */
export const MEMORY_SLICE = { agentRun: 4096, oneQuestion: 1024 } as const;

/** The format of memory.export's file. */
export const MEMORY_EXPORT_FORMAT = 1;

/** Which runs read the instructions and the memory; a conversation always reads both, an AI list step neither. */
export interface MemoryUses {
  instructions: { oneQuestion: boolean; agentRun: boolean };
  memory: { oneQuestion: boolean; agentRun: boolean };
}

export const MEMORY_USES: MemoryUses = { instructions: { oneQuestion: true, agentRun: true }, memory: { oneQuestion: true, agentRun: true } };

/** A task's own choice, over the default (the task schema's `personal`). */
export interface Personal {
  instructions?: boolean;
  memory?: boolean;
}

/**
 * What a run reads, in one place: a conversation both; a one question or an agent run its task's own choice, else the
 * person's default for its kind of run. An AI list step reads neither and never asks.
 */
export function reads(uses: MemoryUses, kind: "conversation" | "one question" | "agent run", personal?: Personal): { instructions: boolean; memory: boolean } {
  if (kind === "conversation") return { instructions: true, memory: true };
  const k = kind === "one question" ? "oneQuestion" : "agentRun";
  return { instructions: personal?.instructions ?? uses.instructions[k], memory: personal?.memory ?? uses.memory[k] };
}

/** Characters as a person counts them. */
export const chars = (text: string) => [...text].length;

const WORD = "passwords?|passwd|wachtwoord(?:en)?|passphrase|wachtzin|api[ _-]?key|access[ _-]?key|secret[ _-]?key|private[ _-]?key|token|pin[ _-]?code|pincode|pin|otp|one[ -]time code|verification code|verificatiecode|security code|beveiligingscode|toegangscode";
const SAID = new RegExp(`\\b(?:${WORD})\\b\\s*(?:(?:[:=]|\\bis\\b|\\bis:)\\s*\\S{3,}|[ ]+(?=\\S*[\\d!@#$%^&*_+=?])\\S{4,})`, "i");
const PREFIX = /\b(?:sk-[A-Za-z0-9_-]{16,}|sk-ant-[A-Za-z0-9_-]{8,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[abprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{30,}|glpat-[A-Za-z0-9_-]{16,}|npm_[A-Za-z0-9]{30,})/;
const JWT = /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/;
const PEM = /-----BEGIN [A-Z ]*PRIVATE KEY-----/;
const LINK = /\b(?:https?:\/\/|www\.)\S+/gi;
const RUN = /[A-Za-z0-9+/=_-]{32,}/g;

/**
 * Whether a text holds what looks like a key, a password or a code: a credential word with its value ("my password is
 * hunter2", "PIN: 4821"), a key with a known prefix, a JWT, a private key, or a long run of letters and digits that is
 * not part of a link. Prose with a plain "code" passes ("Postal code 3511", "Currency code EUR").
 */
export function looksSecret(text: string): boolean {
  if (SAID.test(text) || PREFIX.test(text) || JWT.test(text) || PEM.test(text)) return true;
  const bare = text.replace(LINK, " ");
  return [...bare.matchAll(RUN)].some(([run]) => run.split(/[-_]/).some(keyLike));
}

const keyLike = (piece: string) => piece.length >= 20 && /\d/.test(piece) && /[A-Za-z]/.test(piece);
