import type { KeyObject } from "node:crypto";
import { MAX_SIGNATURE_BYTES, publicKeyOf } from "./signed-file.ts";
/**
 * The public halves of the release keys an install trusts, raw Ed25519, base64url: the key the release workflow signs
 * with, then its reserve, whose private half is kept offline, so a lost or leaked key is dropped by one release signed
 * with the reserve.
 */
export declare const RELEASE_KEYS: readonly string[];
/** The whole list's name in every release; its signature is this with `.sig`. */
export declare const RELEASE_LIST = "yourcanvas-manifest.json";
/** The list a server package or the Mac's runtime carries of its own release. */
export declare const PACKAGE_LIST = "manifest.json";
export declare const signatureOf: (list: string) => string;
/** The largest list taken: a release's is about 6 KB. */
export declare const MAX_LIST_BYTES: number;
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
export declare function signMacTeamTransition(fields: TransitionFields, key: KeyObject): string;
export declare function allowsMacTeamChange(list: ReleaseList, fromTeam: string, toTeam: string, now?: number, keys?: readonly string[]): boolean;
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
export declare class ListRefused extends Error {
}
/** The list in `bytes`, once `signature` (the .sig file's bytes) is the release key's over them. Throws ListRefused. */
export declare function readReleaseList(bytes: Buffer, signature: Buffer, keys?: readonly string[]): ReleaseList;
/** The signature file of a list, by the release key's private half (the release workflow's). */
export declare const signReleaseList: (bytes: Buffer, key: KeyObject) => Buffer;
/** Compares two versions as major.minor.patch, a pre-release before its release: below 0, 0 or above 0. */
export declare function compareVersions(a: string, b: string): number;
/**
 * Where the newest release's list is, beside a release's address: GitHub's `<repo>/releases/download/<tag>` has it at
 * `<repo>/releases/latest/download`, a folder of the website `<releases>/v<version>` at `<releases>/latest`.
 * Undefined for an address of another shape.
 */
export declare function latestReleases(releases: string): string | undefined;
