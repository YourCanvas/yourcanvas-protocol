import type { ErrorObject } from "ajv/dist/2020.js";
import { compileSchema } from "./schema.ts";
import { onList, patternSuffix, SECRET_NAME } from "./origins.ts";
import { narrowSuffix, publicSuffixLabels } from "./public-suffix.ts";
import { argFields, toolsOf } from "./mcp-call.ts";
import { DAY_FORMS, DAYS_AHEAD, isDayField, isTimeZone, MCP_DAYS_AHEAD, placeholders } from "./templates.ts";
import { interfaceProblem } from "./interfaces.ts";
import { isOpenRead, isTestFrom, kindOf, type ImapOperation, type ImapSource, type McpCall, type Versions, type Field, type Fields, type JsonSchema, type McpContext, type McpOperation, type McpSource, type McpWords, type OpenField, type OpenFields, type OpenOperation, type OpenSource, type Operation, type Source, type Step, type Words } from "./types.ts";
import { WORDS_TAG } from "./words.ts";

export { compileSchema };

/** A broken package: the rule it breaks (a name from format/README.md, or "schema" or "json"), and where. */
export class FormatError extends Error {
  readonly rule: string;
  readonly where: string;
  constructor(rule: string, where: string, detail: string) {
    super(`${where}: ${detail} (${rule})`);
    this.rule = rule;
    this.where = where;
  }
}

const settingsOf = (source: { settings?: JsonSchema }, format: string) => {
  const properties = (source.settings?.properties ?? {}) as Record<string, { format?: unknown }>;
  return Object.keys(properties).filter((name) => properties[name]?.format === format);
};

/** The settings of type url: the ones that may stand for a whole origin. */
export const urlSettings = (source: { settings?: JsonSchema }): string[] => settingsOf(source, "url");

/** The settings of type address (open sources only): a whole https address, such as a feed's, approved by the person. */
export const addressSettings = (source: { settings?: JsonSchema }): string[] => settingsOf(source, "address");

/**
 * The secret settings (`"writeOnly": true`): a value the person gives that is itself the key, such
 * as a calendar's private address. The engine never gives it back: not in a listing, a log line, a reason or a file.
 */
export const secretSettings = (source: { settings?: JsonSchema }): string[] => {
  const properties = (source.settings?.properties ?? {}) as Record<string, { writeOnly?: unknown }>;
  return Object.keys(properties).filter((name) => properties[name]?.writeOnly === true);
};

/**
 * The rows a list reads when its `limit` placeholder has no value: the `default` of the input field it names, as a
 * read that reads only a site's first page unless asked for more says it. Undefined without one.
 */
export function limitDefault(op: { limit?: number | string; input: JsonSchema }): number | undefined {
  if (typeof op.limit !== "string") return undefined;
  const name = /^\{input\.([A-Za-z_][A-Za-z0-9_]*)\}$/.exec(op.limit)?.[1];
  const field = name === undefined ? undefined : (op.input.properties as Record<string, { default?: unknown }> | undefined)?.[name];
  return field && Object.hasOwn(field, "default") ? (field.default as number) : undefined;
}

/** The most rows a read that pages gives one widget opened: as many as a limit's default may be (rule limit-default). */
export const MOST_PAGED = 500;

/**
 * How a list read pages, when it does: it reads the site's next page by its `more`, and its `limit` is a placeholder
 * naming an input field with a `maximum`. Then that field's name, the most rows to ask for (its maximum, at most
 * MOST_PAGED), the rows of one page (the field's default, else 25, never above the most), and the field of a row
 * that tells it from the others (its `more`'s key, when it names one). Undefined for any other read: one with a fixed
 * limit, without `more`, or whose limit field has no maximum.
 */
export function pagesOf(op: { more?: unknown; mcp?: { more?: unknown }; limit?: number | string; input: JsonSchema }): { input: string; most: number; step: number; key?: string } | undefined {
  if ((!op.more && !op.mcp?.more) || typeof op.limit !== "string") return undefined;
  const name = /^\{input\.([A-Za-z_][A-Za-z0-9_]*)\}$/.exec(op.limit)?.[1];
  const field = name === undefined ? undefined : (op.input.properties as Record<string, { maximum?: unknown }> | undefined)?.[name];
  const max = field?.maximum;
  if (name === undefined || typeof max !== "number" || !Number.isInteger(max) || max < 2) return undefined;
  const most = Math.min(max, MOST_PAGED);
  const given = limitDefault(op);
  const key = (op.more as { key?: unknown } | undefined)?.key;
  return { input: name, most, step: Math.min(typeof given === "number" && given >= 1 ? given : 25, most), ...(typeof key === "string" ? { key } : {}) };
}

/** Every rule's name, as format/README.md lists them. */
export const RULES = [
  "first-step-goto",
  "one-acting-click",
  "after-click-only-wait-extract",
  "read-fill-plain",
  "receipt-after-click",
  "confirm-names-list-read",
  "readback-names-input",
  "more-key-in-row",
  "limit-default",
  "every-template-resolves",
  "setting-whole-origin",
  "login-url-on-origins",
  "narrow-pattern",
  "account-open-needs-signed-in",
  "signed-in-signal",
  "account-check-on-origins",
  "storage-needs-signed-in",
  "account-name-not-secret",
  "returns-names-a-result",
  "list-fields-on-a-list",
  "id-is-file-name",
  "setting-whole-address",
  "fetch-on-origins",
  "fetch-time-zone",
  "words-tag",
  "words-match-english",
  "picture-in-a-read",
  "secret-is-address",
  "test-only-on-a-read",
  "test-from-same-source",
  "test-from-one-deep",
  "test-input-fits",
  "test-covers-required",
  "test-from-bounded",
  "mcp-address",
  "mcp-only-files",
  "mcp-context",
  "mcp-operation",
  "versions-both",
  "mcp-version",
  "imap-source",
  "imap-operation",
  "implements-contract",
] as const;
type Rule = (typeof RULES)[number];

function need(ok: unknown, rule: Rule, where: string, detail: string): asserts ok {
  if (!ok) throw new FormatError(rule, where, detail);
}

const SETTING_ORIGIN = /^\{settings\.([A-Za-z_][A-Za-z0-9_]*)\}(?=$|[/?#])/;

class Names {
  readonly settings: Set<string>;
  readonly urls: Set<string>;
  readonly addresses: Set<string>;
  readonly input: Set<string> | undefined;
  readonly results = new Set<string>();
  dates = false;
  constructor(source: { settings?: JsonSchema }, op?: { input: JsonSchema }) {
    this.settings = new Set(Object.keys((source.settings?.properties ?? {}) as object));
    this.urls = new Set(urlSettings(source));
    this.addresses = new Set(addressSettings(source));
    this.input = op ? new Set(Object.keys((op.input.properties ?? {}) as object)) : undefined;
  }

  path(p: string, where: string) {
    const [head, name] = p.split(".");
    if (head === "settings") {
      need(name !== undefined && this.settings.has(name), "every-template-resolves", where, `{${p}} names no setting of the source`);
      need(!this.urls.has(name!), "setting-whole-origin", where, `the setting ${name} is a whole origin; it may stand only at the start of an address`);
      need(!this.addresses.has(name!), "setting-whole-address", where, `the setting ${name} is a whole address; it may stand only as the whole address`);
    } else if (head === "days" && this.dates) {
      const [, n = "", form = "", ...more] = p.split(".");
      need(/^(0|[1-9]\d*)$/.test(n) && Number(n) <= DAYS_AHEAD && (DAY_FORMS as readonly string[]).includes(form) && !more.length, "every-template-resolves", where,
        `{${p}} names no day: a day is {days.<0 to ${DAYS_AHEAD}>.<${DAY_FORMS.join(", ")}>}`);
    } else if (head === "input") {
      need(this.input, "every-template-resolves", where, `{${p}}: source.json has no input`);
      need(name === undefined || this.input.has(name), "every-template-resolves", where, `{${p}} names no field of the input`);
    } else {
      need(this.results.has(head!), "every-template-resolves", where, `{${p}} names no input, setting or earlier result`);
    }
  }

  text(t: string, where: string) {
    for (const p of placeholders(t)) this.path(p, where);
  }

  address(t: string, where: string) {
    const first = SETTING_ORIGIN.exec(t);
    if (first && this.addresses.has(first[1]!)) {
      need(t === first[0], "setting-whole-address", where, `the setting ${first[1]} is a whole address; nothing may follow it`);
      return;
    }
    if (first) {
      need(this.settings.has(first[1]!), "every-template-resolves", where, `{settings.${first[1]}} names no setting of the source`);
      need(this.urls.has(first[1]!), "setting-whole-origin", where, `the setting ${first[1]} at the start of an address must be of type url`);
    }
    this.text(first ? t.slice(first[0].length) : t, where);
  }

  selector(s: string, where: string) {
    for (const p of placeholders(s)) {
      need(p.startsWith("input.") || this.results.has(p.split(".")[0]!), "every-template-resolves", where,
        `a selector may hold only {input.x} or a value of an earlier extract, not {${p}}`);
      this.path(p, where);
    }
  }

  fields(fields: Fields, where: string) {
    for (const [name, field] of Object.entries(fields)) {
      for (const f of [field].flat()) this.field(f, `${where}.${name}`);
    }
  }

  field(f: Field, where: string) {
    for (const key of ["css", "up", "page", "self", "without"] as const) if (f[key] !== undefined) this.selector(f[key], where);
    for (const key of ["skip", "only"] as const) {
      const match = f[key];
      if (typeof match === "string") this.selector(match, where);
      else if (match?.css !== undefined) this.selector(match.css, where);
    }
    if (f.each) this.fields(f.each, where);
  }
}

export function checkSource(source: Source) {
  const names = new Names(source);
  need(!names.addresses.size, "setting-whole-address", "source.json: settings", "a whole-address setting is only for an open source");
  secretsAreAddresses(source);
  for (const key of ["origins", "loginOrigins", "operationOrigins"] as const) {
    (source[key] ?? []).forEach((o, i) => names.address(o, `source.json: ${key}[${i}]`));
  }
  for (const key of ["origins", "loginOrigins"] as const) {
    (source[key] ?? []).forEach((o, i) => {
      const suffix = patternSuffix(o);
      need(suffix === undefined || narrowSuffix(suffix), "narrow-pattern", `source.json: ${key}[${i}]`,
        `${o} is too wide: a pattern's suffix lies at least two labels past its public suffix, as https://*.cdn.example.com`);
    });
  }
  (source.requests ?? []).forEach((r, i) => names.address(r.origin, `source.json: requests[${i}].origin`));
  names.address(source.login.url, "source.json: login.url");
  const onOrigins = (address: string) => {
    const setting = SETTING_ORIGIN.exec(address)?.[0];
    return setting ? source.origins.includes(setting) : onList(source.origins, URL.parse(address)?.origin ?? "");
  };
  need(onOrigins(source.login.url), "login-url-on-origins", "source.json: login.url", "login.url must lie within origins: the account check after a sign-in loads it");
  const account = source.account === undefined ? [] : [source.account].flat();
  account.forEach((f, i) => {
    const at = Array.isArray(source.account) ? `source.json: account[${i}]` : "source.json: account";
    if ("storage" in f) {
      need(source.signedIn !== undefined, "storage-needs-signed-in", at, "a value of the page's storage outlives the sign-in, so a source that reads one has signedIn");
      need(!SECRET_NAME.test(f.storage), "account-name-not-secret", at, `${f.storage} may hold a secret: an account's name is never read from it`);
    } else {
      pictures({ account: f }, "source.json", false);
      names.field(f, at);
    }
  });
  const jsonNames: Array<[string, { path: string }]> = [
    ...(source.accountResponse ?? []).flatMap((r, i) => [r.name].flat().map((n): [string, { path: string }] => [`source.json: accountResponse[${i}].name`, n])),
    ...(source.accountStatus?.name ? [source.accountStatus.name].flat().map((n): [string, { path: string }] => ["source.json: accountStatus.name", n]) : []),
  ];
  for (const [at, { path }] of jsonNames) {
    need(!path.split(".").some((key) => SECRET_NAME.test(key)), "account-name-not-secret", at, `${path} may hold a secret: an account's name is never read from it`);
  }
  names.selector(source.signedOut, "source.json: signedOut");
  if (source.challenge !== undefined) names.selector(source.challenge, "source.json: challenge");
  if (source.signedIn !== undefined) names.selector(source.signedIn, "source.json: signedIn");
  need(source.signedIn !== undefined || source.account !== undefined, "signed-in-signal", "source.json",
    "a source needs signedIn or account: every page a run reads is checked with one of them");
  if (source.accountOpen !== undefined) {
    const nested = Array.isArray(source.accountOpen[0]);
    clickPaths(source.accountOpen).forEach((path, i) => path.forEach((s, j) => names.selector(s, `source.json: accountOpen${nested ? `[${i}]` : ""}[${j}]`)));
    need(source.signedIn !== undefined && source.account !== undefined, "account-open-needs-signed-in", "source.json: accountOpen",
      "accountOpen needs signedIn, which later pages are checked with, and account, which it shows");
  }
  (source.accountResponse ?? []).forEach((r, i) => {
    const at = `source.json: accountResponse[${i}].origin`;
    names.address(r.origin, at);
    need(onOrigins(r.origin), "account-check-on-origins", at, `${r.origin} must be on origins: the sign-in check's page receives it`);
  });
  if (source.accountStatus !== undefined) {
    names.address(source.accountStatus.url, "source.json: accountStatus.url");
    need(onOrigins(source.accountStatus.url), "account-check-on-origins", "source.json: accountStatus.url",
      "accountStatus.url must lie within origins: the sign-in check asks for it in the account's browser");
  }
}

/** A source's `accountOpen` as its click paths: one path (format 12) or several (format 18). */
export const clickPaths = (open: string[] | string[][]): string[][] =>
  open.length && Array.isArray(open[0]) ? (open as string[][]) : [open as string[]];

const returned = (op: Operation) =>
  op.steps?.filter((s): s is Extract<Step, { extract: unknown }> => "extract" in s && s.as === op.returns).at(-1);

/** The row fields of a list read: its returned extract has one field, and that field is a list. Else undefined. */
export function rowFields(op: Operation): Set<string> | undefined {
  const fields = returned(op)?.extract;
  if (op.effect !== "read" || !fields || Object.keys(fields).length !== 1) return undefined;
  const lists = [Object.values(fields)[0]!].flat().filter((f) => f.each);
  if (!lists.length) return undefined;
  return new Set(lists.flatMap((f) => Object.keys(f.each!)));
}

function mcpRowFields(call: McpCall): Set<string> | undefined {
  if (Object.keys(call.map).length !== 1) return undefined;
  const lists = [Object.values(call.map)[0]!].flat().filter((f) => f.each);
  return lists.length ? new Set(lists.flatMap((f) => Object.keys(f.each!))) : undefined;
}

export function checkOperation(source: Source, op: Operation, where: string) {
  need(where === `operations/${op.id}.json`, "id-is-file-name", where, `the file must be named after its id, ${op.id}.json`);
  const names = new Names(source, op);
  if (op.steps === undefined) {
    need(source.versions !== undefined && op.mcp !== undefined, "mcp-version", where, "an operation without steps runs Via MCP, only in a source with versions");
    if (typeof op.limit === "string") names.path(op.limit.slice(1, -1), `${where}: limit`);
    limitDefaultFits(op, `${where}: limit`);
    need(op.limit === undefined || (op.effect === "read" && mcpRowFields(op.mcp)), "list-fields-on-a-list", `${where}: limit`, "limit is only for a list: a read whose map has one field, a list (each)");
    return;
  }
  const action = op.effect === "action";
  let acting: number | undefined;
  const atClick: string[] = [];
  op.steps.forEach((step, i) => {
    const at = `${where}: steps[${i}]`;
    const kind = kindOf(step);
    need(i > 0 || kind === "goto", "first-step-goto", at, "the first step must be a goto: the account is checked on the operation's first page");
    if (("click" in step || "fill" in step) && step.acts) {
      need(action && acting === undefined, "one-acting-click", at, action ? "an action has exactly one acting step" : "a read has no acting step");
    }
    if (acting !== undefined) need(kind === "wait" || kind === "extract", "after-click-only-wait-extract", at, "after the acting click come only wait and extract");
    if ("goto" in step) {
      for (const t of [step.goto].flat()) names.address(t, at);
      for (const entry of Object.values(step.query ?? {})) {
        if (typeof entry === "string") names.text(entry, at);
        else names.path(entry.when, at);
      }
    } else if ("wait" in step) {
      names.selector(step.wait, at);
    } else if ("fill" in step) {
      need(action || (step.press === undefined && step.entries === undefined), "read-fill-plain", at, "a read's fill presses no key and types no entries");
      names.selector(step.fill, at);
      names.text(step.value, at);
      if (step.acts) (acting = i), atClick.push(...names.results);
    } else if ("click" in step) {
      names.selector(step.click, at);
      if (step.acts) (acting = i), atClick.push(...names.results);
    } else if ("reveal" in step) {
      names.selector(step.reveal, at);
    } else {
      names.fields(step.extract, at);
      pictures(step.extract, at, !action);
      names.results.add(step.as);
    }
  });
  need(!action || acting !== undefined, "one-acting-click", where, "an action needs exactly one click or press with \"acts\": true");
  need(op.returns !== undefined && names.results.has(op.returns), "returns-names-a-result", `${where}: returns`, `no extract step is named ${op.returns}`);
  if (action && acting !== undefined) {
    const receipt = op.steps.findLastIndex((s) => "extract" in s && s.as === op.returns);
    need(receipt > acting, "receipt-after-click", `${where}: returns`, "an action's receipt is read after its acting click; an extract before it is only for the steps after");
  }
  if (typeof op.limit === "string") names.path(op.limit.slice(1, -1), `${where}: limit`);
  limitDefaultFits(op, `${where}: limit`);
  if (op.empty?.selector !== undefined) names.selector(op.empty.selector, `${where}: empty`);

  const rows = rowFields(op);
  for (const key of ["limit", "more", "empty"] as const) {
    need(op[key] === undefined || rows, "list-fields-on-a-list", `${where}: ${key}`, `${key} is only for a list: a read whose returned extract has one field, a list (each)`);
  }
  if (op.more) {
    names.selector("scroll" in op.more ? op.more.scroll : op.more.next, `${where}: more`);
    need(rows!.has(op.more.key), "more-key-in-row", `${where}: more.key`, `${op.more.key} is not a field of the list's rows`);
  }
  const all = [...names.results];
  names.results.clear();
  for (const r of atClick) names.results.add(r);
  (op.readBack ?? []).forEach((r, i) => {
    const at = `${where}: readBack[${i}]`;
    names.selector(r.selector, at);
    if (r.entries !== undefined) names.selector(r.entries, at);
    if (r.without !== undefined) names.selector(r.without, at);
    need(names.input!.has(r.input), "readback-names-input", at, `${r.input} is not a field of the input`);
  });
  for (const r of all) names.results.add(r);
  if (op.confirm) {
    const visit = (v: unknown, at: string): void => {
      if (typeof v === "string") names.text(v, at);
      else if (v && typeof v === "object") for (const x of Object.values(v)) visit(x, at);
    };
    if (op.confirm.absent) names.results.clear();
    visit(op.confirm.input ?? {}, `${where}: confirm.input`);
  }
}

function limitDefaultFits(op: { limit?: number | string; input: JsonSchema }, where: string) {
  const given = limitDefault(op);
  need(given === undefined || (Number.isInteger(given) && given >= 1 && given <= 500), "limit-default", where, "the default of the input field limit names is a whole number from 1 to 500");
}

function pictures(fields: Fields | OpenFields, at: string, read: boolean) {
  for (const [name, given] of Object.entries(fields)) {
    for (const f of [given].flat() as Array<Field | OpenField>) {
      if (f.each) pictures(f.each, at, read);
      if (f.type !== "picture") continue;
      need(read, "picture-in-a-read", `${at}: ${name}`, "only a read takes pictures");
      need(f.default === null, "picture-in-a-read", `${at}: ${name}`, "a picture field says \"default\": null: a picture not taken is null");
    }
  }
}

/** The rules between operations of one package. */
export function checkPackage(ops: Operation[]) {
  const byId = new Map(ops.map((o) => [o.id, o]));
  for (const op of ops) {
    if (!op.confirm) continue;
    const where = `operations/${op.id}.json: confirm`;
    const list = byId.get(op.confirm.operation);
    const rows = list && rowFields(list);
    need(rows, "confirm-names-list-read", where, `${op.confirm.operation} is not a list read of this source`);
    const receipt = new Set(Object.keys(returned(op)!.extract));
    op.confirm.pairs.forEach((pair, i) => {
      need(rows.has(pair.row), "confirm-names-list-read", `${where}.pairs[${i}]`, `${pair.row} is not a field of ${op.confirm!.operation}'s rows`);
      if (pair.receipt !== undefined) need(!op.confirm!.absent, "confirm-names-list-read", `${where}.pairs[${i}]`, "a confirm by absence pairs the row with the input: a removal's receipt names no row");
      if (pair.receipt !== undefined) need(receipt.has(pair.receipt), "confirm-names-list-read", `${where}.pairs[${i}]`, `${pair.receipt} is not a field of the receipt`);
      else need(Object.hasOwn((op.input.properties ?? {}) as object, pair.input!), "confirm-names-list-read", `${where}.pairs[${i}]`, `${pair.input} is not a field of the input`);
    });
  }
}

function secretsAreAddresses(source: { settings?: JsonSchema }) {
  const addresses = addressSettings(source);
  for (const name of secretSettings(source)) need(addresses.includes(name), "secret-is-address", "source.json: settings", `the secret setting ${name} must be a whole address ("format": "address")`);
}

/** An open source: its origins are exact https origins (the schema) or a whole-origin or whole-address setting. */
export function checkOpenSource(source: OpenSource) {
  secretsAreAddresses(source);
  const names = new Names(source);
  source.operationOrigins.forEach((o, i) => names.address(o, `source.json: operationOrigins[${i}]`));
}

/**
 * An MCP server's source.json: its address is https, on its site's own domain (the site's host or under it), with no
 * user, password, query or fragment, so no entry can hold a key or point away from the service it names.
 */
export function checkMcpSource(source: McpSource, files: Iterable<string>) {
  for (const name of files) {
    need(name === "source.json" || name === "LICENSE" || /^words\.[^/]+\.json$/.test(name) || /^operations\/[^/]+\.json$/.test(name), "mcp-only-files", name, "an MCP server's folder holds only source.json, its words, its LICENSE and its operations");
  }
  const url = URL.parse(source.mcp.url);
  const site = URL.parse(source.site);
  const where = "source.json: mcp.url";
  need(url && url.protocol === "https:" && url.hostname, "mcp-address", where, "the address must be a whole https address");
  need(!url.username && !url.password && !url.search && !url.hash, "mcp-address", where, "the address must have no user, password, query or fragment");
  const domain = site?.hostname.replace(/^www\./, "") ?? "";
  need(domain && (url.hostname === domain || url.hostname.endsWith(`.${domain}`)), "mcp-address", where, `the address must be on the site's own domain, ${domain || source.site}`);
  need(source.mcp.help === undefined || URL.parse(source.mcp.help)?.protocol === "https:", "mcp-address", "source.json: mcp.help", "the help page is https");
  const context = source.mcp.context;
  if (context) need(source.mcp.tools?.[context.tool] === "read", "mcp-context", "source.json: mcp.context.tool", `the account's tool is one mcp.tools judges read, and ${context.tool} is not`);
  const account = source.mcp.account;
  if (source.mcp.scopes !== undefined) {
    need(account !== undefined && "claim" in account, "mcp-operation", "source.json: mcp.scopes", "mcp.scopes needs an email claim (mcp.account.claim)");
  }
  if (account && "tool" in account) {
    need(source.mcp.tools?.[account.tool] === "read", "mcp-operation", "source.json: mcp.account.tool", `the account's lookup reads: mcp.tools judges ${account.tool} read`);
    for (const field of argFields(account.args)) need(false, "mcp-operation", "source.json: mcp.account.args", `the account's lookup has no input, and names ${field || "a field"}`);
  }
}

/** An MCP server's words say only what source.json and its operations say, under their keys. */
export function checkMcpWords(source: McpSource, words: McpWords, where: string, operations: string[] = []) {
  for (const key of ["about", "costs", "note"] as const) {
    need(words[key] === undefined || source[key] !== undefined, "words-match-english", `${where}: ${key}`, `the server has no ${key} in English`);
  }
  for (const id of Object.keys(words.operations ?? {})) {
    need(operations.includes(id), "words-match-english", `${where}: operations.${id}`, `the server has no operation ${id}`);
  }
}

/**
 * A typed operation of an MCP server: named after its file; its input an object that takes no other field; `call` never
 * one of the input's fields, as it is merged after them.
 */
export function checkMcpOperation(op: McpOperation, where: string, tools: Record<string, "read" | "write"> | undefined, context?: McpContext) {
  need(tools !== undefined && Object.hasOwn(tools, op.tool), "mcp-operation", `${where}: tool`, `source.json's mcp.tools judges every tool an operation uses, and has no ${op.tool}`);
  need(op.effect === "read" || tools![op.tool] === "write", "mcp-operation", `${where}: tool`, `an action's tool is a write tool, and mcp.tools says ${op.tool} only reads`);
  need(where === `operations/${op.id}.json`, "id-is-file-name", where, `the file must be named after its id, ${op.id}.json`);
  need(op.extract !== "answer" || op.map !== undefined, "mcp-operation", `${where}: extract`, "the whole answer is read only by a map");
  need(op.more === undefined || (op.map !== undefined && op.effect === "read"), "mcp-operation", `${where}: more`, "only a read with a map has a next page");
  need(op.partial === undefined || op.map !== undefined, "mcp-operation", `${where}: partial`, "only an operation with a map says what was left out");
  if (op.map) {
    noPictures(op.map, `${where}: map`);
    mapCovers(op.map, op.output, `${where}: map`);
  }
  const input = op.input as { type?: unknown; additionalProperties?: unknown; properties?: Record<string, unknown> };
  need(input.type === "object" && input.additionalProperties === false, "mcp-operation", `${where}: input`, "the input is an object with additionalProperties false");
  const read = op.effect === "read";
  const found = new Set<string>();
  const fields = new Map<string, OpenField | OpenField[]>();
  const lookupOf = new Map<string, number>();
  [op.before ?? []].flat().forEach((lookup, i) => {
    const at = `${where}: before${Array.isArray(op.before) ? `[${i}]` : ""}`;
    need(tools?.[lookup.tool] === "read", "mcp-operation", `${at}.tool`, `a lookup reads: mcp.tools judges ${lookup.tool} read`);
    need(!context || lookup.tool !== context.tool, "mcp-context", `${at}.tool`, `${lookup.tool} lists the accounts, which no operation calls`);
    noPictures(lookup.map, `${at}.map`);
    checkArgsTemplate(lookup.args, input.properties ?? {}, new Set([...found, ...(context?.take ?? [])]), read, "mcp-operation", `${at}.args`);
    for (const name of Object.keys(lookup.map)) {
      need(!found.has(name) && !context?.take.includes(name), "mcp-operation", `${at}.map.${name}`, `an earlier lookup finds ${name} already`);
      found.add(name);
      fields.set(name, lookup.map[name]!);
      lookupOf.set(name, i);
    }
  });
  if (op.args !== undefined) {
    checkArgsTemplate(op.args, input.properties ?? {}, read ? found : new Set(), read, "mcp-operation", `${where}: args`);
    if (!read) {
      const whole = (node: unknown): boolean => typeof node === "string" ? !node.includes("{") || /^\{input\.[A-Za-z_][A-Za-z0-9_]*\}$/.test(node)
        : Array.isArray(node) ? node.every(whole)
        : node && typeof node === "object" ? Object.entries(node).every(([k, v]) => !k.startsWith("$") && whole(v)) : true;
      need(whole(op.args), "mcp-operation", `${where}: args`, "an action's args send each input field whole ({input.<field>}) or a fixed value, never a text around one, a $split or a $if");
    }
  }
  const required = new Set((input as { required?: unknown }).required as string[] | undefined ?? []);
  for (const [i, check] of (op.readBack ?? []).entries()) {
    const at = `${where}: readBack[${i}]`;
    need(!read, "mcp-operation", at, "only an action checks what a lookup found");
    need(found.has(check.before), "mcp-operation", `${at}.before`, `no lookup before the call finds ${check.before}`);
    need(required.has(check.input), "mcp-operation", `${at}.input`, `${check.input} is not a required field of the input`);
    const field = fields.get(check.before);
    need(field === undefined || (!Array.isArray(field) && field.path !== undefined && !Object.hasOwn(field, "default") && !field.each && !field.find && field.has === undefined
      && (field.type === undefined || field.type === "text") && field.divide === undefined && field.decimals === undefined),
      "mcp-operation", `${at}.before`, `${check.before} is read from one path of the answer as it is or as text, with no default, each, find, has, divide or decimals`);
  }
  const sent = new Set((op.args === undefined ? [] : argFields(op.args)).filter((f) => f.startsWith("input.")).map((f) => f.slice(6)));
  if (op.readBack?.length && op.args !== undefined) {
    const checkedLookups = new Set(op.readBack.map((check) => lookupOf.get(check.before)));
    for (const i of checkedLookups) {
      need(op.readBack.some((check) => lookupOf.get(check.before) === i && sent.has(check.input)), "mcp-operation", `${where}: readBack`,
        "each lookup a check reads is checked on a field the call sends, such as the item's id, so the item checked is the item acted on");
    }
  }
  if (!read && op.args !== undefined) {
    const used = new Set(sent);
    for (const check of op.readBack ?? []) used.add(check.input);
    for (const name of Object.keys(input.properties ?? {})) {
      need(used.has(name), "mcp-operation", `${where}: input.${name}`, `the call neither sends ${name} nor checks it, so the approval would show it for nothing`);
    }
  }
  const call = op.call ?? {};
  for (const [key, value] of Object.entries(call)) {
    const under = typeof value === "object";
    need(under === (key === op.inputAt), "mcp-operation", `${where}: call.${key}`, op.inputAt ? `only call.${op.inputAt} is an object, of fixed fields beside the input's` : "a call's fields are texts, numbers or booleans");
    need(under || !Object.hasOwn(input.properties ?? {}, key) || op.inputAt !== undefined, "mcp-operation", `${where}: call.${key}`, `${key} is fixed by call, so the input cannot have it too`);
  }
  const fixed = op.inputAt ? Object.keys((call[op.inputAt] as Record<string, unknown> | undefined) ?? {}) : [];
  for (const key of fixed) {
    need(!Object.hasOwn(input.properties ?? {}, key), "mcp-operation", `${where}: call.${op.inputAt}.${key}`, `${key} is fixed by call, so the input cannot have it too`);
  }
  if (context) {
    need(op.tool !== context.tool, "mcp-context", `${where}: tool`, `${op.tool} lists the accounts, which no operation calls`);
    const own = op.args !== undefined ? Object.keys(op.args as Record<string, unknown>) : op.inputAt ? [...Object.keys(call), op.inputAt] : [...Object.keys(call), ...Object.keys(input.properties ?? {})];
    for (const key of context.take) need(!own.includes(key), "mcp-context", `${where}`, `${key} is the account's, which the engine adds, so neither the input nor call has it`);
  }
}

function openRows(op: OpenOperation): Set<string> | undefined {
  const fields = op.steps[1].extract;
  if (Object.keys(fields).length !== 1) return undefined;
  const lists = [Object.values(fields)[0]!].flat().filter((f: OpenField) => f.each);
  return lists.length ? new Set(lists.flatMap((f) => Object.keys(f.each as OpenFields))) : undefined;
}

export function checkOpenOperation(source: OpenSource, op: OpenOperation, where: string) {
  need(where === `operations/${op.id}.json`, "id-is-file-name", where, `the file must be named after its id, ${op.id}.json`);
  const names = new Names(source, op);
  const [fetch, extract] = op.steps;
  const at = `${where}: steps[0]`;
  names.dates = true;
  names.address(fetch.fetch, at);
  const fixed = URL.parse(fetch.fetch);
  need(!fixed || source.operationOrigins.includes(fixed.origin), "fetch-on-origins", at, "a whole address in fetch must lie on the source's operationOrigins");
  for (const entry of Object.values(fetch.query ?? {})) {
    if (typeof entry === "string") names.text(entry, at);
    else if ("when" in entry) names.path(entry.when, at);
    else names.path(entry.value.slice(1, -1), at);
  }
  names.dates = false;
  if (fetch.timeZone !== undefined) {
    const named = [fetch.fetch, ...Object.values(fetch.query ?? {}).filter((q): q is string => typeof q === "string")].some((t) => placeholders(t).some((p) => p.startsWith("days.")));
    need(isTimeZone(fetch.timeZone) && named, "fetch-time-zone", `${at}: timeZone`, "timeZone is an IANA time zone name, such as Europe/Oslo, on a fetch that names a day");
  }
  pictures(extract.extract, `${where}: steps[1]`, true);
  names.results.add(extract.as);
  need(op.returns === extract.as, "returns-names-a-result", `${where}: returns`, `no extract step is named ${op.returns}`);
  if (typeof op.limit === "string") names.path(op.limit.slice(1, -1), `${where}: limit`);
  limitDefaultFits(op, `${where}: limit`);
  need(op.limit === undefined || openRows(op), "list-fields-on-a-list", `${where}: limit`, "limit is only for a list: a read whose extract has one field, a list (each)");
}

/** A words file's name: `words.<tag>.json`, a tag of another language than English. */
export function checkWordsTag(tag: string, where: string) {
  need(WORDS_TAG.test(tag) && tag !== "en", "words-tag", where, "the tag must be a language other than English, maybe with a script and a region, such as nl or pt-BR");
}

/**
 * A words file says only what the English says, under its keys: the name, the about and via the source has, a setting's
 * title or description the English setting has, an operation's title and its sends where it has one, both together.
 */
export function checkWords(source: Source | OpenSource | ImapSource, operations: Array<Operation | OpenOperation | ImapOperation>, words: Words, where: string) {
  const versions = (source as Source).versions;
  for (const [version, said] of Object.entries(words.versions ?? {})) {
    const english = versions?.[version as keyof Versions];
    need(english, "words-match-english", `${where}: versions.${version}`, `the source has no version ${version}`);
    for (const key of Object.keys(said)) {
      need(english![key as "about" | "limits"] !== undefined, "words-match-english", `${where}: versions.${version}.${key}`, `the version ${version} has no ${key} in English`);
    }
  }
  for (const key of ["about", "via"] as const) {
    need(words[key] === undefined || source[key] !== undefined, "words-match-english", `${where}: ${key}`, `the source has no ${key} in English`);
  }
  const settings = (source.settings?.properties ?? {}) as Record<string, Record<string, unknown>>;
  for (const [name, said] of Object.entries(words.settings ?? {})) {
    const english = Object.hasOwn(settings, name) ? settings[name] : undefined;
    need(english, "words-match-english", `${where}: settings.${name}`, `the source has no setting ${name}`);
    for (const key of Object.keys(said)) {
      need(typeof english![key] === "string", "words-match-english", `${where}: settings.${name}.${key}`, `the setting ${name} has no ${key} in English`);
    }
  }
  for (const [id, said] of Object.entries(words.operations ?? {})) {
    const english = operations.find((o) => o.id === id);
    need(english, "words-match-english", `${where}: operations.${id}`, `the source has no operation ${id}`);
    need(said.sends === undefined || "sends" in english!, "words-match-english", `${where}: operations.${id}.sends`, `the operation ${id} has no sends in English`);
    need(said.title !== undefined && ("sends" in english! ? said.sends !== undefined : true), "words-match-english", `${where}: operations.${id}`,
      `the operation's words give all of its texts together: its title${"sends" in english! ? " and its sends" : ""}`);
  }
}

function bounded(field: unknown): boolean {
  if (!field || typeof field !== "object") return false;
  const f = field as Record<string, unknown>;
  if (Array.isArray(f.enum) || "const" in f) return true;
  const types = [f.type].flat();
  if (types.length !== 1) return false;
  const [type] = types;
  if (type === "boolean") return true;
  if (type === "string") return typeof f.pattern === "string" || typeof f.maxLength === "number";
  if (type === "number" || type === "integer") {
    return (typeof f.minimum === "number" || typeof f.exclusiveMinimum === "number") && (typeof f.maximum === "number" || typeof f.exclusiveMaximum === "number");
  }
  return false;
}

const firstError = (errors: ErrorObject[] | null | undefined) => {
  const e = errors?.[0];
  return e ? `${e.instancePath || "(top)"} ${e.message}` : "does not fit";
};

/**
 * The rules of the test blocks of one package's operations: only a read has one; a value from elsewhere comes from
 * another read of this source that itself takes none, at a field whose schema keeps it small; the values as they are fit
 * the input; every required field has a value.
 */
export function checkTests(ops: Array<Operation | OpenOperation | ImapOperation>) {
  const byId = new Map(ops.map((o) => [o.id, o]));
  for (const op of ops) {
    if (!op.test) continue;
    const where = `operations/${op.id}.json: test`;
    need(op.effect === "read", "test-only-on-a-read", where, "only a read has a test: an action runs only on an approval");
    const properties = (op.input.properties ?? {}) as Record<string, unknown>;
    const given = Object.entries(op.test.input);
    const fromKeys = new Set<string>();
    for (const [name, value] of given) {
      if (!isTestFrom(value)) continue;
      fromKeys.add(name);
      const at = `${where}.input.${name}`;
      const from = byId.get(value.$from);
      need(from && from.id !== op.id && from.effect === "read", "test-from-same-source", at, `${value.$from} is not another read of this source`);
      if (!isOpenRead(op) && !isOpenRead(from) && !("command" in op) && !("command" in from)) {
        need((op.steps === undefined || from.steps !== undefined) && (op.mcp === undefined || from.mcp !== undefined),
          "test-from-same-source", at, `${value.$from} does not run in every version ${op.id} runs in`);
      }
      need(!Object.values(from.test?.input ?? {}).some(isTestFrom), "test-from-one-deep", at,
        `${value.$from} takes a value from another read itself; a read others take a value from takes none`);
      need(Object.hasOwn(properties, name) && bounded(properties[name]), "test-from-bounded", at,
        `the input field ${name} takes a value from ${value.$from}, so its schema must keep it small: a pattern or maxLength, both bounds of a number, or an enum`);
    }
    const required = Array.isArray(op.input.required) ? (op.input.required as string[]) : [];
    const missing = required.filter((name) => !Object.hasOwn(op.test!.input, name));
    need(!missing.length, "test-covers-required", `${where}.input`, `the required input ${missing.join(", ")} has no value`);
    const literals = Object.fromEntries(given.filter(([name]) => !fromKeys.has(name)));
    const schema = { ...op.input, required: required.filter((name) => !fromKeys.has(name)) };
    const fits = compileSchema(schema);
    need(fits(literals), "test-input-fits", `${where}.input`, `the values do not fit the input: ${firstError(fits.errors)}`);
  }
}

/** A host's registrable domain: its public suffix and one label more. */
export function registrableDomain(host: string): string {
  const labels = host.toLowerCase().split(".");
  return labels.slice(-(publicSuffixLabels(labels.join(".")) + 1)).join(".");
}


/**
 * A source of two versions (source format 19): its MCP server's address on the site's own domain, the help page https,
 * never in a file a person imports, and each version with an operation of its own. An operation's `mcp` only in such
 * a source.
 */
export function checkVersions(source: Source, ops: Operation[], imported: boolean) {
  const versions = source.versions;
  if (!versions) {
    for (const op of ops) need(op.mcp === undefined, "mcp-version", `operations/${op.id}.json: mcp`, "an operation runs Via MCP only in a source with versions");
    return;
  }
  need(!imported, "versions-both", "source.json: versions", "a source a person imports has one version, Via browser");
  const url = URL.parse(versions.mcp.url);
  need(url && url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash && !url.port, "mcp-address", "source.json: versions.mcp.url",
    "the server's address is https, with no user, password, port, query or fragment");
  const site = URL.parse(source.site ?? "");
  need(site, "mcp-address", "source.json: site", "a source with versions names its site");
  const own = registrableDomain(site.hostname);
  need(registrableDomain(url.hostname) === own || source.origins.includes(url.origin), "mcp-address", "source.json: versions.mcp.url",
    `${url.hostname} is not on ${own}, the site's own domain, and ${url.origin} is not one of origins`);
  need(versions.mcp.help === undefined || URL.parse(versions.mcp.help)?.protocol === "https:", "mcp-address", "source.json: versions.mcp.help", "the help page is https");
  need(ops.some((o) => o.steps !== undefined), "versions-both", "source.json: versions", "Via browser needs at least one operation with steps");
  need(ops.some((o) => o.mcp !== undefined), "versions-both", "source.json: versions", "Via MCP needs at least one operation with mcp");
  const account = versions.mcp.account;
  if (versions.mcp.scopes !== undefined) {
    need("claim" in account, "mcp-version", "source.json: versions.mcp.scopes", "versions.mcp.scopes needs an email claim (versions.mcp.account.claim)");
  }
  if ("tool" in account) {
    need(versions.mcp.tools[account.tool] === "read", "mcp-version", "source.json: versions.mcp.account.tool", `the account's lookup reads: versions.mcp.tools judges ${account.tool} read`);
    for (const field of argFields(account.args)) need(false, "mcp-version", "source.json: versions.mcp.account.args", `the account's lookup has no input, and names ${field || "a field"}`);
  }
  for (const op of ops) if (op.mcp) checkMcpCall(versions, op, op.mcp, `operations/${op.id}.json: mcp`);
}

function checkArgsTemplate(args: unknown, input: Record<string, unknown>, found: Set<string>, allowDays: boolean, rule: Rule, at: string) {
  const ownKeys = (node: unknown): void => {
    if (Array.isArray(node)) node.forEach(ownKeys);
    else if (node && typeof node === "object") {
      const keys = Object.keys(node);
      need(!keys.includes("$split") || keys.length === 1, rule, at, "a $split stands alone in its object");
      need(!keys.includes("$if") || keys.every((k) => ["$if", "then", "else"].includes(k)), rule, at, "a $if has only then and else beside it");
      for (const k of ["$if", "$split"]) {
        if (keys.includes(k)) need(argFields((node as Record<string, unknown>)[k]).every((f) => f.startsWith("input.")), rule, at, `a ${k} takes only the input's fields, never a lookup's or day's`);
      }
      for (const [k, v] of Object.entries(node)) {
        need(!k.startsWith("$") || k === "$split" || k === "$if", rule, at, `an argument's key ${k} is none of the template's own ($split, $if)`);
        ownKeys(v);
      }
    }
  };
  ownKeys(args);
  for (const field of argFields(args)) {
    const [from, name, ...deeper] = field.split(".") as ["input" | "before" | "days" | "", string, ...string[]];
    if (from === "days") {
      need(allowDays && isDayField(field, MCP_DAYS_AHEAD), rule, at,
        allowDays ? `{${field}} names no day: a day is {days.<0 to ${MCP_DAYS_AHEAD}>.<${DAY_FORMS.join(", ")}>}` : "a day placeholder is only for a read, never an action");
      continue;
    }
    need((from === "input" || from === "before") && !deeper.length, rule, at,
      allowDays ? "an argument names fields only as {input.<field>}, {before.<field>} or {days.<n>.<form>}" : "an argument names fields only as {input.<field>} or {before.<field>}");
    if (from === "input") need(Object.hasOwn(input, name), rule, at, `the input has no ${name}`);
    else need(found.has(name), rule, at, `no lookup before it finds ${name}`);
  }
}

function checkMcpCall(versions: Versions, op: Operation, call: McpCall, where: string) {
  const tools = versions.mcp.tools;
  if (typeof call.tool !== "string") {
    const field = /^\{input\.([A-Za-z_][A-Za-z0-9_]*)\}$/.exec(call.tool.$if)?.[1];
    need(field !== undefined && Object.hasOwn((op.input.properties ?? {}) as object, field), "mcp-version", `${where}.tool`, `the input has no ${field}`);
  }
  for (const tool of toolsOf(call)) {
    need(Object.hasOwn(tools, tool), "mcp-version", `${where}.tool`, `versions.mcp.tools judges every tool an operation calls, and has no ${tool}`);
    need((op.effect === "action") === (tools[tool] === "write"), "mcp-version", `${where}.tool`,
      op.effect === "action" ? `an action's tool is a write tool, and ${tool} only reads` : `a read's tool is a read tool, and ${tool} can write`);
  }
  const input = (op.input.properties ?? {}) as Record<string, unknown>;
  const found = new Set<string>();
  const allowDays = op.effect === "read";
  const inputFinds = (map: OpenFields, at: string): void => Object.values(map).forEach((f) => [f].flat().forEach((one) => {
    for (const v of Object.values(one.find ?? {})) {
      const name = /^\{input\.([A-Za-z_][A-Za-z0-9_]*)\}$/.exec(typeof v === "string" ? v : "")?.[1];
      need(name === undefined || Object.hasOwn(input, name), "mcp-version", at, `a find names the input's ${name}, which it has not`);
    }
    if (one.each) inputFinds(one.each, at);
  }));
  [call.before ?? []].flat().forEach((lookup, i) => {
    const at = `${where}.before${Array.isArray(call.before) ? `[${i}]` : ""}`;
    need(tools[lookup.tool] === "read", "mcp-version", `${at}.tool`, `a lookup reads: versions.mcp.tools judges ${lookup.tool} read`);
    noPictures(lookup.map, `${at}.map`);
    checkArgsTemplate(lookup.args, input, found, allowDays, "mcp-version", `${at}.args`);
    inputFinds(lookup.map, `${at}.map`);
    for (const name of Object.keys(lookup.map)) found.add(name);
  });
  checkArgsTemplate(call.args, input, found, allowDays, "mcp-version", `${where}.args`);
  inputFinds(call.map, `${where}.map`);
  need(call.more === undefined || op.effect === "read", "mcp-version", `${where}.more`, "only a read has a next page");
  need(call.more === undefined || !Object.hasOwn((call.args ?? {}) as object, call.more.arg), "mcp-version", `${where}.more.arg`, "the next page's argument is the engine's, not one args sets");
  pictures(call.map, `${where}.map`, op.effect === "read");
  mapCovers(call.map, op.output, `${where}.map`);
}

function noPictures(fields: OpenFields, at: string) {
  for (const [name, given] of Object.entries(fields)) {
    for (const f of [given].flat()) {
      need(f.type !== "picture", "mcp-version", `${at}.${name}`, "Via MCP takes no pictures: a picture field is null there");
      if (f.each) noPictures(f.each, `${at}.${name}`);
    }
  }
}

function mapCovers(fields: OpenFields, schema: JsonSchema, at: string) {
  const properties = (schema.properties ?? {}) as Record<string, JsonSchema>;
  for (const name of (schema.required ?? []) as string[]) need(Object.hasOwn(fields, name), "mcp-version", at, `the output's ${name} has no field in the map`);
  for (const [name, given] of Object.entries(fields)) {
    need(Object.hasOwn(properties, name), "mcp-version", `${at}.${name}`, `the output has no ${name}`);
    const items = properties[name]!.items as JsonSchema | undefined;
    for (const f of [given].flat()) if (f.each && items) mapCovers(f.each, items, `${at}.${name}`);
  }
}

const IMAP_READ_COMMANDS = new Set(["inbox.list", "sent.list", "drafts.list", "folders.list", "search.list", "mail.open"]);

/** Checks a `kind: "imap"` source's presets (unique preset ids, https help pages) and settings. */
export function checkImapSource(source: ImapSource) {
  const ids = new Set<string>();
  for (const preset of source.presets ?? []) {
    need(!ids.has(preset.id), "imap-source", "source.json: presets", `preset id ${preset.id} is listed twice`);
    ids.add(preset.id);
    if (preset.auth.help !== undefined) {
      const url = URL.parse(preset.auth.help);
      need(url && url.protocol === "https:", "imap-source", `source.json: presets.${preset.id}.auth.help`, "the help page is https");
    }
    if (preset.auth.kind === "oauth") {
      for (const key of ["authorize", "token"] as const) {
        const url = URL.parse(preset.auth[key]);
        need(
          url && url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash,
          "imap-source",
          `source.json: presets.${preset.id}.auth.${key}`,
          `the OAuth ${key} endpoint is an https address with no query, hash or credentials`,
        );
      }
      need(
        preset.auth.scopes.length > 0 && preset.auth.scopes.every((s) => /^[\x21\x23-\x5b\x5d-\x7e]{1,200}$/.test(s)),
        "imap-source",
        `source.json: presets.${preset.id}.auth.scopes`,
        "every OAuth scope is a valid token without spaces",
      );
      if (preset.auth.clientId !== undefined) {
        need(
          /^[\x21-\x7e]{1,512}$/.test(preset.auth.clientId),
          "imap-source",
          `source.json: presets.${preset.id}.auth.clientId`,
          "the OAuth client id is visible ASCII without spaces",
        );
      }
    }
  }
}

/** Checks one operation of a `kind: "imap"` source: file name, effect matches command, closed input object. */
export function checkImapOperation(op: ImapOperation, where: string) {
  need(where === `operations/${op.id}.json`, "id-is-file-name", where, `the file must be named after its id, ${op.id}.json`);
  const isRead = IMAP_READ_COMMANDS.has(op.command);
  need((op.effect === "read") === isRead, "imap-operation", `${where}: effect`,
    isRead ? `${op.command} is a read, not an action` : `${op.command} is an action, not a read`);
  const input = op.input as { type?: unknown; additionalProperties?: unknown };
  need(input.type === "object" && input.additionalProperties === false, "imap-operation", `${where}: input`, "the input is an object with additionalProperties false");
}

/** Checks that a source satisfies every interface named in `source.implements`. */
export function checkImplements(
  implementsList: readonly string[] | undefined,
  ops: ReadonlyArray<{ id: string; effect: "read" | "action"; input: JsonSchema; output: JsonSchema }>,
) {
  for (const iface of implementsList ?? []) {
    const problem = interfaceProblem(iface, ops);
    need(!problem, "implements-contract", "source.json: implements", problem ?? "");
  }
}
