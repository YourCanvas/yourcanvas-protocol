import type { KeyObject } from "node:crypto";
import { signFile } from "./signed-file.ts";
import { IMPORTED_PREFIX, isMcpFiles, isOpenOperation, loadMcpFiles, loadPackageFiles, usesDays, type LoadedMcp, type LoadedOperation, type LoadedPackage, type PackageFiles } from "./format/load.ts";
import type { OpenOperation, Operation, Source } from "./format/types.ts";
import { patternSuffix } from "./format/origins.ts";
import { placeholders } from "./format/templates.ts";

export { IMPORTED_PREFIX };

export const BUNDLE_FILE = "sources-bundle.json";
export const SIGNATURE_FILE = "sources-bundle.sig";
/**
 * The gallery's list of widgets beside the bundle, `index.json` with the bundle's `serial`, and its signature by the
 * same key, `index.sig`, as the bundle's: the supervisor checks both as an engine checks the bundle.
 */
export const INDEX_FILE = "index.json";
export const INDEX_SIGNATURE_FILE = "index.sig";
/**
 * The public halves of the gallery's keys an engine trusts, raw 32-byte Ed25519 keys in base64url: the key the gallery
 * signs with, then its reserve, whose private half is kept offline, so a lost or leaked key is replaced by a bundle the
 * engines already trust. Once a home took a file of the reserve, it refuses the key before it (`trustedKeys`). Only a
 * test trusts other keys.
 */
export const GALLERY_KEYS: readonly string[] = ["6Z5weDp-fwYtENXYCiIMKtZekIqGLKiyePtw8xdyEU0", "t69ul0xYKc0EOHS_vwCQY0-rvMPb9ScObZxgqANqShs"];

/**
 * The largest bundle taken: 33 sources are about 1 MB, so this leaves room for many hundreds. It is raised long before
 * it is needed, as every release still supported must read the bundle the gallery publishes. The supervisor fetches no
 * more.
 */
export const MAX_BUNDLE_BYTES = 32 * 1024 * 1024;

/**
 * The format of the bundle itself this version reads, its field `format`. A bundle of another format is not taken: the
 * engine keeps the last one it could read and says the app needs an update.
 */
export const BUNDLE_FORMAT = 1;

/**
 * The format of a source's package this version reads, which the gallery's build writes beside each source: the oldest
 * format that holds it. A source of a higher format is skipped, the rest taken: a newer gallery can carry a package this
 * engine cannot read yet. One of a lower format is read, as each format only adds to the one before.
 */
export const SOURCE_FORMAT = 27;

/** The format of an MCP server's entry (format/README.md, "An MCP server"): 13 added it, so an older engine skips one. */
export const MCP_FORMAT = 13;

/** The format of an MCP server's entry with typed operations or its tools judged: 16 added both. */
export const MCP_OPERATIONS_FORMAT = 16;

/** The format of an MCP server's entry whose calls name an account (mcp.context) or put the input under one argument (inputAt): 17. */
export const MCP_CONTEXT_FORMAT = 17;

/** The format of an MCP server's entry whose operations read their answer with a map or sets authorize: 19. */
export const MCP_MAP_FORMAT = 19;

/** The format of an MCP server's entry with own-app metadata (needs, help, scopes, account) or read args templates: 20. */
export const MCP_OWN_APP_FORMAT = 20;

/** The format of an MCP server's entry whose operations look something up first, or whose actions take args: 26. */
export const MCP_BEFORE_FORMAT = 26;

/** The oldest format that holds an MCP server's entry. */
export const mcpFormatOf = (server: LoadedMcp): number =>
  server.operations.some((o) => o.manifest.before !== undefined || o.manifest.readBack !== undefined || (o.manifest.effect === "action" && o.manifest.args !== undefined)) ? MCP_BEFORE_FORMAT
  : server.source.implements !== undefined ? 21
  : server.source.mcp.needs !== undefined || server.source.mcp.help !== undefined || server.source.mcp.scopes !== undefined || server.source.mcp.account !== undefined
    || server.operations.some((o) => o.manifest.args !== undefined) ? MCP_OWN_APP_FORMAT
  : server.source.mcp.authorize !== undefined || server.operations.some((o) => o.manifest.map !== undefined) ? MCP_MAP_FORMAT
  : server.source.mcp.context || server.operations.some((o) => o.manifest.inputAt !== undefined) ? MCP_CONTEXT_FORMAT
  : server.operations.length || server.source.mcp.tools || Object.values(server.words).some((w) => "operations" in w) ? MCP_OPERATIONS_FORMAT : MCP_FORMAT;

/**
 * The format a package is written in, which the gallery's build writes beside it: the oldest that holds it, so the most
 * engines read it. A later format adds here the test of what it added, so a package without it stays of the format
 * before and the releases that read that one keep it.
 */
export function sourceFormatOf(pkg: LoadedPackage): number {
  if ((pkg.operations as LoadedOperation[]).some((o) => (o.manifest as Operation).confirm?.absent)) return 27;
  if ((pkg.operations as LoadedOperation[]).some((o) => ((o.manifest as Operation).steps ?? []).some((s) => "reveal" in s))) return 25;
  if (pkg.kind === "imap" && pkg.operations.some((o) => IMAP_COMMANDS_24.has(o.manifest.command))) return 24;
  const source = pkg.source as Partial<Source>;
  if ([...(source.requests ?? []), ...(source.accountResponse ?? [])].some((r) => r.json !== undefined)) return 23;
  if ((pkg.operations as LoadedOperation[]).some((o) => ((o.manifest as Operation).steps ?? []).some((s) => "fill" in s && s.acts))) return 23;
  if (pkg.kind === "imap" && pkg.source.presets?.some((p) => p.auth.kind === "oauth")) return 22;
  if (pkg.kind === "imap" || pkg.source.implements !== undefined) return 21;
  const operations = pkg.operations as Array<LoadedOperation | LoadedOperation<OpenOperation>>;
  const own = operations.filter((o) => !isOpenOperation(o)).map((o) => o.manifest as Operation);
  const readFills = own.some((o) => o.effect === "read" && (o.steps ?? []).some((s) => "fill" in s));
  const beforeClick = own.some((o) => {
    const steps = o.steps ?? [];
    const first = steps.findIndex((s) => "extract" in s);
    return o.effect === "action" && first !== -1 && first < steps.findIndex((s) => "click" in s && s.acts);
  });
  const inputPairs = own.some((o) => o.confirm?.pairs.some((p) => p.input !== undefined));
  const resultSelectors = own.some((o) => selectorsOf(o).some((sel) => placeholders(sel).some((p) => !p.startsWith("input."))));
  const account = source.account === undefined ? [] : [source.account].flat();
  const openFields = operations.filter(isOpenOperation).flatMap((o) => Object.values(o.manifest.steps[1].extract));
  if (own.some((o) => o.steps === undefined || (o.mcp !== undefined && (usesDays(o.mcp.args) || [o.mcp.before ?? []].flat().some((b) => usesDays(b.args)))))) return 20;
  if (source.versions !== undefined || openFields.some(function newer(f): boolean {
    return [f].flat().some((one) => one.has !== undefined || one.find !== undefined || Array.isArray(one.default)
      || (one.path ?? "").split(".").some((k) => /^-\d+$/.test(k)) || (one.each !== undefined && Object.values(one.each).some(newer)));
  })) return 19;
  if ((source.login !== undefined && source.account === undefined) || Array.isArray(source.account) || account.some((f) => "storage" in f)
    || source.accountResponse !== undefined || source.accountStatus !== undefined || Array.isArray(source.accountOpen?.[0])) return 18;
  if (source.pacing !== undefined && source.pacing.minIntervalMs === undefined) return 16;
  if (source.about !== undefined || source.via !== undefined) return 15;
  if ([...(source.origins ?? []), ...(source.loginOrigins ?? [])].some((o) => patternSuffix(o) !== undefined)) return 14;
  if (source.sockets || source.signedIn !== undefined || source.accountOpen !== undefined || readFills || beforeClick || inputPairs || resultSelectors) return 12;
  return operations.filter(isOpenOperation).some((o) => o.manifest.steps[0].body === "ics") ? 11 : 10;
}

function selectorsOf(op: Operation): string[] {
  const out: string[] = [];
  const field = (f: unknown): void => {
    for (const one of [f].flat() as Array<Record<string, unknown>>) {
      for (const key of ["css", "up", "page", "self", "without"]) if (typeof one[key] === "string") out.push(one[key] as string);
      for (const key of ["skip", "only"]) {
        const m = one[key] as { css?: string } | string | undefined;
        if (typeof m === "string") out.push(m);
        else if (m?.css) out.push(m.css);
      }
      if (one.each) for (const sub of Object.values(one.each as object)) field(sub);
    }
  };
  for (const step of op.steps ?? []) {
    if ("wait" in step) out.push(step.wait);
    else if ("click" in step) out.push(step.click);
    else if ("fill" in step) out.push(step.fill);
    else if ("reveal" in step) out.push(step.reveal);
    else if ("extract" in step) for (const f of Object.values(step.extract)) field(f);
  }
  for (const r of op.readBack ?? []) out.push(r.selector, ...(r.entries ? [r.entries] : []), ...(r.without ? [r.without] : []));
  return out;
}

const IMAP_COMMANDS_24 = new Set<string>(["mail.draft", "mail.forward"]);

const MAX_SOURCES = 1000;
const MAX_FILES = 500;
const ID = /^[a-z0-9][a-z0-9._-]{0,99}$/;
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
const FILE_PATH = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,99}(\/[A-Za-z0-9_-][A-Za-z0-9._-]{0,99}){0,7}$/;

export interface Withdrawn {
  source: string;
  /** Why, in plain English, for a person to read. */
  reason: string;
}

/**
 * A withdrawal lifted: the source may be a source again. It lifts a withdrawal of a lower serial, in this bundle's
 * `restored`, beside `withdrawn`; the gallery's file `restored.json` in git, read by its build.
 */
export type Restored = Withdrawn;

/**
 * A source in a bundle that is skipped, not refused: of a format this version does not read, or a package of its own
 * that is not whole or does not load. The rest of the bundle is taken.
 */
export interface Skipped {
  source: string;
  /** Why, in English, after "The catalogue's source <id> is skipped: ". */
  why: string;
}

export interface Bundle {
  format: typeof BUNDLE_FORMAT;
  serial: number;
  madeAt: string;
  /** The sources of SOURCE_FORMAT or lower whose package is whole (and, after `checkPackages`, loads). */
  sources: Array<{ id: string; files: PackageFiles }>;
  /** The sources left out of `sources`, each with why. */
  skipped: Skipped[];
  withdrawn: Withdrawn[];
  restored: Restored[];
}

/** Why a bundle is not taken, in words a person can read after "The catalogue from the gallery was refused: ". */
export class BundleRefused extends Error {}

/** A bundle of a format this version does not read: not taken, and the app needs an update. */
export class BundleNewer extends BundleRefused {
  readonly format: number;
  /** The format this version reads: the bundle's, or for a shared source (`readShared`) a package's. */
  readonly reads: number;
  constructor(format: number, reads = BUNDLE_FORMAT) {
    super(`it is of format ${format}, and this engine reads format ${reads}`);
    this.format = format;
    this.reads = reads;
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const plainLine = (v: unknown, max: number): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= max && !/[\p{Cc}\u2028\u2029]/u.test(v);

function packageOf(s: Record<string, unknown>): PackageFiles | string {
  if (Object.keys(s).some((k) => !["id", "format", "files"].includes(k)) || !isObject(s.files)) return "it is not an id with its format and its files";
  const names = Object.keys(s.files);
  if (names.length > MAX_FILES) return "its package has too many files";
  const files = new Map<string, Buffer>();
  for (const name of names.sort()) {
    const text = s.files[name];
    if (!FILE_PATH.test(name)) return "its package has a file at a path that is not allowed";
    if (typeof text !== "string" || !BASE64.test(text)) return `the file ${name} of its package is not base64`;
    files.set(name, Buffer.from(text, "base64"));
  }
  for (const name of files.keys()) {
    const parts = name.split("/");
    for (let i = 1; i < parts.length; i++) {
      if (files.has(parts.slice(0, i).join("/"))) return "its package has a file at a path that is not allowed";
    }
  }
  return files;
}

/**
 * Reads a bundle's shape: what it says, its files decoded; a source whose package is not whole is skipped. Throws
 * BundleRefused. Not its packages: see `checkPackages`.
 */
export function parseBundle(bytes: Buffer): Bundle {
  if (bytes.length > MAX_BUNDLE_BYTES) throw new BundleRefused(`it is larger than ${MAX_BUNDLE_BYTES / 1024 / 1024} MB`);
  let value: unknown;
  try {
    value = JSON.parse(bytes.toString("utf8"));
  } catch {
    throw new BundleRefused("it is not valid JSON");
  }
  if (!isObject(value)) throw new BundleRefused("it is not a bundle");
  if (!Number.isSafeInteger(value.format) || (value.format as number) < 1) throw new BundleRefused("its format is not a whole number from 1");
  if (value.format !== BUNDLE_FORMAT) throw new BundleNewer(value.format as number);
  for (const key of Object.keys(value)) if (!["format", "serial", "madeAt", "sources", "withdrawn", "restored"].includes(key)) throw new BundleRefused(`it has a field this engine does not know, ${key}`);
  const { serial, madeAt, sources, withdrawn, restored } = value;
  if (!Number.isSafeInteger(serial) || (serial as number) < 1) throw new BundleRefused("its serial is not a whole number from 1");
  if (typeof madeAt !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/.test(madeAt) || Number.isNaN(Date.parse(madeAt))) {
    throw new BundleRefused("its time made is not a UTC time");
  }
  if (!Array.isArray(sources) || sources.length > MAX_SOURCES) throw new BundleRefused("its list of sources is not a list, or too long");
  const ids = new Set<string>();
  const read: Bundle["sources"] = [];
  const skipped: Skipped[] = [];
  for (const s of sources) {
    if (!isObject(s) || typeof s.id !== "string" || !ID.test(s.id) || !Number.isSafeInteger(s.format) || (s.format as number) < 1) {
      throw new BundleRefused("a source in it is not an id with its format and its files");
    }
    if (ids.has(s.id)) throw new BundleRefused(`it holds the source ${s.id} twice`);
    ids.add(s.id);
    if ((s.format as number) > SOURCE_FORMAT) {
      skipped.push({ source: s.id, why: `its package is of format ${s.format}, and this engine reads format ${SOURCE_FORMAT}` });
      continue;
    }
    const files = packageOf(s);
    if (typeof files === "string") skipped.push({ source: s.id, why: files });
    else read.push({ id: s.id, files });
  }
  const list = (given: unknown, what: string): Withdrawn[] => {
    if (!Array.isArray(given) || given.length > MAX_SOURCES) throw new BundleRefused(`its list of ${what} sources is not a list, or too long`);
    return given.map((w): Withdrawn => {
      if (!isObject(w) || Object.keys(w).some((k) => k !== "source" && k !== "reason") || typeof w.source !== "string" || !ID.test(w.source) || !plainLine(w.reason, 500)) {
        throw new BundleRefused(`a ${what} source in it is not an id with a reason of one line`);
      }
      return { source: w.source, reason: w.reason.trim() };
    });
  };
  const out = list(withdrawn, "withdrawn");
  const back = list(restored, "restored");
  const both = back.find((r) => out.some((w) => w.source === r.source));
  if (both) throw new BundleRefused(`it withdraws and restores the source ${both.source}`);
  return { format: BUNDLE_FORMAT, serial: serial as number, madeAt, sources: read, skipped, withdrawn: out, restored: back };
}

/**
 * The sources a bundle withdraws and those it restores, read on their own, with its serial when it has one: only
 * `withdrawn`, `restored` and `serial`, each entry of the form taken and the rest left out, whatever else of the bundle
 * is wrong or of a later form; a source on both lists is on neither. For a bundle whose signature holds: a withdrawal or
 * a restoration from it is in force also when the bundle itself is refused (a lower serial, a form this version does
 * not know); between the two, the one of the higher serial holds.
 */
export function withdrawalsIn(bytes: Buffer): { serial: number | undefined; withdrawn: Withdrawn[]; restored: Restored[] } {
  let value: unknown;
  try {
    value = bytes.length > MAX_BUNDLE_BYTES ? undefined : JSON.parse(bytes.toString("utf8"));
  } catch {
    value = undefined;
  }
  if (!isObject(value)) return { serial: undefined, withdrawn: [], restored: [] };
  const read = (given: unknown) => (Array.isArray(given) ? given.slice(0, MAX_SOURCES) : []).flatMap((w): Withdrawn[] =>
    isObject(w) && typeof w.source === "string" && ID.test(w.source) && plainLine(w.reason, 500) ? [{ source: w.source, reason: w.reason.trim() }] : []);
  const withdrawn = read(value.withdrawn);
  const restored = read(value.restored);
  const both = (w: Withdrawn, other: Withdrawn[]) => other.some((o) => o.source === w.source);
  return {
    serial: Number.isSafeInteger(value.serial) && (value.serial as number) >= 1 ? (value.serial as number) : undefined,
    withdrawn: withdrawn.filter((w) => !both(w, restored)),
    restored: restored.filter((r) => !both(r, withdrawn)),
  };
}

/** A bundle after `checkPackages`: each source it takes with its package as the loader read it, so none is read twice. */
export interface CheckedBundle extends Bundle {
  sources: Array<{ id: string; files: PackageFiles; pkg: LoadedPackage }>;
  /** The MCP servers it names, each as `loadMcpFiles` read it: not packages, so not in `sources`. */
  servers: Array<{ id: string; files: PackageFiles; server: LoadedMcp }>;
}

/**
 * The bundle with every package checked by the loader, and that each is under its own id; one that is not is moved to
 * `skipped` with why, the rest taken (not those skipped already).
 */
export function checkPackages(bundle: Bundle): CheckedBundle {
  const sources: CheckedBundle["sources"] = [];
  const servers: CheckedBundle["servers"] = [];
  const skipped = [...bundle.skipped];
  for (const { id, files } of bundle.sources) {
    if (id.startsWith(IMPORTED_PREFIX)) {
      skipped.push({ source: id, why: `its id begins with ${IMPORTED_PREFIX}, which is kept for sources a person imports` });
      continue;
    }
    if (isMcpFiles(files)) {
      let server: LoadedMcp;
      try {
        server = loadMcpFiles(files);
      } catch (error) {
        skipped.push({ source: id, why: `its MCP server does not load: ${(error as Error).message}` });
        continue;
      }
      if (server.source.id === id) servers.push({ id, files, server });
      else skipped.push({ source: id, why: `its MCP server says its id is ${server.source.id}` });
      continue;
    }
    let pkg: LoadedPackage;
    try {
      pkg = loadPackageFiles(files);
    } catch (error) {
      skipped.push({ source: id, why: `its package does not load: ${(error as Error).message}` });
      continue;
    }
    if (pkg.source.id === id) sources.push({ id, files, pkg });
    else skipped.push({ source: id, why: `its package says its id is ${pkg.source.id}` });
  }
  return { ...bundle, sources, servers, skipped };
}

/**
 * The bytes of a new bundle, for the tool (bundle-tool.ts): every package whole, checked by the loader and read back
 * the way this engine reads one before it is signed, none skipped. Throws BundleRefused.
 */
export function makeBundle({ serial, madeAt, packages, withdrawn, restored = [] }: { serial: number; madeAt: string; packages: Array<{ files: PackageFiles }>; withdrawn: Withdrawn[]; restored?: Restored[] }): Buffer {
  const sources = packages.map(({ files }) => {
    if (isMcpFiles(files)) {
      let server: LoadedMcp;
      try {
        server = loadMcpFiles(files);
      } catch (error) {
        throw new BundleRefused(`an MCP server does not load: ${(error as Error).message}`);
      }
      return { id: server.source.id, format: mcpFormatOf(server), files: Object.fromEntries([...files].map(([name, bytes]) => [name, bytes.toString("base64")])) };
    }
    let pkg: LoadedPackage;
    try {
      pkg = loadPackageFiles(files);
    } catch (error) {
      throw new BundleRefused(`a package does not load: ${(error as Error).message}`);
    }
    return { id: pkg.source.id, format: sourceFormatOf(pkg), files: Object.fromEntries([...files].map(([name, bytes]) => [name, bytes.toString("base64")])) };
  });
  const bytes = Buffer.from(`${JSON.stringify({ format: BUNDLE_FORMAT, serial, madeAt, sources, withdrawn, restored }, null, 2)}\n`, "utf8");
  const [skipped] = checkPackages(parseBundle(bytes)).skipped;
  if (skipped) throw new BundleRefused(`its source ${skipped.source} would be skipped: ${skipped.why}`);
  return bytes;
}

/** The signature file for `bytes`, by the gallery's private key. */
export const signBundle = (bytes: Buffer, key: KeyObject): Buffer => signFile(bytes, key);

export { publicKeyOf, signedBy, signerOf, trustedKeys } from "./signed-file.ts";

/**
 * A source someone shared: one source as a bundle holds one, `{"format", "id", "files"}`, UTF-8 JSON, unsigned, so
 * never reviewed. The connection engine adds it under IMPORTED_PREFIX + its id, which no gallery package has, so a
 * gallery source and an imported one never take each other's place. It reaches only https, and shares no sign-in.
 */
export const MAX_SHARED_BYTES = 256 * 1024;

const SHARED_FILE = /^(source\.json|operations\/[^/]+\.json|words\.[^/]+\.json)$/;

/** The shared file of the package `files`: its source, operations and words, read back as `readShared` reads one. Throws BundleRefused. */
export function makeShared(files: PackageFiles): Buffer {
  const kept = new Map([...files].filter(([name]) => SHARED_FILE.test(name)));
  let pkg: LoadedPackage;
  try {
    pkg = loadPackageFiles(kept);
  } catch (error) {
    throw new BundleRefused(`its package does not load: ${(error as Error).message}`);
  }
  const entry = { format: sourceFormatOf(pkg), id: pkg.source.id, files: Object.fromEntries([...kept].map(([name, bytes]) => [name, bytes.toString("base64")])) };
  const bytes = Buffer.from(`${JSON.stringify(entry, null, 2)}\n`, "utf8");
  readShared(bytes);
  return bytes;
}

/**
 * Reads a shared file by the bundle's own checks (its shape, paths, base64 and format as `parseBundle` reads a source,
 * then `checkPackages`) and the rules of a shared one, and gives it as it is added: under IMPORTED_PREFIX + its id,
 * only `source.json`'s `id` written anew, loaded again. Throws BundleRefused, or BundleNewer with `reads` SOURCE_FORMAT.
 */
export function readShared(bytes: Buffer): { id: string; files: PackageFiles; pkg: LoadedPackage } {
  if (bytes.length > MAX_SHARED_BYTES) throw new BundleRefused(`it is larger than ${MAX_SHARED_BYTES / 1024} KB`);
  let value: unknown;
  try {
    value = JSON.parse(bytes.toString("utf8"));
  } catch {
    throw new BundleRefused("it is not valid JSON");
  }
  if (!isObject(value) || typeof value.id !== "string" || !ID.test(value.id) || !Number.isSafeInteger(value.format) || (value.format as number) < 1) {
    throw new BundleRefused("it is not one source with its id, its format and its files");
  }
  if (value.id.length > 100 - IMPORTED_PREFIX.length) throw new BundleRefused(`its id is longer than ${100 - IMPORTED_PREFIX.length} characters`);
  if ((value.format as number) > SOURCE_FORMAT) throw new BundleNewer(value.format as number, SOURCE_FORMAT);
  const files = packageOf(value);
  if (typeof files === "string") throw new BundleRefused(files);
  if (isMcpFiles(files)) throw new BundleRefused("it is an MCP server, which a person adds as one of their MCP servers, not as a shared source");
  const other = [...files.keys()].find((name) => !SHARED_FILE.test(name));
  if (other) throw new BundleRefused(`it holds the file ${other}: a shared source holds only source.json, its operations and its words`);
  const [skipped] = checkPackages({ format: BUNDLE_FORMAT, serial: 1, madeAt: "", sources: [{ id: value.id, files }], skipped: [], withdrawn: [], restored: [] }).skipped;
  if (skipped) throw new BundleRefused(skipped.why);
  const source = JSON.parse(files.get("source.json")!.toString("utf8")) as Partial<Source> & Record<string, unknown>;
  if (source.kind === "imap") throw new BundleRefused("an IMAP mail source is not imported as a shared file");
  if (source.implements !== undefined) throw new BundleRefused("a shared source may not declare implements");
  if (source.signIn !== undefined) throw new BundleRefused("it shares a sign-in with other sources (signIn), which a shared source may not");
  if ([source.account ?? []].flat().some((f) => typeof f === "object" && f !== null && "storage" in f)) {
    throw new BundleRefused("it reads the account's name from the page's storage, which a shared source may not");
  }
  const plain = addressesOf(source).find((a) => !a.startsWith("{") && !a.startsWith("https://"));
  if (plain) throw new BundleRefused(`it reaches ${plain}: a shared source reaches only https addresses`);
  const id = `${IMPORTED_PREFIX}${value.id}`;
  const renamed = new Map(files).set("source.json", Buffer.from(`${JSON.stringify({ ...source, id }, null, 2)}\n`, "utf8"));
  let pkg: LoadedPackage;
  try {
    pkg = loadPackageFiles(renamed);
  } catch (error) {
    throw new BundleRefused(`its package does not load under the id ${id}: ${(error as Error).message}`);
  }
  return { id, files: renamed, pkg };
}

/**
 * Every address a source's source.json names, as written: its lists of origins, its requests' origins, its sign-in
 * address and the addresses of its account check; a `{settings.<name>}` template stands for an address the person gives.
 */
export function addressesOf(source: Partial<Source> & { pictureOrigins?: string[] }): string[] {
  return [...new Set([
    ...(source.login?.url ? [source.login.url] : []), ...(source.origins ?? []), ...(source.loginOrigins ?? []),
    ...(source.operationOrigins ?? []), ...(source.requests ?? []).map((r) => r.origin), ...(source.pictureOrigins ?? []),
    ...(source.accountResponse ?? []).map((r) => r.origin), ...(source.accountStatus ? [source.accountStatus.url] : []),
  ])];
}
