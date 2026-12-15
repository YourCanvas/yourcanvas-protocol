import { canonical } from "./canonical.ts";
import type { KeyObject } from "node:crypto";
import { MAX_SIGNATURE_BYTES, publicKeyOf, signedBy, signFile } from "./signed-file.ts";

/**
 * The public halves of the release keys an install trusts, raw Ed25519, base64url: the key the release workflow signs
 * with, then its reserve, whose private half is kept offline, so a lost or leaked key is dropped by one release signed
 * with the reserve.
 */
export const RELEASE_KEYS: readonly string[] = ["5kq2hLGe-wrhMrTyUUppE_LCbS2g2E9x1qzfi0gObH4", "pxjgm10TdRqwDqlgLles86trMuTtqH397C44aBQGtpg"];

const MAC_TRANSITION_KEYS: readonly string[] = ["hUB7zE1BWaTQLrjTQtYtjYOiEp67aQFBK6xZ1Ze4cvI"];

/** The whole list's name in every release; its signature is this with `.sig`. */
export const RELEASE_LIST = "yourcanvas-manifest.json";
/** The list a server package or the Mac's runtime carries of its own release. */
export const PACKAGE_LIST = "manifest.json";
export const signatureOf = (list: string) => `${list}.sig`;
/** The largest list taken: a release's is about 6 KB. */
export const MAX_LIST_BYTES = 1024 * 1024;
export { MAX_SIGNATURE_BYTES, publicKeyOf };

export interface ListedFile {
  name: string;
  size: number;
  sha256: string;
}

export interface MacTeamTransition {
  fromTeam: string;
  toTeam: string;
  bundleId: string;
  minVersion: string;
  notAfter: string;
  signature: string;
}

type TransitionFields = Omit<MacTeamTransition, "signature">;

const transitionBytes = ({ fromTeam, toTeam, bundleId, minVersion, notAfter }: TransitionFields) =>
  Buffer.from("yourcanvas-mac-team-transition-v1\n" + canonical({ fromTeam, toTeam, bundleId, minVersion, notAfter }));

export function signMacTeamTransition(fields: TransitionFields, key: KeyObject): string {
  return signFile(transitionBytes(fields), key).toString("utf8").trim();
}

function isTransition(value: unknown): value is MacTeamTransition {
  if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length !== 6) return false;
  const t = value as MacTeamTransition;
  const team = (id: unknown) => typeof id === "string" && /^[A-Z0-9]{10}$/.test(id);
  return team(t.fromTeam) && team(t.toTeam) && t.fromTeam !== t.toTeam
    && typeof t.bundleId === "string" && /^[a-zA-Z0-9.-]{1,255}$/.test(t.bundleId)
    && typeof t.minVersion === "string" && VERSION.test(t.minVersion)
    && typeof t.notAfter === "string" && Number.isFinite(Date.parse(t.notAfter))
    && new Date(t.notAfter).toISOString() === t.notAfter
    && typeof t.signature === "string" && /^[A-Za-z0-9+/]{86}==$/.test(t.signature);
}

export function allowsMacTeamChange(list: ReleaseList, fromTeam: string, toTeam: string, now = Date.now(), keys = MAC_TRANSITION_KEYS): boolean {
  const t = list.macTeamTransition;
  return isTransition(t) && t.fromTeam === fromTeam && t.toTeam === toTeam && t.bundleId === "ai.yourcanvas.client"
    && compareVersions(list.version, t.minVersion) >= 0 && now < Date.parse(t.notAfter)
    && signedBy(transitionBytes(t), Buffer.from(t.signature), keys);
}

/** A release's list, as far as a program reads it; the rest (commits, outside versions) is for people. */
export interface ReleaseList {
  macTeamTransition?: MacTeamTransition;
  version: string;
  /** The address of the release's files: `<releases>/<name>`. */
  releases: string;
  /** Where the files are, in the order to try them: `releases`, then the list's `fallback` when it names one. */
  addresses: string[];
  /** Every file of the release, the maps (`.ycmap.zst`) and packs (`.ycpack`) of small updates too. */
  files: ListedFile[];
  /**
   * The release fixes something that cannot wait: offered without "Later", and a home takes it by
   * itself once unlocked. Only `true` in a list; any other value is refused.
   */
  urgent: boolean;
}

/** Why a list is not taken, in words a person can read after "The list of the release was refused: ". */
export class ListRefused extends Error {}

const VERSION = /^\d{1,9}\.\d{1,9}\.\d{1,9}(-[0-9A-Za-z.]{1,40})?$/;
const fine = (f: ListedFile) => typeof f?.name === "string" && /^[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/.test(f.name)
  && Number.isSafeInteger(f.size) && f.size > 0 && typeof f.sha256 === "string" && /^[0-9a-f]{64}$/.test(f.sha256);

/** The list in `bytes`, once `signature` (the .sig file's bytes) is the release key's over them. Throws ListRefused. */
export function readReleaseList(bytes: Buffer, signature: Buffer, keys: readonly string[] = RELEASE_KEYS): ReleaseList {
  if (bytes.length > MAX_LIST_BYTES) throw new ListRefused("it is larger than a list is");
  if (!signedBy(bytes, signature, keys)) throw new ListRefused("it is not signed by the release key");
  let list: ReleaseList;
  try {
    list = JSON.parse(bytes.toString("utf8"));
  } catch {
    throw new ListRefused("it is not valid JSON");
  }
  if (typeof list?.version !== "string" || !VERSION.test(list.version)) throw new ListRefused("its version is not one");
  const address = (a: unknown): a is string => typeof a === "string" && /^https?:\/\/[^\s]+$/.test(a);
  if (!address(list.releases)) throw new ListRefused("its address is not one");
  const fallback = (list as { fallback?: unknown }).fallback;
  if (fallback !== undefined && !address(fallback)) throw new ListRefused("its fallback address is not one");
  if (!Array.isArray(list.files) || !list.files.every(fine)) throw new ListRefused("a file in it is not named, sized and summed as a list's are");
  if (new Set(list.files.map((f) => f.name)).size !== list.files.length) throw new ListRefused("a file is in it twice");
  const urgent = (list as { urgent?: unknown }).urgent;
  if (urgent !== undefined && urgent !== true) throw new ListRefused("its urgent mark is not true");
  const transition = list.macTeamTransition;
  if (transition !== undefined && !isTransition(transition)) throw new ListRefused("its Mac signing transition is malformed");
  return {
    ...(transition && { macTeamTransition: transition }),
    version: list.version, releases: list.releases, addresses: fallback === undefined ? [list.releases] : [list.releases, fallback],
    files: list.files.map(({ name, size, sha256 }) => ({ name, size, sha256 })), urgent: urgent === true,
  };
}

/** The signature file of a list, by the release key's private half (the release workflow's). */
export const signReleaseList = (bytes: Buffer, key: KeyObject): Buffer => signFile(bytes, key);

/** Compares two versions as major.minor.patch, a pre-release before its release: below 0, 0 or above 0. */
export function compareVersions(a: string, b: string): number {
  const parts = (v: string) => {
    const [core = "", pre] = v.split(/-(.*)/s, 2);
    return { core: core.split(".").map(Number), pre };
  };
  const x = parts(a);
  const y = parts(b);
  for (let i = 0; i < 3; i++) if ((x.core[i] ?? 0) !== (y.core[i] ?? 0)) return (x.core[i] ?? 0) - (y.core[i] ?? 0);
  if (x.pre === y.pre) return 0;
  if (x.pre === undefined) return 1;
  if (y.pre === undefined) return -1;
  return x.pre.localeCompare(y.pre, "en", { numeric: true });
}

/**
 * Where the newest release's list is, beside a release's address: GitHub's `<repo>/releases/download/<tag>` has it at
 * `<repo>/releases/latest/download`, a folder of the website `<releases>/v<version>` at `<releases>/latest`.
 * Undefined for an address of another shape.
 */
export function latestReleases(releases: string): string | undefined {
  const github = /^(https?:\/\/[^\s]+)\/releases\/download\/[^/]+$/.exec(releases);
  if (github) return `${github[1]}/releases/latest/download`;
  const folder = /^(https?:\/\/[^\s]+)\/v\d[^/]*$/.exec(releases);
  return folder ? `${folder[1]}/latest` : undefined;
}
