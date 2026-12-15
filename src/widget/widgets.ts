import { readFileSync } from "node:fs";
import { Ajv, type ErrorObject, type ValidateFunction } from "ajv";
import { Invalid, Plain, widgetInvalid } from "./errors.ts";
import { FORMS, wrongPlace, type Form } from "./grid.ts";
import { cadence, scheduleTimes } from "./rrule.ts";
import { listed, MISSING, schemaAt, stepsAgainst, unfitInput, type Catalog, type Listed } from "./steps.ts";
import { isEmptySetting, isQuery, isSettingRef, PLACE_WORDS, RESERVED_SETTING_NAMES, resolveSettings, settingDefinitionWrong, settingFromWrong, settingOf, settingRefsWrong, settingsTaken, settingValueWrong, type OptionsRead, type SettingDefinition, type SettingValue, type TaskSetting } from "./settings.ts";
import { isListStep, parseTask, type ListStep, type Task, type TaskStep } from "./tasks.ts";
import { actsIn, blocksIn, viewWrong, type Block } from "./blocks.ts";
import { resolveView, type Resolved } from "./resolve.ts";
import { asideWrong, detailWrong, HEADER, hiddenWrong, tileAgainst, VERB, type HeaderPart, type Tile } from "./tiles.ts";
import { FORMAT, laterThan, READ_FLOOR, textsOfTile, WIDGET_FLOOR, widgetFormatOf } from "./format.ts";
import { INTERFACES, isInterfaceName, type InterfaceName } from "../format/interfaces.ts";
import { looseCanonical as canonical, type Condition } from "./values.ts";

export { FORMAT, READ_FLOOR, WIDGET_FLOOR, widgetFormatOf };

/** A source in the connection engine's catalogue (`GET /catalogue`), as a widget's check reads it. */
export interface CatalogueEntry {
  id: string;
  name: string;
  kind: "signed-in" | "open" | "imap";
  implements?: string[];
  countries?: string[];
  operations: Array<{ id: string; title: string; effect: "read" | "action"; sends?: string }>;
  added: boolean;
}

export const WIDGET_SCHEMA = JSON.parse(readFileSync(new URL("../../contracts/widget.schema.json", import.meta.url), "utf8"));

/** A question asked once when the widget is added: a source's setting (which feed, which page), never a step's input. */
export type AskKind = "address" | "text";
export interface Ask {
  kind: AskKind;
  label: string;
  sample: Record<string, string>;
}
/**
 * A setting of a widget file: its `default` (one without is given when the widget is added), the value its example and
 * its check read with (`sample`, else the default), and `pick`, the few words a card says while it waits for it.
 */
export interface WidgetSetting extends Omit<SettingDefinition, "from"> {
  /** Format 14: its options read on the person's account of a source its steps read (./settings.ts, OptionsRead). */
  from?: OptionsRead & { source: string };
  default?: SettingValue;
  sample?: SettingValue;
  pick?: string;
}
export interface ReadStep {
  id: string;
  source: string;
  operation: string;
  /** Values as they are, settings (`$setting`, `$query`), an earlier step's output, or each's `$item`; never an answer. */
  input?: Record<string, unknown>;
  /** Each an answer: a file never holds a source's setting itself. */
  settings?: Record<string, { $ask: string; field?: string }>;
  /** Once per text of a list setting, the first `limit`: `{ "$item": "value" }` in its input is the text. */
  each?: { $setting: string; limit: number };
}
/** A step of a widget file: a read of a source, or a list step on the lists of reads before it (as a task's). */
export type WidgetStep = ReadStep | ListStep;
const isRead = (step: WidgetStep): step is ReadStep => !Object.hasOwn(step, "list");
const readsOf = (file: WidgetFile) => file.steps.filter(isRead);
type Size = { w: number; h: number };
interface Translation {
  name?: string;
  line?: string;
  taskName?: string;
  asks?: Record<string, { label: string }>;
  settings?: Record<string, { label?: string; pick?: string; options?: Record<string, { label: string; hint?: string }> }>;
  tile?: { texts?: Record<string, string>; label?: string; sub?: string; foot?: string; aside?: string };
  /** The sample in this language's words, the same shape as the English. */
  sample?: Record<string, unknown>;
}
/** A widget file's tile: its header, its view, and what opening it shows; the read that opens an item names a source of its steps. */
export interface FileTile {
  label?: string;
  sub?: string;
  foot?: string;
  view: Block;
  detail?: { view?: Block; open?: { read: { source: string; operation: string; input?: Record<string, unknown> }; view: Block } };
  /** The parts turned off, by their slots' names, as the person shared it; the sample is checked with every part. */
  hidden?: string[];
  /** Setting an item aside: an action of a source its steps read, on the item, as a tile's (./tiles.ts). */
  aside?: { verb: string; act: { source: string; operation: string; input?: Record<string, unknown> }; back: string[] };
}
export interface WidgetFile {
  /** FORMAT once read; written in the oldest format that holds it (widgetFormatOf). */
  format: number;
  id: string;
  version: number;
  group: string;
  wall: string;
  name: string;
  line: string;
  taskName: string;
  when: { rrule: string };
  /** Format 12: slots standing on any source implementing a named interface (e.g. `{ mail: "mail" }`). */
  any?: Record<string, InterfaceName>;
  asks?: Record<string, Ask>;
  settings?: Record<string, WidgetSetting>;
  steps: WidgetStep[];
  tile: FileTile;
  look?: string;
  size?: Partial<Record<Form, Size>>;
  sample: Record<string, unknown>;
  i18n?: Record<string, Translation>;
}

export type { Place } from "./settings.ts";
/** An answer: an address or a short text. */
export type Answer = string;

const IN_STEPS: Record<AskKind, string[]> = { address: ["", "host", "origin"], text: [""] };
const IN_WORDS: Record<AskKind, string[]> = { address: ["host"], text: [""] };
const SETTING_WORDS: Partial<Record<SettingDefinition["kind"], readonly string[]>> = { choice: ["label"], text: [""], number: [""], place: PLACE_WORDS };
const PLACEHOLDER = /\{([a-z][a-z0-9-]*)(?:\.([a-z][a-z0-9.-]*))?\}/g;

const isObject = (v: unknown): v is Record<string, any> => v !== null && typeof v === "object" && !Array.isArray(v);
const isAsk = (v: unknown): v is { $ask: string; field?: string } => isObject(v) && Object.hasOwn(v, "$ask");
const quoted = (s: string) => JSON.stringify(s);

const ajv = new Ajv({ strict: false, allErrors: false, verbose: true });
const validate: ValidateFunction = ajv.compile(WIDGET_SCHEMA);

const where = (pointer: string) =>
  pointer.split("/").slice(1).map((p) => p.replaceAll("~1", "/").replaceAll("~0", "~"))
    .reduce((path, part) => (/^\d+$/.test(part) ? `${path}[${part}]` : path ? `${path}.${part}` : part), "");

function schemaWords(errors: ErrorObject[]): string {
  const depth = (e: ErrorObject) => e.instancePath.split("/").length;
  const choices = errors.filter((e) => e.keyword === "oneOf" || e.keyword === "anyOf");
  const others = errors.filter((e) => !choices.includes(e) && e.keyword !== "propertyNames");
  const deepest = others.reduce((a, b) => (depth(b) > depth(a) ? b : a), others[0] ?? errors[0]);
  const around = choices.filter((c) => deepest.instancePath.startsWith(c.instancePath) && c.parentSchema?.description).at(-1);
  const e = around && depth(deepest) <= depth(around) ? around : deepest;
  const subject = where(e.instancePath) || "The file";
  const p = e.params as Record<string, any>;
  const described = (text: string) => `${text[0].toLowerCase()}${text.slice(1).replace(/\.$/, "")}`;
  if (e.propertyName !== undefined) {
    return `${subject} has ${quoted(e.propertyName)}, a name that must ${e.parentSchema?.description ? `be ${described(e.parentSchema.description)}` : `match ${e.schema}`}.`;
  }
  switch (e.keyword) {
    case "required": return `${subject} needs "${p.missingProperty}".`;
    case "additionalProperties": return `${subject} has "${p.additionalProperty}", which ${e.instancePath ? "it" : "a widget file"} does not have.`;
    case "enum": return `${subject} is one of ${p.allowedValues.map(quoted).join(", ")}.`;
    case "const": return `${subject} must be ${JSON.stringify(p.allowedValue)}.`;
    case "type": return `${subject} must be ${/^[aeiou]/.test(String(p.type)) ? "an" : "a"} ${p.type}.`;
    case "maxLength": return `${subject} is at most ${p.limit} characters.`;
    case "minLength": return `${subject} must not be empty.`;
    case "maxItems": case "maxProperties": return `${subject} holds at most ${p.limit}.`;
    case "minItems": case "minProperties": return `${subject} holds at least ${p.limit}.`;
    case "pattern": return `${subject} must ${e.parentSchema?.description ? `be ${described(e.parentSchema.description)}` : `match ${e.schema}`}.`;
    case "oneOf": case "anyOf": return `${subject} must be ${described(e.parentSchema!.description)}.`;
    default: return `${subject} ${e.message}.`;
  }
}

function asksIn(file: WidgetFile): Array<{ at: string; ref: { $ask: string; field?: string } }> {
  return file.steps.flatMap((step, i) => (!isRead(step) ? [] : Object.entries(step.settings ?? {}).flatMap(([key, v]) => (isAsk(v) ? [{ at: `steps[${i}].settings.${key}`, ref: v }] : []))));
}

const headerOf = (tile: Partial<Record<HeaderPart, string>> | undefined): Array<[string, string]> =>
  (Object.keys(HEADER) as HeaderPart[]).flatMap((part) => (typeof tile?.[part] === "string" ? [[`tile.${part}`, tile[part]!] as [string, string]] : []));
const verbOf = (tile: { aside?: string | { verb?: unknown } } | undefined): Array<[string, string]> => {
  const verb = typeof tile?.aside === "string" ? tile.aside : isObject(tile?.aside) ? tile.aside.verb : undefined;
  return typeof verb === "string" ? [["tile.aside", verb]] : [];
};

const placeholders = (text: string, at = "") => [...text.matchAll(PLACEHOLDER)].map((m) => (m[2] === undefined ? m[1] : `${m[1]}.${m[2]}`)).filter((h) => !(h === "n" && at.endsWith(".more")));

function wordsIn(file: WidgetFile, lang: string | undefined) {
  const tags = Object.keys(file.i18n ?? {});
  const chain: Translation[] = [];
  for (let parts = (lang ?? "en").split("-"); parts.length; parts = parts.slice(0, -1)) {
    const tag = tags.find((t) => t.toLowerCase() === parts.join("-").toLowerCase());
    if (tag) chain.push(file.i18n![tag]);
  }
  const pick = <T>(get: (t: Translation) => T | undefined, english: T): T => chain.map(get).find((v) => v !== undefined) ?? english;
  const header = (part: HeaderPart, english: string) => pick((t) => t.tile?.[part], english);
  const textAt = (t: Translation, path: string) => t.tile?.texts?.[path];
  return {
    taskName: pick((t) => t.taskName, file.taskName),
    text: (at: string, english: string) => pick((t) => textAt(t, at), english),
    header,
    aside: (english: string) => pick((t) => t.tile?.aside, english),
    setting: (id: string, english: string) => pick((t) => t.settings?.[id]?.label, english),
    option: (id: string, value: string, english: string) => pick((t) => t.settings?.[id]?.options?.[value]?.label, english),
    hint: (id: string, value: string, english: string | undefined) => pick((t) => t.settings?.[id]?.options?.[value]?.hint, english),
  };
}

function answerValue(kind: AskKind, answer: Answer, field: string | undefined): unknown {
  if (kind === "address" && field === "host") return hostOf(answer);
  if (kind === "address" && field === "origin") return originOf(answer);
  return answer;
}

/** The value of each setting its example and its check read with: its sample, else its default. */
export const exampleSettings = (file: Pick<WidgetFile, "settings">): Record<string, SettingValue> =>
  Object.fromEntries(Object.entries(file.settings ?? {}).flatMap(([id, s]) => {
    const v = s.sample ?? s.default;
    return v === undefined ? [] : [[id, v]];
  }));

function taskSettings(file: WidgetFile, values: Record<string, SettingValue>, account: (source: string) => string, words?: ReturnType<typeof wordsIn>): Record<string, TaskSetting> {
  return Object.fromEntries(Object.entries(file.settings ?? {}).map(([id, s]) => [id, {
    kind: s.kind, label: words ? words.setting(id, s.label) : s.label,
    ...(s.from ? { from: (({ source, ...read }) => ({ account: account(source), ...structuredClone(read) }))(s.from) } : {}),
    ...(s.options ? { options: s.options.map((o) => {
      const hint = words ? words.hint(id, o.value, o.hint) : o.hint;
      return { value: o.value, label: words ? words.option(id, o.value, o.label) : o.label, ...(hint !== undefined ? { hint } : {}) };
    }) } : {}),
    ...(s.min !== undefined ? { min: s.min } : {}), ...(s.max !== undefined ? { max: s.max } : {}),
    value: values[id]!,
  }]));
}
/** An address's origin, `https://<host>` without its path, query or a slash at the end: a site's own address, whatever page of it was pasted. */
export const originOf = (address: string) => {
  try {
    return new URL(address).origin;
  } catch {
    return address;
  }
};
export const hostOf = (address: string) => {
  try {
    return new URL(address).host.replace(/^www\./, "");
  } catch {
    return address;
  }
};

function samplesOf(file: WidgetFile, now: number, sample = file.sample): Record<string, unknown> {
  const outputs = new Map(Object.entries(sample));
  const values = exampleSettings(file);
  const steps = resolveSettings(file.steps, Object.fromEntries(Object.entries(values).map(([id, value]) => [id, { value }])));
  for (const step of steps) {
    if (isRead(step) || outputs.has(step.id)) continue;
    try {
      outputs.set(step.id, listed(step, outputs, { now, timeZone: "UTC" }));
    } catch (error) {
      if (!(error instanceof Plain)) throw error;
    }
  }
  return Object.fromEntries(outputs);
}

function stepsWith(file: WidgetFile, account: (source: string) => string): TaskStep[] {
  return file.steps.map((s) => (!isRead(s) ? structuredClone(s) : {
    id: s.id, account: account(s.source), operation: s.operation,
    input: structuredClone(s.input ?? {}),
    ...(s.each ? { each: structuredClone(s.each) } : {}),
  }));
}

function settingsWith(file: WidgetFile, answers: Record<string, Answer>, source: string): Record<string, unknown> {
  const step = readsOf(file).find((s) => s.source === source && s.settings);
  return Object.fromEntries(Object.entries(step?.settings ?? {}).map(([k, v]) => [k, answerValue(file.asks![v.$ask].kind, answers[v.$ask], v.field)]));
}

function probeTask(file: WidgetFile, now: number): Task {
  try {
    return parseTask({
      name: "widget", kind: "fixed run", accounts: [...new Set(readsOf(file).map((s) => s.source))], when: { rrule: file.when.rrule, timeZone: "UTC" },
      what: { steps: stepsWith(file, (source) => source) },
      ...(file.settings ? { settings: taskSettings(file, exampleSettings(file), (source) => source) } : {}),
    }, now);
  } catch (error) {
    if (error instanceof Plain) throw widgetInvalid(error.message.replace("This task cannot be saved. ", "").replaceAll("what.steps", "steps"));
    throw error;
  }
}

function tileOf(file: WidgetFile): Tile {
  const { detail, aside, ...rest } = structuredClone(file.tile);
  const open = detail?.open && { read: onAccount(detail.open.read, (source) => source), view: detail.open.view };
  return {
    task: "widget", ...rest, ...(detail ? { detail: { ...(detail.view ? { view: detail.view } : {}), ...(open ? { open } : {}) } } : {}),
    ...(aside ? { aside: { verb: aside.verb, act: onAccount(aside.act, (source) => source), back: aside.back } } : {}),
  };
}

const onAccount = (call: { source: string; operation: string; input?: Record<string, unknown> }, account: (source: string) => string) =>
  ({ account: account(call.source), operation: call.operation, ...(call.input ? { input: call.input } : {}) });

function emptyIn(node: Resolved, at: string): string | undefined {
  const n = node as Record<string, any>;
  const none = (parts: Array<Record<string, unknown>> | undefined) => (parts ?? []).some((p) => Object.hasOwn(p, "value") && p.value === null);
  if (["text", "badge", "check", "ask"].includes(node.type) && none(n.parts)) return at;
  if ((node.type === "delta" || node.type === "meter") && n.value === null) return `${at}.value`;
  if (node.type === "spark" && (n.points.length === 0 || n.points.includes(null))) return `${at}.points`;
  if (node.type === "bars" && (n.bars.length === 0 || n.bars.some((b: { value: unknown }) => b.value === null))) return `${at}.bars`;
  if (node.type === "table") return n.rows.length === 0 ? `${at}.items` : n.rows[0].cells.includes(null) ? `${at}.columns` : undefined;
  if (node.type === "thread") return n.messages.length === 0 ? `${at}.items` : n.messages.every((m: { text: unknown; media: unknown }) => m.text === null && m.media === null) ? `${at}.text` : undefined;
  if (node.type === "repeat" || node.type === "timeline") {
    if (n.items.length === 0) return `${at}.items`;
    if (node.type === "timeline" && n.items[0].time === null) return `${at}.time`;
    return emptyIn(n.items[0].block, `${at}.item`);
  }
  for (const [i, c] of (n.children ?? []).entries()) {
    const empty = emptyIn(c, `${at}.children[${i}]`);
    if (empty) return empty;
  }
  return undefined;
}

/**
 * The file `given`, checked by itself: its format and schema, its steps as a task's, its tile against those steps, its
 * answers, placeholders, translations and sample. A refusal in words of the first thing wrong.
 */
export function parseWidget(original: unknown, now: number): WidgetFile {
  const no: (why: string) => never = (why) => {
    throw widgetInvalid(why);
  };
  const stated = isObject(original) && Number.isInteger(original.format) ? (original.format as number) : undefined;
  if (stated !== undefined && stated > FORMAT) {
    throw new Invalid(`This widget needs a newer Your Canvas: its file is of format ${stated}, and this one reads format ${FORMAT}.`, { code: "widget newer", format: stated, reads: FORMAT });
  }
  if (stated !== undefined && stated < READ_FLOOR) no(`It is of format ${stated}, which this Your Canvas no longer reads: it reads format ${READ_FLOOR} to ${FORMAT}.`);
  const added = stated !== undefined && stated < FORMAT ? laterThan(original as Record<string, unknown>, stated) : undefined;
  if (added) no(`It is of format ${stated}, which has no ${added}.`);
  const given = stated !== undefined && stated < FORMAT ? { ...(original as Record<string, unknown>), format: FORMAT } : original;
  const givenTile = isObject(given) && isObject(given.tile) ? given.tile : undefined;
  if (givenTile?.kind === "text") no("A text widget is not shared in the gallery: it holds your own words, with values from your own device and canvas (tile.kind).");
  if (givenTile && Object.hasOwn(givenTile, "view")) {
    const wrong = viewWrong(givenTile.view, { gallery: true });
    if (wrong) no(`tile.${wrong}`);
    const acting = actsIn(givenTile.view as Block);
    if (acting) no(`A gallery widget only reads: it has no button, no approval strip and no tap that runs (tile.${acting}).`);
    if (givenTile.detail !== undefined) {
      const wrong = detailWrong(givenTile.detail, givenTile.view as Block, { gallery: true, by: "source" });
      if (wrong) no(`tile.${wrong.replace(/^"detail"/, "detail")}`);
    }
    if (givenTile.aside !== undefined) {
      const wrong = asideWrong(givenTile.aside, givenTile.view as Block, isObject(givenTile.detail) ? givenTile.detail.view : undefined, "source");
      if (wrong) no(`tile.${wrong.replace(/^"aside"/, "aside")}`);
    }
  }
  if (!validate(given)) no(schemaWords(validate.errors!));
  const file = structuredClone(given) as WidgetFile;
  const asks = file.asks ?? {};
  const anySlots = file.any ?? {};
  const sources = new Set(readsOf(file).map((s) => s.source));
  for (const [slot, iface] of Object.entries(anySlots)) {
    if (!isInterfaceName(iface)) no(`any.${slot} names unknown interface ${quoted(iface)}.`);
    if (!sources.has(slot)) no(`any.${slot} is not read by any step.`);
    if (readsOf(file).some((s) => s.source === slot && s.settings && Object.keys(s.settings).length > 0)) {
      no(`any.${slot}: a step standing on a kind of source takes no widget asks in settings.`);
    }
  }

  const settings = file.settings ?? {};
  for (const [id, setting] of Object.entries(settings)) {
    const at = `settings.${id}`;
    if (Object.hasOwn(asks, id)) no(`${at} has the name of a question too: name them apart.`);
    if (RESERVED_SETTING_NAMES.includes(id)) no(`${at}: "${id}" is a name the words of a tile use for something else ({n} a list's count, {account.<source>} an account): name it otherwise.`);
    const wrong = settingDefinitionWrong(setting, at);
    if (wrong) no(wrong);
    for (const key of ["default", "sample"] as const) {
      const bad = setting[key] === undefined ? undefined : settingValueWrong(setting, setting[key]);
      if (bad) no(`${at}.${key} ${bad}.`);
    }
    if (setting.from !== undefined) {
      const bad = settingFromWrong(setting.from, at, "source");
      if (bad) no(bad);
      if (!sources.has(setting.from.source)) no(`${at}.from reads ${setting.from.source}, a source the steps do not read: a setting's options come from the widget's own account.`);
    }
    if (setting.default === undefined && setting.sample === undefined) no(`${at} needs "default" or "sample": the value its example is drawn with (one without a default is asked when the widget is added).`);
  }
  const refWrong = settingRefsWrong(file.steps, settings, "steps");
  if (refWrong) no(refWrong);
  const taken = new Set(settingsTaken(file.steps));
  for (const id of Object.keys(settings)) if (!taken.has(id)) no(`settings.${id} is a setting no step takes.`);
  for (const { at, ref } of asksIn(file)) {
    const ask = asks[ref.$ask];
    if (!ask) no(`${at} takes the answer to ${quoted(ref.$ask)}, which the file does not ask.`);
    if (!IN_STEPS[ask.kind].includes(ref.field ?? "")) {
      no(`${at} takes ${ref.field ? `"${ref.field}" of ` : ""}the answer to ${quoted(ref.$ask)}, a ${ask.kind}, which gives ${IN_STEPS[ask.kind].map((f) => (f ? `"${f}"` : "its value")).join(", ")}.`);
    }
  }
  const sourcesOf = (id: string, seen = new Set<string>()): string[] => {
    const from = file.steps.find((s) => s.id === id);
    if (!from || seen.has(id)) return [];
    seen.add(id);
    return isRead(from) ? [from.source] : from.list.from.flatMap((l) => sourcesOf(l.$from, seen));
  };
  for (const [i, step] of file.steps.entries()) {
    if (!isRead(step)) continue;
    for (const [key, v] of Object.entries(step.input ?? {})) {
      const other = isObject(v) && typeof v.$from === "string" ? sourcesOf(v.$from).find((source) => source !== step.source) : undefined;
      if (other) no(`steps[${i}].input.${key} takes what ${other} gives into a read of ${step.source}: a widget file reads each source apart.`);
    }
  }
  for (const source of sources) {
    const settings = readsOf(file).filter((s) => s.source === source).map((s) => canonical(s.settings ?? {}));
    if (new Set(settings).size > 1) no(`The steps that read ${source} have different settings: one widget reads a source with one account.`);
  }

  const english = [["taskName", file.taskName] as [string, string], ...headerOf(file.tile), ...verbOf(file.tile), ...textsOfTile(file.tile).map(([k, t]) => [`tile.${k}`, t] as [string, string])];
  const holderWrong = (at: string, text: string) => {
    for (const holder of placeholders(text, at)) {
      const [name, field] = holder.split(/\.(.*)/s);
      if (name === "account") {
        if (field === undefined || !sources.has(field)) no(`${at} has {${holder}}: {account.<source>} names the account of a source its steps read.`);
        continue;
      }
      const setting = settingOf(settings, name);
      if (setting && !Object.hasOwn(asks, name)) {
        const parts = setting.from !== undefined && setting.kind === "choice" ? [""] : SETTING_WORDS[setting.kind];
        if (at === "taskName") no(`taskName has {${holder}}: a setting never goes into the task's name, which stays when the setting changes.`);
        if (at === "tile.aside") no(`tile.aside has {${holder}}: a setting never goes into the words of setting an item aside, which are made once.`);
        if (setting.from !== undefined && field !== undefined) no(`${at} has {${holder}}: a ${setting.kind} whose options are read gives {${name}} in words, the value it keeps, as its label is known only once read.`);
        if (parts === undefined || !parts.includes(field ?? "")) no(`${at} has {${holder}}: ${parts === undefined ? `a ${setting.kind} goes into no words` : `a ${setting.kind} gives ${parts.map((f) => (f ? `{${name}.${f}}` : `{${name}}`)).join(", ")} in words`}.`);
        continue;
      }
      const ask = Object.hasOwn(asks, name) ? asks[name] : undefined;
      if (!ask) no(`${at} has {${holder}}, and the file asks nothing named ${quoted(name)}.`);
      if (!IN_WORDS[ask.kind].includes(field ?? "")) no(`${at} has {${holder}}: ${ask.kind === "address" ? "an" : "a"} ${ask.kind} gives ${IN_WORDS[ask.kind].map((f) => (f ? `{${name}.${f}}` : `{${name}}`)).join(", ")} in words.`);
    }
  };
  for (const [at, text] of english) holderWrong(at, text);
  const used = new Set([...asksIn(file).map((a) => a.ref.$ask), ...english.flatMap(([at, t]) => placeholders(t, at).map((h) => h.split(".")[0]))]);
  for (const id of Object.keys(asks)) if (!used.has(id)) no(`asks.${id} is asked, and no step or text uses its answer.`);

  for (const [tag, t] of Object.entries(file.i18n ?? {})) {
    if (tag.toLowerCase() === "en") no("i18n.en: the English is the file's own words, on top.");
    for (const id of Object.keys(t.asks ?? {})) if (!asks[id]) no(`i18n.${tag}.asks.${id} translates a question the file does not ask.`);
    for (const [id, x] of Object.entries(t.settings ?? {})) {
      const setting = settingOf(settings, id);
      if (!setting) no(`i18n.${tag}.settings.${id} translates a setting the file does not have.`);
      if (x.pick !== undefined && setting.pick === undefined) no(`i18n.${tag}.settings.${id}.pick translates words the English does not have.`);
      for (const [value, o] of Object.entries(x.options ?? {})) {
        const own = setting.options?.find((e) => e.value === value);
        if (!own) no(`i18n.${tag}.settings.${id}.options has ${quoted(value)}, which is none of its options' values.`);
        if (o.hint !== undefined && own.hint === undefined) no(`i18n.${tag}.settings.${id}.options.${value}.hint translates words the English does not have.`);
      }
    }
    const theirs = [...(t.taskName ? [["taskName", t.taskName] as [string, string]] : []), ...headerOf(t.tile), ...verbOf(t.tile), ...Object.entries(t.tile?.texts ?? {}).map(([k, x]) => [`tile.${k}`, x] as [string, string])];
    for (const [at, text] of theirs) {
      const own = english.find(([e]) => e === at);
      if (!own) no(`i18n.${tag}.${at.replace(/^tile\.(?=view|detail)/, "tile.texts.")} translates a fixed text the English does not have.`);
      const missing = placeholders(text, at).find((h) => !placeholders(own[1], at).includes(h));
      if (missing) no(`i18n.${tag}.${at} has {${missing}}, which the English does not have.`);
    }
  }

  const task = probeTask(file, now);
  const tile = tileOf(file);
  const open = file.tile.detail?.open?.read.source;
  if (open !== undefined && !sources.has(open)) no(`tile.detail.open.read reads ${open}, a source the steps do not read: an item opens with a read of a source the widget reads.`);
  const acts = file.tile.aside?.act.source;
  if (acts !== undefined && !sources.has(acts)) no(`tile.aside.act acts on ${acts}, a source the steps do not read: an item is set aside on the source it came from.`);
  const wrong = tileAgainst(tile, task, undefined);
  if (wrong) no(`tile: ${wrong}`);
  const off = file.tile.hidden && hiddenWrong(file.tile.hidden, file.tile.view, file.tile.detail);
  if (off) no(`tile.${off.replace(/^"hidden"/, "hidden")}`);
  for (const tag of Object.keys(file.i18n ?? {})) {
    const shorter = tag.toLowerCase().split("-").map((_, i, all) => all.slice(0, i + 1).join("-"));
    const tags = Object.keys(file.i18n!);
    const chain = shorter.flatMap((s) => {
      const at = tags.find((k) => k.toLowerCase() === s);
      return at ? [file.i18n![at]!] : [];
    });
    const texts = chain.flatMap((t) => Object.entries(t.tile?.texts ?? {}));
    if (!texts.length) continue;
    const theirs = structuredClone(file.tile);
    for (const [path, text] of texts) put(theirs, path, text);
    const wrong = viewWrong(theirs.view, { gallery: true }) ?? (theirs.detail !== undefined ? detailWrong(theirs.detail, theirs.view as Block, { gallery: true, by: "source" })?.replace(/^"detail"/, "detail") : undefined);
    if (wrong) no(`i18n.${tag}: tile.${wrong}`);
  }
  for (const form of FORMS) {
    const size = file.size?.[form];
    const misfit = size && wrongPlace(form, { x: 0, y: 0, ...size });
    if (misfit) no(`size.${form}: ${misfit}`);
  }

  const sampled: Array<[string, Record<string, unknown>]> = [["sample", file.sample], ...Object.entries(file.i18n ?? {}).flatMap(([tag, t]) => (t.sample ? [[`i18n.${tag}.sample`, t.sample] as [string, Record<string, unknown>]] : []))];
  for (const [at, sample] of sampled) {
    for (const id of Object.keys(sample)) if (!file.steps.some((s) => s.id === id)) no(`${at}.${id} is the output of a step the file does not have.`);
    const empty = emptyIn(resolveView(file.tile.view, { result: { json: { steps: samplesOf(file, now, sample) } }, now, timeZone: "UTC" }), "view");
    if (empty) no(`${at} does not fit the tile: it gives no value for tile.${empty}${empty.endsWith("items") ? " (a list of at least one item)" : " of the kind it says"}.`);
  }
  return file;
}

/** The operations as the connection engine lists them (`GET /operations`), as a catalog whose accounts are sources. */
export function catalogBySource(operations: unknown): Catalog & { listed(source: string, id: string): Listed | undefined } {
  const list = Array.isArray(operations) ? operations : [];
  const listed = (source: string, id: string) => list.find((o) => o?.source === source && o?.id === id);
  return {
    listed,
    operation: listed,
    words: (call) => `${listed(call.account, call.operation)?.title ?? call.operation} of ${call.account}`,
  };
}

/** What a client shows of a widget and the engine derives, never the file: what it reads, how often, and that it uses no AI. */
export interface Derived {
  id: string;
  version: number;
  /**
   * The sources it needs, `places` too when it has a place setting. Each whether it is added and needs a sign-in
   * (`signIn` null where the catalogue does not hold it), and whether its steps were checked `in full` or by name only.
   */
  sources: Array<{ id: string; added: boolean; signIn: boolean | null; checked: "in full" | "when added"; any?: InterfaceName; matching?: string[] }>;
  reads: Array<{ source: string; operation: string; title: string | null }>;
  /** Every value a step's input holds as it is (not a setting, not an earlier step's output): what it always sends to that read. */
  fixedInputs: Array<{ source: string; operation: string; field: string; value: unknown }>;
  often: { freq: string; interval: number };
  ai: false;
}

/**
 * The rules every widget keeps, wherever it comes from: at most `mostReads` reads, and a refresh gap of at least
 * `leastMinutes` for the kind of each source it reads. `widgetAgainst` refuses a widget that breaks one.
 */
export const WIDGET_RULES = { mostReads: 5, leastMinutes: { "signed-in": 15, open: 30 } } as const;

const MINUTE = 60_000;

/** The shortest gap between two of the next thousand refreshes of `rrule` within ten years, in minutes; Infinity when it runs once. */
export function shortestGap(rrule: string, now: number): number {
  let previous: number | undefined;
  let least = Infinity;
  let count = 0;
  for (const time of scheduleTimes({ rrule, timeZone: "UTC" }, now).after(now)) {
    if (previous !== undefined) least = Math.min(least, time - previous);
    previous = time;
    if (++count >= 1000) break;
  }
  return least / MINUTE;
}

function readsSourceAs(file: WidgetFile, source: string, catalogue: CatalogueEntry[] | undefined): "open" | "signed-in" | undefined {
  if (file.any && Object.hasOwn(file.any, source)) return "signed-in";
  const entry = catalogue?.find((e) => e.id === source);
  if (!entry) return undefined;
  if (entry.kind === "open") return "open";
  if (entry.kind === "imap") return "signed-in";
  const opened = file.tile.detail?.open?.read;
  const ids = [...readsOf(file).filter((s) => s.source === source).map((s) => s.operation), ...(opened?.source === source ? [opened.operation] : [])];
  return ids.length && ids.every((id) => entry.operations.find((o) => o.id === id)?.sends !== undefined) ? "open" : "signed-in";
}

function keepsTheRules(file: WidgetFile, now: number, catalogue: CatalogueEntry[] | undefined): void {
  const { mostReads, leastMinutes } = WIDGET_RULES;
  if (readsOf(file).length > mostReads) {
    throw new Invalid(`This widget breaks a rule of every widget: it has ${readsOf(file).length} reads, and a widget has at most ${mostReads}.`, { code: "widget against the rules", rule: "reads", limit: mostReads });
  }
  const least = Math.max(...readsOf(file).map((s) => leastMinutes[readsSourceAs(file, s.source, catalogue) ?? "signed-in"]));
  const gap = shortestGap(file.when.rrule, now);
  if (gap < least) {
    throw new Invalid(`This widget breaks a rule of every widget: it refreshes every ${gap} minutes at its quickest, and with its sources the least is ${least} minutes.`, { code: "widget against the rules", rule: "often", limit: least });
  }
}

function inputUnfit(listed: Listed | undefined, key: string, value: unknown): string | undefined {
  if (!listed?.input) return undefined;
  const schema = schemaAt(listed.input, [key]);
  if (schema === MISSING) return `which ${listed.title ?? "its read"} does not take`;
  if (!schema) return undefined;
  return unfitInput({ title: listed.title, input: { type: "object", properties: { [key]: schema } } }, { [key]: value })?.replace(/^its input does not fit [^:]*: /, "");
}

/**
 * The file against the operations the connection engine lists now, and with the `catalogue` a source not added yet by
 * its reads' names and effects; then WIDGET_RULES. What a client shows of it, derived; a refusal in words otherwise.
 */
export function widgetAgainst(file: WidgetFile, operations: unknown, now: number, catalogue?: CatalogueEntry[]): Derived {
  const no: (why: string) => never = (why) => {
    throw widgetInvalid(why);
  };
  const listed = Array.isArray(operations) ? operations : [];
  const inFull = new Set(listed.map((o) => o?.source));
  const anySlots = file.any ?? {};
  const matchingFor = (iface: InterfaceName) => (catalogue ?? []).filter((e) => e.implements?.includes(iface));
  const slotOps = Object.entries(anySlots).flatMap(([slot, iface]) =>
    INTERFACES[iface].operations.map((o) => ({ source: slot, id: o.id, title: o.title, effect: o.effect, input: o.input, output: o.output })),
  );
  const unlisted = (catalogue ?? []).filter((e) => !inFull.has(e.id))
    .flatMap((e) => e.operations.map((o) => ({ source: e.id, id: o.id, title: o.title, effect: o.effect })));
  const catalog = catalogBySource([...listed, ...unlisted, ...slotOps]);
  for (const step of readsOf(file)) {
    const name = `The step ${quoted(step.id)} reads ${step.operation} of ${step.source}`;
    if (step.source.startsWith("imported.")) no(`${name}, a source imported on this machine: a widget stands only on the sources that come with Your Canvas.`);
    const found = catalog.listed(step.source, step.operation);
    if (!found) no(`${name}, which the connection engine does not have.`);
    if (found!.effect !== "read") no(`${name}, which is an action: a widget only reads.`);
  }
  for (const [id, s] of Object.entries(file.settings ?? {})) {
    if (!s.from) continue;
    const found = catalog.listed(s.from.source, s.from.operation);
    if (!found) no(`settings.${id}.from reads ${s.from.operation} of ${s.from.source}, which the connection engine does not have.`);
    if (found!.effect !== "read") no(`settings.${id}.from reads ${found!.title ?? s.from.operation} of ${s.from.source}, an action: a setting's options come from a read.`);
  }
  const task = probeTask(file, now);
  const steps = (task.what as { steps: TaskStep[] }).steps;
  const wrong = stepsAgainst(task, catalog);
  if (wrong) no(wrong);
  const checkCatalog = (cat: ReturnType<typeof catalogBySource>, label?: string) => {
    const prefix = label ? `${label}: ` : "";
    const w = stepsAgainst(task, cat);
    if (w) no(`${prefix}${w}`);
    const inputsWrong = (values: Record<string, SettingValue>) => {
      const resolved = resolveSettings(steps, task.settings && Object.fromEntries(Object.entries(task.settings).map(([id, t]) => [id, { value: values[id] ?? t.value }])));
      for (const [i, step] of resolved.entries()) {
        const read = file.steps[i]!;
        if (isListStep(step) || !isRead(read)) continue;
        const found = cat.listed(read.source, step.operation);
        const given = Object.keys(read.input ?? {}).filter((k) => isObject(read.input![k]) && (Object.hasOwn(read.input![k] as object, "$from") || Object.hasOwn(read.input![k] as object, "$item")));
        const input = Object.fromEntries(Object.entries(step.input).filter(([k]) => !given.includes(k)));
        const schema = found?.input && { ...found.input, required: (found.input.required ?? []).filter((k: string) => !given.includes(k)) };
        const unfit = unfitInput(found && { ...found, input: schema }, input);
        if (unfit) return `${prefix}steps[${i}]: ${unfit}`;
      }
      return undefined;
    };
    const unfit = inputsWrong({});
    if (unfit) no(`${unfit}.`);
    const added = inputsWrong(Object.fromEntries(Object.entries(file.settings ?? {}).map(([id, s]) => [id, (s.default ?? s.sample)!])));
    if (added) no(`${added}, with the settings at their defaults.`);
    for (const [id, setting] of Object.entries(file.settings ?? {})) {
      const options = (setting.options ?? []).map((o) => o.value);
      const picks: SettingValue[] = [
        ...(setting.default !== undefined ? [setting.default] : []),
        ...(setting.kind === "choice" ? options : setting.kind === "list" && options.length ? [...options.map((v) => [v]), options.slice(0, setting.max ?? options.length)] : setting.kind === "toggle" ? [true, false] : []),
      ];
      for (const value of picks) {
        const bad = inputsWrong({ [id]: value });
        if (bad) no(`${bad}, with the setting ${quoted(id)} at ${JSON.stringify(value)}.`);
      }
    }
    const tiled = tileAgainst(tileOf(file), task, cat);
    if (tiled) no(`${prefix}tile: ${tiled}`);
  };
  checkCatalog(catalog);
  for (const [slot, iface] of Object.entries(anySlots)) {
    for (const match of matchingFor(iface).filter((e) => inFull.has(e.id))) {
      const boundOps = listed.filter((o) => o?.source === match.id).map((o) => ({ ...o, source: slot }));
      checkCatalog(catalogBySource([...listed, ...unlisted, ...slotOps.filter((o) => o.source !== slot), ...boundOps]), match.id);
    }
  }
  keepsTheRules(file, now, catalogue);

  const places = Object.values(file.settings ?? {}).some((s) => s.kind === "place");
  return {
    id: file.id,
    version: file.version,
    sources: [...new Set([...readsOf(file).map((s) => s.source), ...(places ? ["places"] : [])])].map((id) => {
      if (Object.hasOwn(anySlots, id)) {
        const iface = anySlots[id]!;
        const matches = matchingFor(iface);
        const matching = matches.map((e) => e.id);
        const added = matches.some((e) => e.added || inFull.has(e.id));
        const checked = matches.some((e) => inFull.has(e.id)) ? "in full" as const : "when added" as const;
        return { id, any: iface, matching, added, signIn: true, checked };
      }
      const entry = catalogue?.find((e) => e.id === id);
      return { id, added: entry?.added ?? inFull.has(id), signIn: entry ? readsSourceAs(file, id, catalogue) === "signed-in" : null, checked: inFull.has(id) ? "in full" : "when added" };
    }),
    reads: [...readsOf(file), ...Object.values(file.settings ?? {}).flatMap((s) => (s.from ? [s.from] : []))]
      .filter((s, i, all) => all.findIndex((x) => x.source === s.source && x.operation === s.operation) === i)
      .map((s) => ({ source: s.source, operation: s.operation, title: catalog.listed(s.source, s.operation)?.title ?? null })),
    fixedInputs: readsOf(file).flatMap((s) => Object.entries(s.input ?? {})
      .filter(([, value]) => !isSettingRef(value) && !isQuery(value) && !(isObject(value) && (Object.hasOwn(value, "$from") || Object.hasOwn(value, "$item"))))
      .map(([field, value]) => ({ source: s.source, operation: s.operation, field, value }))),
    often: cadence(file.when.rrule),
    ai: false,
  };
}

/** What the person gives to make a widget from a file. */
export interface Making {
  answers: Record<string, unknown>;
  /** Per setting of the file, its value; one with a default may be left out (its default), one without may not. */
  settings?: Record<string, unknown>;
  /** The person's language, a BCP 47 tag; English when left out. */
  lang?: string;
  /** Per source the steps read, the account (or an open source's connection) to read it with. */
  accounts: Record<string, string>;
  timeZone: string;
}

function freeName(base: string, taken: string[]): string {
  const name = base.slice(0, 90).trim();
  if (!taken.includes(name)) return name;
  for (let n = 2; ; n++) if (!taken.includes(`${name} ${n}`)) return `${name} ${n}`;
}

function answerWrong(kind: AskKind, given: unknown): string | undefined {
  if (kind === "address") {
    let url: URL | undefined;
    try {
      url = typeof given === "string" && given.length <= 2000 ? new URL(given) : undefined;
    } catch {
      url = undefined;
    }
    return url && url.protocol === "https:" && !url.username && !url.password && !url.hash ? undefined : "is a whole https address, with no name, password or # part";
  }
  return typeof given === "string" && given.trim() !== "" && given.length <= 200 && given === given.trim() ? undefined : "is a short text of at most 200 characters, not starting or ending with a space";
}

/**
 * The task and tile a checked file makes with the person's answers, language and accounts, as the engine then saves
 * them. `accounts` and `operations` as the connection engine lists them now; `taken` the tasks' names.
 */
export function widgetTask(
  file: WidgetFile,
  making: Making,
  accounts: unknown,
  operations: unknown,
  taken: string[],
  catalogue?: ReadonlyArray<Pick<CatalogueEntry, "id" | "kind" | "implements">>,
) {
  const no: (why: string) => never = (why) => {
    throw new Invalid(`This widget cannot be made. ${why}`, { code: "widget cannot make", detail: why });
  };
  const asks = file.asks ?? {};
  for (const id of Object.keys(making.answers)) if (!asks[id]) no(`It asks nothing named ${quoted(id)}.`);
  for (const [id, ask] of Object.entries(asks)) {
    if (!Object.hasOwn(making.answers, id)) no(`It needs an answer to ${quoted(ask.label)} (answers.${id}).`);
    const wrong = answerWrong(ask.kind, making.answers[id]);
    if (wrong) no(`answers.${id} ${wrong}.`);
  }
  const answers = making.answers as Record<string, Answer>;
  const given = making.settings ?? {};
  const settings = file.settings ?? {};
  for (const id of Object.keys(given)) if (!settingOf(settings, id)) no(`It has no setting named ${quoted(id)}.`);
  const values: Record<string, SettingValue> = {};
  for (const [id, setting] of Object.entries(settings)) {
    const value = Object.hasOwn(given, id) ? given[id] : setting.default;
    if (value === undefined || (setting.default === undefined && isEmptySetting(value))) no(`It needs a value for ${quoted(setting.label)} (settings.${id}).`);
    const wrong = settingValueWrong(setting, value);
    if (wrong) no(`settings.${id} ${wrong}.`);
    values[id] = value as SettingValue;
  }

  const listed = Array.isArray(accounts) ? accounts : [];
  const anySlots = file.any ?? {};
  const sources = [...new Set(readsOf(file).map((s) => s.source))];
  for (const source of Object.keys(making.accounts)) if (!sources.includes(source)) no(`It reads no ${source}: accounts names only the sources its steps read (${sources.join(", ")}).`);
  const account = (source: string) => {
    const id = making.accounts[source];
    if (id === undefined) no(`It reads ${source}: accounts.${source} names the account to read it with.`);
    const a = listed.find((x) => x?.id === id);
    if (!a) no(`accounts.${source}: the connection engine has no account ${quoted(id)}.`);
    const concrete = String(a.entry ?? a.source);
    const meta = catalogue?.find((c) => c.id === concrete);
    const isAny = Object.hasOwn(anySlots, source);
    if (isAny) {
      const iface = anySlots[source]!;
      const impl: string[] = Array.isArray(meta?.implements) ? meta.implements : [];
      if (!impl.includes(iface)) no(`accounts.${source}: the account ${quoted(id)} is one of ${concrete}, which does not implement ${iface}.`);
    } else if (concrete !== source) {
      no(`accounts.${source}: the account ${quoted(id)} is one of ${concrete}, not of ${source}.`);
    }
    const secret: string[] = Array.isArray(a.secret) ? a.secret.filter((k: unknown) => typeof k === "string") : [];
    const given = settingsWith(file, answers, source);
    const shown = Object.fromEntries(Object.entries(given).filter(([k]) => !secret.includes(k)));
    const entry = a.entry === source && a.source !== source;
    const connectionSettings = (meta?.kind === "imap" || a.kind === "imap") && Object.keys(given).length === 0;
    if (!entry && !connectionSettings && (secret.some((k) => !Object.hasOwn(given, k)) || canonical(a.settings ?? {}) !== canonical(shown))) {
      no(`accounts.${source}: the account's settings are not the ones the answers give; add a connection with those settings first.`);
    }
    return { id: a.id as string, name: a.name as string, source: concrete };
  };
  const chosen = Object.fromEntries(sources.map((s) => [s, account(s)]));

  const catalog = catalogBySource(operations);
  const asTask = Object.fromEntries(Object.entries(values).map(([id, value]) => [id, { value }]));
  for (const [i, step] of resolveSettings(file.steps, asTask).entries()) {
    if (!isRead(step) || !step.input) continue;
    const own = file.steps[i] as ReadStep;
    const concreteSource = chosen[own.source]!.source;
    const changed = Object.keys(step.input).filter((k) => canonical(step.input![k]) !== canonical(own.input![k]));
    for (const key of changed) {
      const unfit = inputUnfit(catalog.listed(concreteSource, step.operation), key, step.input[key]);
      if (unfit) no(`A setting does not fit steps[${i}].input.${key}: ${unfit}.`);
    }
    if (own.each) {
      const texts = values[own.each.$setting];
      for (const text of (Array.isArray(texts) ? texts : []).slice(0, own.each.limit)) {
        for (const key of Object.keys(own.input ?? {}).filter((k) => isObject(own.input![k]) && Object.hasOwn(own.input![k] as object, "$item"))) {
          const unfit = inputUnfit(catalog.listed(concreteSource, step.operation), key, text);
          if (unfit) no(`${JSON.stringify(text)} does not fit steps[${i}].input.${key}: ${unfit}.`);
        }
      }
    }
  }

  const words = wordsIn(file, making.lang);
  const filled = (text: string, at = "") => text.replace(PLACEHOLDER, (m, name: string, field?: string) => {
    if (name === "n" && field === undefined && at.endsWith(".more")) return m;
    if (name === "account") return chosen[field!].name;
    if (!Object.hasOwn(asks, name) && settingOf(settings, name)) return m;
    return String(answerValue(asks[name].kind, answers[name], field) ?? "");
  });
  const { detail, aside, label: _l, sub: _s, foot: _f, ...rest } = structuredClone(file.tile);
  const tile: Record<string, any> = { ...rest, ...(detail ? { detail } : {}) };
  for (const [path, english] of textsOfTile(file.tile)) {
    const most = /\.header$/.test(path) ? 30 : /\.(more|empty|than|text)$/.test(path) ? 60 : 200;
    const own = words.text(path, english);
    const text = filled(own, path).slice(0, most);
    put(tile, path, text.trim() === "" ? own.slice(0, most) : text);
  }
  const read = detail?.open?.read;
  if (read) tile.detail.open.read = onAccount(read, (source) => chosen[source]!.id);
  if (aside) tile.aside = { verb: words.aside(aside.verb).slice(0, VERB), act: onAccount(aside.act, (source) => chosen[source]!.id), back: aside.back };
  const header = Object.fromEntries(headerOf(file.tile).map(([at, english]) => {
    const part = at.slice("tile.".length) as HeaderPart;
    return [part, filled(words.header(part, english)).slice(0, HEADER[part]).trim()];
  }).filter(([, text]) => text !== ""));
  const steps = stepsWith(file, (source) => chosen[source].id);
  return {
    task: {
      name: freeName(filled(words.taskName), taken), kind: "fixed run", accounts: [...new Set(steps.flatMap((s) => (isListStep(s) ? [] : [s.account])))],
      when: { rrule: file.when.rrule, timeZone: making.timeZone }, what: { steps },
      ...(file.settings ? { settings: taskSettings(file, values, (source) => chosen[source]!.id, words) } : {}),
    },
    tile: { ...header, ...tile },
    look: file.look,
    size: file.size,
  };
}

function put(into: Record<string, any>, path: string, value: unknown) {
  const keys = path.split(".");
  let node = into;
  for (const [i, key] of keys.slice(0, -1).entries()) node = node[key] !== null && typeof node[key] === "object" ? node[key] : (node[key] = /^\d+$/.test(keys[i + 1]!) ? [] : {});
  node[keys.at(-1)!] = value;
}


function conditionTextsAt(c: Condition | Condition[], at: string): Array<[string, string]> {
  if (Array.isArray(c)) return c.flatMap((x, i) => conditionTextsAt(x, `${at}[${i}]`));
  for (const k of ["all", "any"] as const) if (c[k]) return c[k]!.flatMap((x, i) => conditionTextsAt(x, `${at}.${k}[${i}]`));
  if (c.not) return conditionTextsAt(c.not, `${at}.not`);
  const list = (k: "in" | "contains") => (Array.isArray(c[k]) ? (c[k] as unknown[]) : []).flatMap((v, i) => (typeof v === "string" ? [[`${at}.${k}[${i}]`, v] as [string, string]] : []));
  return (["equals", "contains", "matches"] as const).flatMap((k) => (typeof c[k] === "string" ? [[`${at}.${k}`, c[k] as string] as [string, string]] : []))
    .concat(list("contains"), list("in"));
}

/** Every literal text a file holds that a person wrote or a site gave, by where it is: what leaves the machine. */
export function literalTexts(file: WidgetFile): Array<{ at: string; text: string }> {
  const out: Array<{ at: string; text: string }> = [];
  const add = (at: string, v: unknown) => {
    if (typeof v === "string") out.push({ at, text: v });
    else if (Array.isArray(v)) v.forEach((x, i) => add(`${at}[${i}]`, x));
    else if (isObject(v) && !isAsk(v) && !Object.hasOwn(v, "$from") && !Object.hasOwn(v, "$setting") && !Object.hasOwn(v, "$item")) {
      for (const [k, x] of Object.entries(v)) if (!(k === "setting" && /\.\$query\[\d+\]$/.test(at))) add(`${at}.${k}`, x);
    }
  };
  add("name", file.name);
  add("line", file.line);
  add("taskName", file.taskName);
  for (const [id, ask] of Object.entries(file.asks ?? {})) add(`asks.${id}.label`, ask.label);
  for (const [id, s] of Object.entries(file.settings ?? {})) for (const key of ["label", "pick", "options", "default", "sample"] as const) if (s[key] !== undefined) add(`settings.${id}.${key}`, s[key]);
  for (const [id, s] of Object.entries(file.settings ?? {})) if (s.from?.input) add(`settings.${id}.from.input`, s.from.input);
  file.steps.forEach((s, i) => isRead(s) && add(`steps[${i}].input`, s.input ?? {}));
  for (const [at, text] of [...headerOf(file.tile), ...verbOf(file.tile)]) add(at, text);
  for (const [at, text] of textsOfTile(file.tile)) add(`tile.${at}`, text);
  for (const [tree, where] of [[file.tile.view, "tile.view"], [file.tile.detail?.view, "tile.detail.view"], [file.tile.detail?.open?.view, "tile.detail.open.view"]] as const) {
    if (tree) for (const { block, at } of blocksIn(tree, where)) if (typeof block.slot === "string") add(`${at}.slot`, block.slot);
  }
  const conditions = (v: unknown, where: string) => {
    if (Array.isArray(v)) return v.forEach((x, i) => conditions(x, `${where}[${i}]`));
    if (!isObject(v)) return;
    if (isObject(v.cases) && Array.isArray(v.cases.when)) v.cases.when.forEach((c: { is: Condition }, i: number) => conditionTextsAt(c.is, `${where}.cases.when[${i}].is`).forEach(([a, t]) => add(a, t)));
    if (isObject(v.count) && v.count.where) conditionTextsAt(v.count.where, `${where}.count.where`).forEach(([a, t]) => add(a, t));
    if (isObject(v.when) && v.when.is) conditionTextsAt(v.when.is, `${where}.when.is`).forEach(([a, t]) => add(a, t));
    if (isObject(v.tone)) for (const [name, c] of Object.entries(v.tone)) conditionTextsAt(c as Condition, `${where}.tone.${name}`).forEach(([a, t]) => add(a, t));
    for (const [k, x] of Object.entries(v)) if (!["cases", "count", "tone"].includes(k) && !(k === "when" && isObject(x) && "is" in x)) conditions(x, `${where}.${k}`);
  };
  conditions(file.tile.view, "tile.view");
  if (file.tile.detail?.view) conditions(file.tile.detail.view, "tile.detail.view");
  if (file.tile.detail?.open) {
    conditions(file.tile.detail.open.view, "tile.detail.open.view");
    add("tile.detail.open.read.input", Object.fromEntries(Object.entries(file.tile.detail.open.read.input ?? {}).filter(([, v]) => !(isObject(v) && Object.hasOwn(v, "$item")))));
  }
  if (file.tile.aside) add("tile.aside.act.input", Object.fromEntries(Object.entries(file.tile.aside.act.input ?? {}).filter(([, v]) => !(isObject(v) && Object.hasOwn(v, "$item")))));
  file.steps.forEach((s, i) => {
    if (isRead(s)) return;
    s.list.from.forEach((l, j) => Object.entries(l.tag ?? {}).forEach(([k, text]) => add(`steps[${i}].list.from[${j}].tag.${k}`, text)));
    if (s.list.where) conditionTextsAt(s.list.where, `steps[${i}].list.where`).forEach(([at, text]) => add(at, text));
  });
  for (const [tag, t] of Object.entries(file.i18n ?? {})) {
    for (const key of ["name", "line", "taskName"] as const) if (t[key]) add(`i18n.${tag}.${key}`, t[key]);
    for (const [id, a] of Object.entries(t.asks ?? {})) add(`i18n.${tag}.asks.${id}.label`, a.label);
    for (const [id, x] of Object.entries(t.settings ?? {})) add(`i18n.${tag}.settings.${id}`, x);
    for (const [at, text] of [...headerOf(t.tile), ...verbOf(t.tile)]) add(`i18n.${tag}.${at}`, text);
    for (const [at, text] of Object.entries(t.tile?.texts ?? {})) add(`i18n.${tag}.tile.texts.${at}`, text);
  }
  return out;
}
