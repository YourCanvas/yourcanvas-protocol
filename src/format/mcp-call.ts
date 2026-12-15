import type { ErrorObject, ValidateFunction } from "ajv/dist/2020.js";
import { canonical } from "../canonical.ts";
import { LIST_CEILING, NoValue, pick, valueAt } from "./pick.ts";
import { lookup, type Day } from "./templates.ts";
import type { McpAccount, McpContext, McpOperation, McpReadBack, Operation, OpenFields, ToolChoice, Versions } from "./types.ts";

/** What a tool of an MCP server answered: MCP's CallToolResult, as the engine passes it on. */
export interface ToolAnswer {
  content?: unknown;
  structuredContent?: unknown;
  isError?: unknown;
}

/** Where a typed operation's output lies in a tool's answer. */
export type Extract = "text-json" | "structured" | "answer";

/** Scalar values of a chosen workspace's `take` fields (McpContext). */
export type ContextValues = Record<string, string | number | boolean>;

/** One workspace a sign-in holds, as listed for the person to choose from. */
export interface ContextChoice {
  /** Stable identifier: the canonical JSON of `values`. */
  id: string;
  name: string;
  detail?: string;
  values: ContextValues;
}

/** A lookup call before the call: a read tool whose map finds values the call's args name as `{before.<field>}`. */
export interface BeforeCall {
  tool: string;
  args?: unknown;
  extract: Extract;
  map: OpenFields;
  /** The list at this path must hold exactly one entry (or one matching `choose`), else the run fails, unclear. */
  one?: string;
  /** When the sign-in holds more than one entry at `one`, pick the one whose fields equal these values. */
  choose?: ContextValues;
}

/**
 * The one shape of a call of an MCP tool that the engine runs, for a package's operation Via MCP and for an MCP entry's
 * typed operation alike (`callOf`): its arguments as a JSON template, an optional lookup first, the answer read as
 * `extract` says, by `map` when there is one (else the answer itself is the output), page after page by `more`, with
 * `partial` naming where the answer says it left something out.
 */
export interface RunCall {
  /** The tool, or one of two by a field of the input (toolOf). */
  tool: string | ToolChoice;
  args: unknown;
  extract: Extract;
  map?: OpenFields;
  more?: { from: string; arg: string };
  partial?: string;
  /** Run in turn; a later lookup's args may name what an earlier one found. */
  before?: BeforeCall[];
  /** After the lookups, before the call: each found value must equal the input's (`readBackWrong`), else nothing is sent. */
  readBack?: McpReadBack[];
}

/** The tool a call calls with this input: its one tool, or of two the one its field chooses. */
export const toolOf = (call: Pick<RunCall, "tool">, input: Record<string, unknown>): string => {
  if (typeof call.tool === "string") return call.tool;
  const v = lookup(call.tool.$if.slice(1, -1), { input });
  return v !== undefined && v !== null && v !== false && v !== "" && v !== 0 ? call.tool.then : call.tool.else;
};

/** Every tool a call may call. */
export const toolsOf = (call: Pick<RunCall, "tool">): string[] => (typeof call.tool === "string" ? [call.tool] : [call.tool.then, call.tool.else]);

/** The one call of a package's operation Via MCP. */
export const packageCall = (op: Operation): RunCall | undefined =>
  op.mcp && { ...op.mcp, args: op.mcp.args ?? {}, before: op.mcp.before === undefined ? undefined : [op.mcp.before].flat() };

/**
 * An MCP entry's typed operation (source formats 16 and 17) as the one call shape: every input field sent as it is,
 * `call`'s fixed fields after it, under `inputAt` the input as one object with `call`'s object there merged after, and
 * the workspace's fields of the entry's `context` found by a lookup (matching `chosen` when the sign-in holds several).
 * With `args` (source format 20, an action's from 26) the template instead; the operation's own lookups (source format
 * 26) run after the workspace's, and its `readBack` checks what they found.
 */
export function entryCall(op: McpOperation, context?: McpContext, chosen?: ContextValues): RunCall {
  const taken = context ? Object.fromEntries(context.take.map((k) => [k, `{before.${k}}`])) : {};
  let args: Record<string, unknown>;
  if (op.args !== undefined) {
    args = { ...(op.args as Record<string, unknown>), ...taken };
  } else {
    const fields = Object.keys(((op.input as { properties?: object }).properties ?? {}));
    const own = Object.fromEntries(fields.map((f) => [f, `{input.${f}}`]));
    const { [op.inputAt ?? ""]: fixed, ...call } = op.call ?? {};
    args = { ...(op.inputAt ? { [op.inputAt]: { ...own, ...(fixed as object | undefined) }, ...call } : { ...own, ...op.call }), ...taken };
  }
  const before: BeforeCall[] = [
    ...(context ? [{
      tool: context.tool, args: {}, extract: context.extract, one: context.list,
      ...(chosen ? { choose: chosen } : {}),
      map: Object.fromEntries(context.take.map((k) => [k, { path: `${context.list}.0.${k}` }])),
    }] : []),
    ...[op.before ?? []].flat().map((b) => ({ ...b, args: b.args ?? {} })),
  ];
  return {
    tool: op.tool, args, extract: op.extract,
    ...(op.map ? { map: op.map } : {}), ...(op.more ? { more: op.more } : {}), ...(op.partial ? { partial: op.partial } : {}),
    ...(before.length ? { before } : {}),
    ...(op.readBack ? { readBack: op.readBack } : {}),
  };
}

/**
 * Why a call may not be sent: the first `readBack` whose lookup's value (`found`) differs from the approved input's, or
 * is missing; undefined when every one matches. Values are compared as canonical JSON, so a text matches only exactly.
 */
export function readBackWrong(readBack: McpReadBack[] | undefined, found: Record<string, unknown>, input: Record<string, unknown>): { input: string; why: string } | undefined {
  for (const check of readBack ?? []) {
    const had = found[check.before];
    const given = input[check.input];
    if (had === undefined || had === null || given === undefined || canonical(had) !== canonical(given)) {
      return { input: check.input, why: `The server has another ${check.input} for this item than the one approved, so nothing was sent.` };
    }
  }
  return undefined;
}

/** The lookup that names an account Via MCP (or an MCP server entry) when its sign-in gives no verified email: a read whose answer holds the name. */
export const accountCall = (from: Versions | { mcp: { account?: McpAccount } }): BeforeCall | undefined => {
  const account = from.mcp.account;
  return account && "tool" in account ? { tool: account.tool, args: account.args ?? {}, extract: account.extract, map: { name: { path: account.path, type: "text" } } } : undefined;
};

const PLACEHOLDER = /\{([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z0-9_-]+)*)\}/g;
const SINGLE = /^\{([A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z0-9_-]+)*)\}$/;
const OMIT = Symbol("omit");

/**
 * A call's arguments from their template, any JSON: a text that is exactly one `{input.<field>}` or `{before.<field>}`
 * is that value with its type; a text with fields inside is filled as text; `{"$split": "<template>"}` is its text
 * split at commas, each entry trimmed, empty ones left out; `{"$if": "<template>", "then": …, "else": …}` the one or
 * the other as the field is true or not (a missing `else` leaves the key out). A key or list entry whose input field
 * has no value is left out; a lookup field (`{before.<field>}`) that would be left out or is not a scalar in text
 * throws `NoValue`, so the arguments sent keep the shape the approval showed.
 */
export function mcpArgs(template: unknown, scope: { input: Record<string, unknown>; before?: Record<string, unknown>; days?: Record<string, Day> }): Record<string, unknown> {
  const s = { input: scope.input, before: scope.before ?? {}, days: scope.days ?? {} };
  const has = (v: unknown) => v !== undefined && v !== null;
  const fixed = (path: string) => path.startsWith("before.") || path.startsWith("days.");
  const fill = (node: unknown): unknown => {
    if (typeof node === "string") {
      const whole = SINGLE.exec(node)?.[1];
      if (whole !== undefined) {
        const v = lookup(whole, s);
        if (has(v)) return v;
        if (fixed(whole)) throw new NoValue(`{${whole}} has no value`);
        return OMIT;
      }
      let inputGone = false;
      let badFixed: string | undefined;
      const text = node.replace(PLACEHOLDER, (_, path: string) => {
        const v = lookup(path, s);
        const scalar = typeof v === "string" || typeof v === "number" || typeof v === "boolean";
        if (!scalar) {
          if (fixed(path)) badFixed ??= path;
          else inputGone = true;
          return "";
        }
        return String(v);
      });
      if (inputGone) return OMIT;
      if (badFixed !== undefined) throw new NoValue(`{${badFixed}} has no text value`);
      return text;
    }
    if (Array.isArray(node)) return node.map(fill).filter((v) => v !== OMIT);
    if (node && typeof node === "object") {
      const entries = Object.entries(node);
      if (Object.hasOwn(node, "$if")) {
        if (argFields((node as Record<string, unknown>).$if).some(fixed)) {
          throw new NoValue("a $if cannot choose by a lookup's or day's value");
        }
        const test = fill((node as Record<string, unknown>).$if);
        const chosen = (node as Record<string, unknown>)[test !== OMIT && test !== false && test !== "" && test !== 0 ? "then" : "else"];
        return chosen === undefined ? OMIT : fill(chosen);
      }
      if (entries.length === 1 && entries[0]![0] === "$split") {
        if (argFields(entries[0]![1]).some(fixed)) {
          throw new NoValue("a $split cannot split a lookup's or day's value");
        }
        const text = fill(entries[0]![1]);
        return text === OMIT ? OMIT : String(text).split(",").map((e) => e.trim()).filter(Boolean);
      }
      return Object.fromEntries(entries.map(([k, v]) => [k, fill(v)]).filter(([, v]) => v !== OMIT));
    }
    return node;
  };
  const out = fill(template ?? {});
  return out && typeof out === "object" && !Array.isArray(out) ? out as Record<string, unknown> : {};
}

/**
 * What an action's call sends, as its approval shows and signs it: its arguments from the input as they are, and where a
 * lookup finds a value when it runs, never a text: `{"$found": "<field>"}` for the whole value, `{"$join": [...]}` for a
 * text with one inside (its texts and `$found`s in order), `{"$literal": <value>}` for a value with a `$` key of its own.
 * The client words `$found` as found at run time and shows a `$literal` as its value.
 */
export function sendsOf(call: Pick<RunCall, "args" | "before">, input: Record<string, unknown>): Record<string, unknown> {
  const mark = `\u0000${globalThis.crypto.randomUUID()}:`;
  const at = new RegExp(`${mark}([A-Za-z_][A-Za-z0-9_]*)\u0000`);
  const found = Object.fromEntries((call.before ?? []).flatMap((lookup) => Object.keys(lookup.map)).map((k) => [k, `${mark}${k}\u0000`]));
  const shown = (node: unknown): unknown => {
    if (typeof node === "string" && node.includes(mark)) {
      const parts = node.split(new RegExp(at.source, "g")).flatMap((piece, i): Array<string | { $found: string }> => (i % 2 ? [{ $found: piece }] : piece ? [piece] : []));
      return parts.length === 1 && typeof parts[0] === "object" ? parts[0] : { $join: parts };
    }
    if (Array.isArray(node)) return node.map(shown);
    if (!node || typeof node !== "object") return node;
    if (Object.keys(node).some((k) => k.startsWith("$"))) return { $literal: node };
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, shown(v)]));
  };
  return shown(mcpArgs(call.args, { input, before: found })) as Record<string, unknown>;
}

/** Every field a call's argument template names, as "input.x", "before.x" or "days.0.date"; texts with braces that name none are listed as "". */
export function argFields(template: unknown): string[] {
  if (typeof template === "string") {
    const named = [...template.matchAll(PLACEHOLDER)].map((m) => m[1]!);
    return named.length || !template.includes("{") ? named : [""];
  }
  if (Array.isArray(template)) return template.flatMap(argFields);
  if (template && typeof template === "object") return Object.values(template).flatMap(argFields);
  return [];
}

/** Whether an argument template names any day placeholder (`{days.<n>.<form>}`). */
export const usesDays = (template: unknown): boolean => argFields(template).some((f) => f.startsWith("days."));

/**
 * Any tool's answer as one object a map reads, whatever the server sent: `structuredContent` as given, `json` (the
 * first text block parsed, when it is JSON), `jsons` (every text block that is JSON, parsed, in order), `text` (every
 * text block, joined by line breaks), `content` (every block as given: text, image, audio, resource, resource link) and
 * `resources` (the embedded resources and links: uri, mimeType, name, and text where it is text). An empty answer is
 * an object with empty text and lists.
 */
export function answerEnvelope(answer: ToolAnswer): Record<string, unknown> {
  const content = (Array.isArray(answer.content) ? answer.content : []).filter((c): c is Record<string, unknown> => !!c && typeof c === "object" && !Array.isArray(c));
  const texts = content.filter((c) => c.type === "text" && typeof c.text === "string").map((c) => c.text as string);
  const jsons = texts.flatMap((t) => {
    if (!/^\s*[[{]/.test(t)) return [];
    try {
      return [JSON.parse(t) as unknown];
    } catch {
      return [];
    }
  });
  const resources = content.flatMap((c) => {
    const r = (c.type === "resource" ? c.resource : c.type === "resource_link" ? c : undefined) as Record<string, unknown> | undefined;
    return r && typeof r.uri === "string"
      ? [{ uri: r.uri, ...(typeof r.mimeType === "string" ? { mimeType: r.mimeType } : {}), ...(typeof r.name === "string" ? { name: r.name } : {}), ...(typeof r.text === "string" ? { text: r.text } : {}) }]
      : [];
  });
  const firstJson = texts.length && /^\s*[[{]/.test(texts[0]!) ? jsons[0] : undefined;
  return {
    ...(answer.structuredContent !== undefined && answer.structuredContent !== null ? { structuredContent: answer.structuredContent } : {}),
    ...(firstJson !== undefined ? { json: firstJson } : {}),
    jsons, text: texts.join("\n"), content, resources,
  };
}

type Taken = { ok: true; output: unknown } | { ok: false; error: boolean; why: string };

/** The answer at `extract`; an answer marked `isError` fails with the server's words. */
export function answerOf(answer: ToolAnswer, extract: Extract): Taken {
  const texts = (Array.isArray(answer.content) ? answer.content : []).filter((c): c is { type: "text"; text: string } => c?.type === "text" && typeof c.text === "string");
  if (answer.isError === true) return { ok: false, error: true, why: texts.map((c) => c.text).join("\n").slice(0, 2000) || "The server says the call failed, without words." };
  if (extract === "answer") return { ok: true, output: answerEnvelope(answer) };
  if (extract === "structured") {
    return answer.structuredContent === undefined ? { ok: false, error: false, why: "The answer has no structuredContent." } : { ok: true, output: answer.structuredContent };
  }
  if (!texts.length) return { ok: false, error: false, why: "The answer has no text block." };
  try {
    return { ok: true, output: JSON.parse(texts[0]!.text) };
  } catch {
    return { ok: false, error: false, why: "The answer's first text block is not JSON." };
  }
}

const MAX_CONTEXT_CHOICES = 100;
const MAX_CHOICE_LABEL = 120;
const LABEL_FIELDS = ["name", "display_name", "displayName", "title", "label", "workspace_name", "account_name"] as const;

const isScalar = (v: unknown): v is string | number | boolean =>
  typeof v === "string" || (typeof v === "number" && Number.isFinite(v)) || typeof v === "boolean";

const cutLabel = (text: string): string => {
  const clean = text.replace(/\s+/g, " ").trim();
  const chars = [...clean];
  return chars.length <= MAX_CHOICE_LABEL ? clean : `${chars.slice(0, MAX_CHOICE_LABEL - 1).join("")}…`;
};

const matchesChoice = (item: unknown, choose: ContextValues): boolean => {
  if (!item || typeof item !== "object" || Array.isArray(item)) return false;
  const row = item as Record<string, unknown>;
  return Object.entries(choose).every(([k, v]) => Object.hasOwn(row, k) && row[k] === v);
};

function replaceAt(root: unknown, dotted: string, value: unknown): unknown {
  const parts = dotted.split(".");
  const step = (node: unknown, i: number): unknown => {
    if (i === parts.length) return value;
    const key = parts[i]!;
    if (Array.isArray(node)) {
      const idx = Number(key);
      const copy = [...node];
      copy[idx] = step(copy[idx], i + 1);
      return copy;
    }
    if (node && typeof node === "object") {
      return { ...(node as Record<string, unknown>), [key]: step((node as Record<string, unknown>)[key], i + 1) };
    }
    return node;
  };
  return step(root, 0);
}

/**
 * The workspaces a server's context tool lists, for the person to choose between when a sign-in holds more than one.
 * Each entry's identity is the canonical JSON of its `take` fields; entries with missing or non-scalar `take` fields or
 * duplicate identities are skipped (duplicates cannot match uniquely).
 */
export function contextChoices(context: McpContext, answer: ToolAnswer): { ok: true; choices: ContextChoice[] } | { ok: false; error: boolean; why: string } {
  const taken = answerOf(answer, context.extract);
  if (!taken.ok) return taken;
  const list = valueAt(taken.output, context.list);
  if (!Array.isArray(list)) return { ok: false, error: false, why: `The answer has no list at ${context.list}.` };
  const raw: Array<{ id: string; name: string; detail?: string; values: ContextValues }> = [];
  const counts = new Map<string, number>();
  for (const entry of list.slice(0, MAX_CONTEXT_CHOICES)) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const row = entry as Record<string, unknown>;
    const values: ContextValues = {};
    let valid = true;
    for (const k of context.take) {
      if (!Object.hasOwn(row, k) || !isScalar(row[k])) {
        valid = false;
        break;
      }
      values[k] = row[k];
    }
    if (!valid) continue;
    const id = canonical(values);
    counts.set(id, (counts.get(id) ?? 0) + 1);
    const label = LABEL_FIELDS.map((f) => row[f]).find((v): v is string => typeof v === "string" && v.trim().length > 0);
    const scalars = context.take.map((k) => values[k]!).filter((v) => typeof v === "string" || typeof v === "number").map((v) => String(v).trim()).filter(Boolean);
    const name = cutLabel(label ?? scalars[0] ?? context.take.map((k) => String(values[k])).join(" · "));
    const extra = scalars.filter((v) => v !== name).join(" · ");
    raw.push({ id, name, ...(extra ? { detail: cutLabel(extra) } : {}), values });
  }
  const unique = raw.filter((c) => counts.get(c.id) === 1);
  const seen = new Map<string, number>();
  for (const c of unique) {
    const k = `${c.name}\0${c.detail ?? ""}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  const choices = unique.map((c) => {
    const k = `${c.name}\0${c.detail ?? ""}`;
    if ((seen.get(k) ?? 0) <= 1) return c;
    const full = cutLabel(context.take.map((f) => `${f} ${String(c.values[f])}`).join(" · "));
    return { ...c, detail: full };
  });
  return { ok: true, choices };
}

/**
 * What a lookup call found, from its answer: its map read with the input (a find may match an input field), every field
 * a value. With `one`, the list there must hold exactly one entry (or one matching `choose`), else `unclear`. A failure
 * says why; the run then fails with nothing sent.
 */
export function beforeOf(before: BeforeCall, answer: ToolAnswer, o: { base: string; input: Record<string, unknown> }): { ok: true; values: Record<string, unknown> } | { ok: false; error: boolean; why: string; unclear?: true } {
  const taken = answerOf(answer, before.extract);
  if (!taken.ok) return taken;
  let source = taken.output;
  if (before.one !== undefined) {
    const list = valueAt(source, before.one);
    if (!Array.isArray(list)) return { ok: false, error: false, why: `The answer has no list at ${before.one}.` };
    if (before.choose !== undefined) {
      const matched = list.filter((item) => matchesChoice(item, before.choose!));
      if (matched.length === 0) return { ok: false, error: false, unclear: true, why: "The chosen workspace is no longer in this sign-in. Choose one in Settings." };
      if (matched.length > 1) return { ok: false, error: false, unclear: true, why: "More than one workspace in this sign-in matches the choice." };
      source = replaceAt(source, before.one, [matched[0]]);
    } else if (list.length !== 1) {
      return { ok: false, error: false, unclear: true, why: `The sign-in holds ${list.length} accounts, and a call needs exactly one. Choose one in Settings.` };
    }
  }
  try {
    return { ok: true, values: pick(before.map, source, o.base, LIST_CEILING, "", o.input) };
  } catch (error) {
    if (error instanceof NoValue) return { ok: false, error: false, why: `The lookup found nothing: ${error.message}.` };
    throw error;
  }
}

const schemaError = (errors: ErrorObject[] | null | undefined) => {
  const e = errors?.[0];
  return e ? `${e.instancePath || "(top)"} ${e.message}` : "does not fit the format";
};

/** One page of a call's answer read: its output, the next page's token (`next`) and whether the answer left something out. */
export type Page = { ok: true; output: Record<string, unknown>; next?: unknown; cut: boolean; partial: boolean } | { ok: false; error: boolean; why: string };

/**
 * The one mapper of every MCP tool's answer to a typed operation's output: taken as `extract` says, read by `map` (a
 * list cut to `limit`), else the answer itself. Not yet checked against the output: pages are joined first
 * (`joinPages`), then `finish` checks.
 */
export function mapPage(call: Pick<RunCall, "extract" | "map" | "more" | "partial">, answer: ToolAnswer, o: { base: string; limit: number; input?: Record<string, unknown> }): Page {
  const taken = answerOf(answer, call.extract);
  if (!taken.ok) return taken;
  let output: Record<string, unknown>;
  if (!call.map) output = taken.output as Record<string, unknown>;
  else {
    try {
      output = pick(call.map, taken.output, o.base, o.limit, "", o.input);
    } catch (error) {
      if (error instanceof NoValue) return { ok: false, error: false, why: `The answer does not fit the operation: ${error.message}.` };
      throw error;
    }
  }
  const cut = Object.values(call.map ?? {}).some((f) => [f].flat().some((one) => {
    const rows = one.each ? valueAt(taken.output, one.path) : undefined;
    return Array.isArray(rows) && rows.length > o.limit;
  }));
  const next = call.more ? valueAt(taken.output, call.more.from) : undefined;
  const left = call.partial === undefined ? undefined : valueAt(taken.output, call.partial);
  const partial = left !== undefined && left !== null && left !== false && left !== "" && !(Array.isArray(left) && !left.length)
    && !(typeof left === "object" && !Array.isArray(left) && !Object.keys(left).length);
  return { ok: true, output, ...(next !== undefined && next !== null && next !== "" ? { next } : {}), cut, partial };
}

/** The lists (each) of a map joined page after page, cut to `limit`; every other field as the first page gave it. */
export function joinPages(map: OpenFields | undefined, pages: Array<Record<string, unknown>>, limit: number): Record<string, unknown> {
  const [first, ...rest] = pages;
  const out = { ...first };
  for (const [name, field] of Object.entries(map ?? {})) {
    if (![field].flat().some((f) => f.each)) continue;
    out[name] = pages.flatMap((p) => (Array.isArray(p[name]) ? p[name] as unknown[] : [])).slice(0, limit);
  }
  return rest.length ? out : first ?? {};
}

/** A joined output checked against the operation's output schema. */
export function finish(validateOutput: ValidateFunction, output: Record<string, unknown>): { ok: true; output: Record<string, unknown> } | { ok: false; error: false; why: string } {
  return validateOutput(output) ? { ok: true, output } : { ok: false, error: false, why: `The answer does not fit the operation's output: ${schemaError(validateOutput.errors)}.` };
}

/**
 * One answer read and checked at once, as for a call of one page: `end` is false when the answer names a next page or
 * a list was cut. The engine's runner pages with mapPage and joinPages instead.
 */
export function mapAnswer(validateOutput: ValidateFunction, call: Pick<RunCall, "extract" | "map" | "more" | "partial">, answer: ToolAnswer, o: { base: string; limit: number; input?: Record<string, unknown> }):
  { ok: true; output: Record<string, unknown>; end: boolean; partial: boolean } | { ok: false; error: boolean; why: string } {
  const page = mapPage(call, answer, o);
  if (!page.ok) return page;
  const done = finish(validateOutput, page.output);
  return done.ok ? { ok: true, output: done.output, end: !page.cut && page.next === undefined, partial: page.partial } : done;
}

/**
 * The answer an approved action gives an elicitation (MCP form mode) by itself: a
 * form of no fields is accepted, one of exactly one boolean field is answered true, a confirm of exactly what the person
 * approved. Undefined for any other form: the person answers it (or declines or cancels).
 */
export function elicitationFill(requestedSchema: unknown): Record<string, unknown> | undefined {
  const properties = ((requestedSchema as { properties?: unknown } | null)?.properties ?? {}) as Record<string, { type?: unknown }>;
  const fields = Object.entries(properties);
  if (!fields.length) return {};
  return fields.length === 1 && fields[0]![1]?.type === "boolean" ? { [fields[0]![0]]: true } : undefined;
}
