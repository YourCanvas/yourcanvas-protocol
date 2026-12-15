import { tileInvalid } from "./errors.ts";
import { conditionUnfit, MISSING, outputSchemaOf, schemaAt, stepWords, types, unfitInput, type Catalog } from "./steps.ts";
import { aiStepOf, isListStep, type Task, type TaskStep } from "./tasks.ts";
import { looseCanonical } from "./values.ts";
import { actsIn, BLOCKS, readsAsApproval, blocksIn, INPUT_MOST, inputsIn, LISTS, partsOff, slotsIn, textsOfView, viewWrong, type Block, type Ref } from "./blocks.ts";
import { settingWords, type TaskSetting } from "./settings.ts";
import { firstOpening, resolveView, type Resolved, type Scope } from "./resolve.ts";

export { PHOTOS, TONES, UNITS, type Block, type Tone } from "./blocks.ts";
export type { Resolved } from "./resolve.ts";

/** A task's last result, as the assistant engine keeps it: what a tile shows. */
export interface Result {
  task: string;
  run: number;
  at: number;
  markdown: string;
  json?: unknown;
}

/** The header's fixed words and the longest each may be: a label, its context after a dot, a line at the foot. */
export const HEADER = { label: 30, sub: 30, foot: 80 } as const;
export type HeaderPart = keyof typeof HEADER;
const HEADER_WORDS: Record<HeaderPart, string> = { label: "the header's label", sub: "the label's context, after a dot", foot: "the line at the tile's foot" };

/**
 * The read run when an item is opened: an operation of one of the task's accounts, its input fixed values or the item's
 * (`{ "$item": <path> }`); a set-aside's input may take what the person typed in a text field (`{ "$input": <its name> }`).
 */
export interface OpenRead {
  account: string;
  operation: string;
  input?: Record<string, unknown>;
}
/** What opening the widget shows: a view of its own (else its view, with all its list's items), and an item's view after its read. */
export interface Detail {
  view?: Block;
  open?: { read: OpenRead; view: Block };
}
/**
 * Setting an item aside: the source's action run on one item of the list the tile opens with; the item leaves the list
 * once the action is done, until the values at `back` change. `verb` is the control's words.
 */
export interface Aside {
  verb: string;
  act: OpenRead;
  back: string[];
}
/** The longest a set-aside's verb is, and the most fields that bring an item back. */
export const VERB = 24;
export const MOST_BACK = 5;

/** A tile as the person or a client gives it. */
export interface Tile {
  /** The task whose last result it shows; null for one that shows fixed words and local values only. */
  task: string | null;
  label?: string;
  sub?: string;
  foot?: string;
  view: Block;
  detail?: Detail;
  /** Setting one of its items aside: an action on the source, from the item. */
  aside?: Aside;
  /** A text widget: the person's own words, drawn without a card, changed with Edit text, never shared. */
  kind?: "text";
  /**
   * The parts turned off (Customise), by their slots' names: resolved out of its trees before they are drawn, kept in
   * them, so each comes back when it is turned on. Left out when none is.
   */
  hidden?: string[];
}

const isObject = (v: unknown): v is Record<string, any> => v !== null && typeof v === "object" && !Array.isArray(v);
const keysAre = (v: Record<string, unknown>, keys: string[]) => Object.keys(v).sort().join(",") === [...keys].sort().join(",");
const OPERATION = /^[a-z][A-Za-z0-9._-]{0,59}$/;
const DOTTED = /^[^.\s\[\]]+(\.[^.\s\[\]]+)*$/;

/**
 * What is wrong with a detail by itself, `{ view?, open? }`, in words from `detail` on; undefined when nothing is. `read`
 * names its account (a tile) or its source (a widget file), and the main view has a list whose items it opens.
 */
export function detailWrong(detail: unknown, view: Block, context: { gallery?: boolean; by: "account" | "source" }): string | undefined {
  if (!isObject(detail) || Object.keys(detail).length === 0 || Object.keys(detail).some((k) => k !== "view" && k !== "open")) {
    return `"detail" is { "view"?: <the widget opened, a tree of blocks>, "open"?: { "read", "view" } }, at least one of them.`;
  }
  if (detail.view !== undefined) {
    const wrong = viewWrong(detail.view, { gallery: context.gallery, where: "detail.view" });
    if (wrong) return wrong;
  }
  if (detail.open === undefined) return undefined;
  const open = detail.open;
  const shape = `{ "read": { "${context.by}", "operation", "input"? }, "view": <the opened item, a tree of blocks with "$item" and "$open"> }`;
  if (!isObject(open) || !keysAre(open, ["read", "view"])) return `detail.open is ${shape}.`;
  const wrong = callWrong(open.read, "detail.open.read", context.by, "read")
    ?? (firstOpening(view) ? undefined : `detail.open opens an item, and the view has no list: give it a repeat, a timeline or a table of the items to open.`)
    ?? sameListWrong(view, detail.view, "detail.open");
  if (wrong) return wrong;
  return viewWrong(open.view, { gallery: context.gallery, item: true, open: true, where: "detail.open.view" });
}

function callWrong(call: unknown, at: string, by: "account" | "source", effect: "read" | "action"): string | undefined {
  const what = effect === "read" ? "the read run when an item is opened" : "the action run on the item set aside";
  if (!isObject(call) || !Object.hasOwn(call, by) || !Object.hasOwn(call, "operation") || Object.keys(call).some((k) => ![by, "operation", "input"].includes(k))) {
    return `${at} is ${what}: { "${by}", "operation", "input"?: { <its input>: <a value as it is, or { "$item": <a dotted path in the item> }> } }.`;
  }
  const named = call[by];
  if (typeof named !== "string" || (by === "source" ? !/^[a-z][a-z0-9.-]{0,59}$/.test(named) : named === "")) {
    return `${at}.${by} names ${by === "source" ? `the source it ${effect === "read" ? "reads" : "acts on"}, by its id` : `the account it ${effect === "read" ? "reads" : "acts on"}`}.`;
  }
  if (typeof call.operation !== "string" || !OPERATION.test(call.operation)) return `${at}.operation is the ${effect}'s id, such as ${effect === "read" ? "message.get" : "mail.archive"}.`;
  if (call.input !== undefined) {
    if (!isObject(call.input) || Object.keys(call.input).length > 20) return `${at}.input is an object of at most 20 values.`;
    for (const [k, v] of Object.entries(call.input)) {
      if (k.startsWith("$")) return `${at}.input has "${k}": a key never starts with $.`;
      if (isObject(v) && Object.hasOwn(v, "$input")) {
        if (by !== "account" || effect !== "action") return `${at}.input.${k} takes a text field's text, which only a tile's set-aside does.`;
        if (!keysAre(v, ["$input"]) || typeof v.$input !== "string" || !/^[a-z]{1,20}$/.test(v.$input)) return `${at}.input.${k} is what the person typed in a text field of the opened item, { "$input": <the field's name> }.`;
        continue;
      }
      if (isObject(v) && Object.keys(v).some((x) => x.startsWith("$"))) {
        if (!keysAre(v, ["$item"]) || typeof v.$item !== "string" || !DOTTED.test(v.$item)) return `${at}.input.${k} is the ${effect === "read" ? "opened " : ""}item's value, { "$item": <a dotted path in the item> }, or a value as it is.`;
      }
    }
  }
  return undefined;
}

function sameListWrong(view: Block, detailView: unknown, at: string): string | undefined {
  const own = detailView !== undefined && isObject(detailView) ? (firstOpening(detailView as Block) as Record<string, any> | undefined)?.items : undefined;
  if (own !== undefined && looseCanonical(own) !== looseCanonical((firstOpening(view) as Record<string, any>).items)) {
    return `detail.view ${at === "detail.open" ? "opens" : "sets aside"} items from another list than the view's: with ${at}, its list is the same as the view's ("items" ${looseCanonical((firstOpening(view) as Record<string, any>).items)}).`;
  }
  return undefined;
}

/**
 * What is wrong with a set-aside by itself, `{ "verb", "act", "back" }`, in words from `aside` on; undefined when nothing
 * is. `act` names its account (a tile) or its source (a widget file), and the view has a list whose items it sets aside.
 */
export function asideWrong(aside: unknown, view: Block, detailView: unknown, by: "account" | "source"): string | undefined {
  if (!isObject(aside) || !keysAre(aside, ["verb", "act", "back"])) {
    return `"aside" is { "verb": <the control's words, such as Archive>, "act": { "${by}", "operation", "input"? }, "back": [<the item's fields whose change brings it back>] }.`;
  }
  const verb = aside.verb;
  if (typeof verb !== "string" || verb.trim() === "" || verb !== verb.trim() || verb.length > VERB || /[\n\r\t]/.test(verb)) {
    return `aside.verb is the control's words on one line, such as Archive: at most ${VERB} characters.`;
  }
  if (readsAsApproval(verb)) return `aside.verb runs the action, never approves: it may not say what the approval says (approve, decline, allow, confirm and the like); you approve on the approval itself.`;
  const back = aside.back;
  if (!Array.isArray(back) || back.length === 0 || back.length > MOST_BACK || back.some((b, i) => typeof b !== "string" || !DOTTED.test(b) || back.indexOf(b) !== i)) {
    return `aside.back is 1 to ${MOST_BACK} fields of the item, each once, as dotted paths: when the source shows other values there, the item is back.`;
  }
  return callWrong(aside.act, "aside.act", by, "action")
    ?? (firstOpening(view) ? undefined : `aside sets an item aside, and the view has no list: give it a repeat, a timeline or a table of the items.`)
    ?? sameListWrong(view, detailView, "aside");
}

/**
 * What is wrong with a tile's parts turned off (`hidden`), in words from `"hidden"` on; undefined when nothing is: an
 * array of names, each once, each a slot of its view or detail, never every part of its view.
 */
export function hiddenWrong(hidden: unknown, view: Block, detail: { view?: Block; open?: { view?: Block } } | undefined): string | undefined {
  if (!Array.isArray(hidden) || Array.from(hidden).some((h, i) => typeof h !== "string" || hidden.indexOf(h) !== i)) {
    return `"hidden" is the parts turned off, by their slot's name: ["Faces"], each once; left out when none is.`;
  }
  if (!hidden.length) return undefined;
  const parts = slotsIn(view, detail?.view, detail?.open?.view);
  const unknown = (hidden as string[]).find((h) => !parts.includes(h));
  if (unknown !== undefined) return `"hidden" names ${JSON.stringify(unknown)}, which no block of this tile is: ${parts.length ? `its parts are ${parts.map((p) => JSON.stringify(p)).join(", ")}` : "it has no part with a slot"}.`;
  if (partsOff(view, hidden as string[]).has(view)) return `"hidden" turns off every part of the view: leave one to show.`;
  return undefined;
}

const typedNames = (call: OpenRead | undefined) =>
  Object.values(call?.input ?? {}).flatMap((v) => (isObject(v) && typeof v.$input === "string" ? [v.$input as string] : []));

function fieldsWrong(detail: Detail | undefined, aside: Aside | undefined): string | undefined {
  const fields = inputsIn(detail?.open?.view);
  const taken = typedNames(aside?.act);
  for (const name of taken) {
    const field = fields.find((f) => f.name === name);
    if (!field) return `aside.act.input takes the text field ${JSON.stringify(name)}, which detail.open.view has not: give it { "type": "input", "name": ${JSON.stringify(name)}, "label", "for": "action" }.`;
    if (field.for !== "action") return `aside.act.input takes the text field ${JSON.stringify(name)}, which asks the AI step again: its "for" is "action".`;
  }
  const idle = fields.find((f) => f.for === "action" && !taken.includes(f.name));
  if (idle) return `The text field ${JSON.stringify(idle.name)} is for the action, and ${aside ? `aside.act.input does not take it: put { "$input": ${JSON.stringify(idle.name)} } where its text goes` : "the tile sets no item aside: its text goes into the item's action, \"aside\""}.`;
  return undefined;
}

/** The text fields whose text the tile's set-aside takes, by name: the most characters each holds and whether it is one line. */
export function typedFields(tile: Pick<Tile, "detail" | "aside">): Map<string, { most: number; oneLine: boolean }> {
  const taken = typedNames(tile.aside?.act);
  return new Map(inputsIn(tile.detail?.open?.view).filter((f) => f.for === "action" && taken.includes(f.name))
    .map((f) => [f.name, { most: f.most ?? INPUT_MOST.action, oneLine: f.lines === 1 }]));
}

/** Whether a field's text is plain: no control character, but a line break where the field has more than one line. */
export const plainText = (text: string, oneLine: boolean) => !(oneLine ? /[\u0000-\u001f\u007f]/ : /[\u0000-\u0009\u000b-\u001f\u007f]/).test(text);

/**
 * What is wrong with the texts a person typed for a tile's set-aside (`{ <field's name>: <text> }`), in words; undefined
 * when they fit: one text per field the action takes, plain, not empty, within the field's most.
 */
export function typedWrong(tile: Pick<Tile, "detail" | "aside">, typed: unknown): string | undefined {
  const fields = typedFields(tile);
  if (fields.size === 0) return typed === undefined ? undefined : "This set-aside takes no typed text.";
  if (!isObject(typed)) return `The set-aside takes the text of ${[...fields.keys()].map((k) => JSON.stringify(k)).join(" and ")}.`;
  for (const name of Object.keys(typed)) if (!fields.has(name)) return `The set-aside takes no text field ${JSON.stringify(name)}.`;
  for (const [name, { most, oneLine }] of fields) {
    const text = typed[name];
    if (typeof text !== "string" || text.trim() === "") return `The text field ${JSON.stringify(name)} is empty.`;
    if ([...text].length > most) return `The text field ${JSON.stringify(name)} holds more than ${most} characters.`;
    if (!plainText(text, oneLine)) return `The text field ${JSON.stringify(name)} holds a character that is not plain text.`;
  }
  return undefined;
}

/** The tile `given`, checked by itself: its header, its view and its detail; a refusal in words of what is wrong. */
export function parseTile(given: unknown): Tile {
  const no = (why: string): never => {
    throw tileInvalid(why);
  };
  if (!isObject(given)) no("A tile is an object: { \"task\", \"view\", \"label\"?, \"sub\"?, \"foot\"?, \"detail\"? }.");
  const tile = given as Record<string, unknown>;
  if (Object.hasOwn(tile, "free")) no("A tile is data only, never HTML: its view is a tree of building blocks.");
  if (Object.hasOwn(tile, "shape") || Object.hasOwn(tile, "mapping")) no("A tile has no shape or mapping any more: its \"view\" is a tree of building blocks, such as { \"type\": \"text\", \"role\": \"figure\", \"value\": { \"$from\": \"inbox\", \"path\": \"unread\", \"as\": \"number\" } }.");
  for (const key of Object.keys(tile)) {
    if (!["task", "view", "detail", "aside", "kind", "hidden", ...Object.keys(HEADER)].includes(key)) {
      no(`A tile has no "${key}"${["source", "icon", "account"].includes(key) ? ": the line with its source comes from the engine, from the task's accounts" : ""}.`);
    }
  }
  for (const [part, most] of Object.entries(HEADER)) {
    const words = tile[part];
    if (words !== undefined && (typeof words !== "string" || words.trim() === "" || words !== words.trim() || words.length > most)) {
      no(`"${part}" is ${HEADER_WORDS[part as HeaderPart]}: a text of at most ${most} characters, not starting or ending with a space; left out when it has none.`);
    }
  }
  const task = tile.task ?? null;
  if (task !== null && (typeof task !== "string" || task === "")) no("\"task\" is a task's name, or null.");
  if (!Object.hasOwn(tile, "view")) no("A tile needs \"view\": a tree of building blocks, such as { \"type\": \"text\", \"role\": \"figure\", \"value\": ... }.");
  const wrong = viewWrong(tile.view);
  if (wrong) no(wrong);
  const view = tile.view as Block;
  if (tile.kind !== undefined) {
    if (tile.kind !== "text") no("\"kind\" is \"text\", a text widget, or left out.");
    const own = Object.keys(tile).find((k) => !["task", "view", "kind"].includes(k));
    if (own) no(`A text widget is its own words: it has no "${own}".`);
    const acting = actsIn(view);
    if (acting) no(`A text widget is its own words: ${acting} acts, which it does not.`);
  }
  if (tile.detail !== undefined) {
    const wrong = detailWrong(tile.detail, view, { by: "account" });
    if (wrong) no(wrong);
  }
  if (tile.aside !== undefined) {
    const wrong = asideWrong(tile.aside, view, (tile.detail as Detail | undefined)?.view, "account");
    if (wrong) no(wrong);
  }
  const fields = fieldsWrong(tile.detail as Detail | undefined, tile.aside as Aside | undefined);
  if (fields) no(fields);
  const hidden = tile.hidden === undefined ? [] : tile.hidden;
  const off = hiddenWrong(hidden, view, tile.detail as Detail | undefined);
  if (off) no(off);
  const header = Object.fromEntries(Object.keys(HEADER).filter((k) => tile[k] !== undefined).map((k) => [k, tile[k] as string]));
  return {
    task: task as string | null, ...header, view: structuredClone(view),
    ...(tile.detail !== undefined ? { detail: structuredClone(tile.detail as Detail) } : {}), ...(tile.aside !== undefined ? { aside: structuredClone(tile.aside as Aside) } : {}),
    ...(tile.kind === "text" ? { kind: "text" as const } : {}),
    ...((hidden as string[]).length ? { hidden: [...(hidden as string[])] } : {}),
  };
}

const TAKES: Record<string, string[]> = { number: ["number", "integer"], amount: ["number", "integer"], time: ["string", "number", "integer"], relative: ["string", "number", "integer"], text: ["string", "number", "integer", "boolean"], picture: ["string"] };
type Schema = Record<string, any> | undefined;

/**
 * What is wrong with the tile against its task, in plain words; undefined when nothing is. With the connection engine's
 * operations at hand, each path is in its step's output and its type fits how it is drawn.
 */
export function tileAgainst(tile: Tile, task: Task | undefined, catalog: Catalog | undefined): string | undefined {
  const acting = actsIn(tile.view) ?? (tile.detail?.view && actsIn(tile.detail.view)) ?? (tile.detail?.open && actsIn(tile.detail.open.view));
  if (acting) {
    if (!task) return "A widget with a button, an approval strip or a tap that runs needs its task: the task asks for the action.";
    if (task.kind !== "agent run" && catalog && !task.what.steps.some((step) => !isListStep(step) && catalog.operation(step.account, step.operation)?.effect === "action")) {
      return "This widget's task never asks for an action: a button or an approval strip would do nothing. Give the task an action step, or show it without them.";
    }
  }
  const steps = new Map((task && "steps" in task.what ? task.what.steps : []).map((s) => [s.id, s]));
  const asking = inputsIn(tile.detail?.open?.view).find((f) => f.for === "ai");
  if (asking) {
    const ai = task && aiStepOf(task);
    if (!ai) return `The text field ${JSON.stringify(asking.name)} asks the AI step again, and the task has none: a fixed run with "ai" on a list step.`;
    const list = (firstOpening(tile.view) as Record<string, any> | undefined)?.items as Ref | undefined;
    const fromAi = (id: string, seen = new Set<string>()): boolean => {
      const step = steps.get(id);
      if (!step || !isListStep(step) || seen.has(id)) return false;
      seen.add(id);
      return id === ai.id || step.list.from.some((l) => fromAi(l.$from, seen));
    };
    if (!list || !("$from" in list) || !fromAi(list.$from)) return `The text field ${JSON.stringify(asking.name)} asks the AI step again about the opened item, and the items the widget opens do not come from the AI step ${JSON.stringify(ai.id)}.`;
  }
  const operation = (step: TaskStep) => (catalog ? stepWords(catalog, step) : isListStep(step) ? `the list step ${JSON.stringify(step.id)}` : step.operation);
  let open: Schema;
  let openWords = "";
  const callAgainst = (call: OpenRead, at: string, effect: "read" | "action"): string | { listed?: ReturnType<Catalog["operation"]> } => {
    const verb = effect === "read" ? "reads" : "acts on";
    if (!task) return effect === "read" ? "An item opens with a read of the task's accounts: a tile without a task opens none." : "An item is set aside with an action on the task's accounts: a tile without a task sets none aside.";
    if (!task.accounts.includes(call.account)) return `${at} ${verb} the account ${JSON.stringify(call.account)}, which its task does not read.`;
    const list = (firstOpening(tile.view) as Record<string, any> | undefined)?.items as Ref | undefined;
    const accountsOf = (id: string, seen = new Set<string>()): string[] => {
      const step = steps.get(id);
      if (!step || seen.has(id)) return [];
      seen.add(id);
      return isListStep(step) ? step.list.from.flatMap((l) => accountsOf(l.$from, seen)) : [step.account];
    };
    const from = list && "$from" in list ? accountsOf(list.$from) : task.accounts;
    const other = from.find((a) => a !== call.account);
    if (other !== undefined) return `${at} ${verb} ${JSON.stringify(call.account)} with an item of what ${JSON.stringify(other)} gives: ${effect === "read" ? "an item opens with a read" : "an item is set aside with an action"} of the account its list came from.`;
    if (!catalog) return {};
    const listed = catalog.operation(call.account, call.operation);
    if (!listed) return `${at} ${verb === "reads" ? "reads" : "runs"} ${call.operation}, which the connection engine does not have for that account.`;
    if (effect === "read" && listed.effect !== undefined && listed.effect !== "read") return `${at} is ${catalog.words(call)}, an action: opening an item only reads.`;
    if (effect === "action" && listed.effect !== undefined && listed.effect !== "action") return `${at} is ${catalog.words(call)}, a read: setting an item aside changes something on the source, with an action.`;
    const input = call.input ?? {};
    const fromItem = Object.keys(input).filter((k) => isObject(input[k]) && (Object.hasOwn(input[k] as object, "$item") || Object.hasOwn(input[k] as object, "$input")));
    const unknown = Object.keys(input).find((k) => listed.input && schemaAt(listed.input, [k]) === MISSING);
    if (unknown !== undefined) return `${at}.input has "${unknown}", which ${catalog.words(call)} does not take.`;
    const fixed = Object.fromEntries(Object.entries(input).filter(([k]) => !fromItem.includes(k)));
    const unfit = listed.input && unfitInput({ ...listed, input: { ...listed.input, required: (listed.input.required ?? []).filter((k: string) => !fromItem.includes(k)) } }, fixed);
    if (unfit) return `${at}: ${unfit}.`;
    return { listed };
  };
  if (tile.detail?.open) {
    const { read } = tile.detail.open;
    const got = callAgainst(read, "detail.open.read", "read");
    if (typeof got === "string") return got;
    if (got.listed) {
      open = got.listed.output;
      openWords = catalog!.words(read);
    }
  }
  if (tile.aside) {
    const got = callAgainst(tile.aside.act, "aside.act", "action");
    if (typeof got === "string") return got;
  }

  const fromStep = (where: string, ref: { $from: string; path: string }): Schema | typeof MISSING | string => {
    if (!task) return "A tile without a task shows only fixed words and local values: give it its task to show the task's result.";
    if (task.kind !== "fixed run") return `${where} takes the step ${JSON.stringify(ref.$from)}: ${task.kind === "agent run" ? "an" : "a"} ${task.kind}'s result keeps its answer, not its steps' output; bind { "$result": "markdown" } or a path in its json.`;
    const step = steps.get(ref.$from);
    if (!step) return `${where} takes the step ${JSON.stringify(ref.$from)}, which the task ${JSON.stringify(task.name)} has not.`;
    if (!isListStep(step) && step.each) return `${where} takes the step ${JSON.stringify(step.id)}, which runs once per item: a tile cannot take its output.`;
    return catalog ? schemaAt(outputSchemaOf(task, step, catalog), ref.path.split(".")) : undefined;
  };
  const schemaOfRef = (where: string, ref: Ref, item: Schema): Schema | string => {
    if ("$from" in ref) {
      const got = fromStep(where, ref);
      if (got === MISSING) return `${where} takes "${ref.path}" of the step ${JSON.stringify(ref.$from)}, which ${operation(steps.get(ref.$from)!)} does not give.`;
      return got;
    }
    if ("$result" in ref) return task ? undefined : "A tile without a task shows only fixed words and local values: give it its task to show the task's result.";
    if ("$item" in ref) {
      const got = item === undefined ? undefined : schemaAt(item, ref.$item.split("."));
      return got === MISSING ? `${where} takes "${ref.$item}" of each item, which the list does not give.` : got;
    }
    const got = open === undefined ? undefined : schemaAt(open, ref.$open.split("."));
    return got === MISSING ? `${where} takes "${ref.$open}" of what opening reads, which ${openWords} does not give.` : got;
  };
  const itemsOf = (where: string, ref: Ref, item: Schema): Schema | string => {
    const list = schemaOfRef(where, ref, item);
    if (typeof list === "string") return list;
    if (list && list.type !== undefined && list.type !== "array") return `${where} is where a list is, and the data gives ${[...(types(list) ?? [])].join(" or ")} there.`;
    return list?.items;
  };
  const bindingWrong = (where: string, b: unknown, item: Schema, kind = "text"): string | undefined => {
    if (!isObject(b) || Object.hasOwn(b, "local") || Object.hasOwn(b, "widget")) return undefined;
    if (isObject(b.count)) {
      const { where: condition, ...ref } = b.count;
      const counted = itemsOf(`${where}.count`, ref as Ref, item);
      if (typeof counted === "string") return counted;
      if (condition && counted) {
        if (condition.field !== undefined && schemaAt(counted, String(condition.field).split(".")) === MISSING) return `${where}.count.where tests "${condition.field}", which the items do not have.`;
        return Object.keys(condition).join() === "field" ? undefined : conditionUnfit(counted, condition, `${where}.count.where`);
      }
      return undefined;
    }
    if (isObject(b.cases)) {
      const subject = schemaOfRef(`${where}.cases.on`, b.cases.on, item);
      if (typeof subject === "string") return subject;
      for (const [i, c] of (b.cases.when as Array<{ is: any; value: unknown }>).entries()) {
        const wrong = (subject ? conditionUnfit(subject, c.is, `${where}.cases.when[${i}].is`) : undefined) ?? bindingWrong(`${where}.cases.when[${i}].value`, c.value, item, kind);
        if (wrong) return wrong;
      }
      return bindingWrong(`${where}.cases.otherwise`, b.cases.otherwise, item, kind);
    }
    const { first, last, ...ref } = b;
    let schema = schemaOfRef(where, ref as Ref, item);
    if (typeof schema === "string") return schema;
    if (first !== undefined || last !== undefined) {
      if (schema && schema.type !== undefined && schema.type !== "array") return `${where} takes the ${first !== undefined ? "first" : "last"} item of a list, and the data gives no list there.`;
      const field = schema?.items ? schemaAt(schema.items, String(first ?? last).split(".")) : undefined;
      if (field === MISSING) return `${where} takes "${first ?? last}" of the list's items, which they do not give.`;
      schema = field;
    }
    const as = (b.as ?? kind) as string;
    const has = types(schema);
    if (has && !(TAKES[as] ?? []).some((t) => has.has(t))) return `${where} is ${as === "amount" ? "an amount" : `a ${as}`}, and the data gives it as ${[...has].filter((t) => t !== "integer").join(" or ")}.`;
    return isObject(b.currency) ? bindingWrong(`${where}.currency`, b.currency, item, "text") : undefined;
  };
  const conditionsWrong = (where: string, tone: unknown, item: Schema): string | undefined => {
    if (!isObject(tone) || !item) return undefined;
    for (const [name, c] of Object.entries(tone)) {
      const wrong = conditionUnfit(item, c as any, `${where}.${name}`);
      if (wrong) return wrong;
    }
    return undefined;
  };
  const walk = (node: Block, where: string, item: Schema, inItem: boolean): string | undefined => {
    const n = node as Record<string, any>;
    let own = item;
    if (LISTS.includes(node.type)) {
      const got = itemsOf(`${where}.items`, n.items, item);
      if (typeof got === "string") return got;
      own = got;
    }
    for (const [key, prop] of Object.entries(BLOCKS[node.type].props)) {
      if (!Object.hasOwn(n, key)) continue;
      const here = `${where}.${key}`;
      const of = LISTS.includes(node.type) && key !== "items" ? own : item;
      const kind = (prop.is === "ref" && prop.kinds?.[0]) || (prop.is === "value" && prop.numeric ? "number" : "text");
      let wrong: string | undefined;
      if (prop.is === "value" || prop.is === "ref") wrong = bindingWrong(here, n[key], of, kind);
      else if (prop.is === "parts") wrong = (n[key] as unknown[]).map((p, i) => bindingWrong(`${here}[${i}]`, p, of)).find(Boolean);
      else if (prop.is === "columns") wrong = (n[key] as Array<{ value: unknown; tone?: unknown }>).map((c, i) => bindingWrong(`${here}[${i}].value`, c.value, own) ?? conditionsWrong(`${here}[${i}].tone`, c.tone, own)).find(Boolean);
      else if (prop.is === "tone") wrong = inItem || node.type === "bars" ? conditionsWrong(here, n[key], node.type === "bars" ? own : item) : undefined;
      else if (prop.is === "mine") {
        const on = isObject(n[key].on) ? n[key].on : n[key];
        const subject = schemaOfRef(isObject(n[key].on) ? `${here}.on` : here, on, own);
        wrong = typeof subject === "string" ? subject : subject && isObject(n[key].on) ? conditionUnfit(subject, n[key].is, `${here}.is`) : undefined;
      } else if (prop.is === "block") wrong = walk(n[key], here, own, true);
      else if (prop.is === "blocks") wrong = (n[key] as Block[]).map((c, i) => walk(c, `${here}[${i}]`, item, inItem)).find(Boolean);
      if (wrong) return wrong;
    }
    if (isObject(n.tap) && n.tap.link) {
      const wrong = bindingWrong(`${where}.tap.link`, n.tap.link, item);
      if (wrong) return wrong;
    }
    if (isObject(n.when)) {
      const on = n.when.on;
      if (isObject(on) && on.count) return bindingWrong(`${where}.when.on`, on, item);
      const subject = schemaOfRef(`${where}.when.on`, on, item);
      if (typeof subject === "string") return subject;
      return subject ? conditionUnfit(subject, n.when.is, `${where}.when.is`) : undefined;
    }
    return undefined;
  };
  const wrong = walk(tile.view, "view", undefined, false) ?? (tile.detail?.view ? walk(tile.detail.view, "detail.view", undefined, false) : undefined);
  if (wrong) return wrong;
  if (!tile.detail?.open && !tile.aside) return undefined;
  const list = firstOpening(tile.view) as Record<string, any>;
  const item = itemsOf("view", list.items, undefined);
  if (typeof item === "string") return item;
  const inputWrong = (call: OpenRead, at: string, what: string): string | undefined => {
    for (const [k, v] of Object.entries(call.input ?? {})) {
      if (isObject(v) && typeof v.$input === "string") {
        const wanted = catalog?.operation(call.account, call.operation)?.input;
        const takes = types(wanted ? (schemaAt(wanted, [k]) as Record<string, any> | undefined) : undefined);
        if (takes && !takes.has("string")) return `${at}.input.${k} takes the text field ${JSON.stringify(v.$input)}, and the action takes no text there.`;
        continue;
      }
      if (!isObject(v) || typeof v.$item !== "string" || !item) continue;
      const field = schemaAt(item, v.$item.split("."));
      if (field === MISSING) return `${at}.input.${k} takes "${v.$item}" of the ${what} item, which the list does not give.`;
      const wanted = catalog?.operation(call.account, call.operation)?.input;
      const takes = types(wanted ? (schemaAt(wanted, [k]) as Record<string, any> | undefined) : undefined);
      const has = types(field);
      if (takes && has && ![...has].some((t) => takes.has(t))) return `${at}.input.${k} takes "${v.$item}" of the ${what} item, which the ${what === "opened" ? "read" : "action"} takes as another type.`;
    }
    return undefined;
  };
  if (tile.aside) {
    const wrong = inputWrong(tile.aside.act, "aside.act", "set aside");
    if (wrong) return wrong;
    const missing = item ? tile.aside.back.find((b) => schemaAt(item, b.split(".")) === MISSING) : undefined;
    if (missing !== undefined) return `aside.back names "${missing}", which the list's items do not give.`;
  }
  if (tile.detail?.open) {
    const wrong = inputWrong(tile.detail.open.read, "detail.open.read", "opened");
    if (wrong) return wrong;
    return walk(tile.detail.open.view, "detail.open.view", item, true);
  }
  return undefined;
}

/**
 * What a client draws of a tile: its view resolved, and whether opening it shows more: a detail (a view of its own, or a
 * read per item, whose items carry keys), or a list, which opened shows all its items.
 */
export interface Drawn {
  view: Resolved;
  hasDetail: boolean;
}
/** How a tile is resolved: conditions judged at the result's time, a day in the task's time zone; whether an approval waits; the device's values. */
export interface Drawing {
  timeZone?: string;
  approval?: boolean;
  locals?: Scope["locals"];
  now?: number;
  /** The task's settings as they are now: the tile's words take them (`withSettings`). */
  settings?: Record<string, TaskSetting>;
  /** Where an item of the list it opens with stands, by its key: set aside and done (left out), or waiting for its action. */
  aside?: Scope["aside"];
  /**
   * The field that tells the rows of the list it opens with apart (its read's `pages.key`): an item that neither opens
   * nor is set aside is keyed by it, so a client keeps the rows it shows when the list grows.
   */
  key?: string;
}

function putAt(into: Record<string, any>, path: string, value: string) {
  const keys = path.split(".");
  let node = into;
  for (const key of keys.slice(0, -1)) node = node[key];
  node[keys.at(-1)!] = value;
}

/**
 * The tile with its task's settings in its words (`settingWords`): its header and every fixed text of its views, each
 * cut to what its place holds. The tile as kept keeps its placeholders.
 */
export function withSettings<T extends Pick<Tile, "view" | "detail" | HeaderPart>>(tile: T, settings: Record<string, TaskSetting> | undefined): T {
  if (!settings || Object.keys(settings).length === 0) return tile;
  const out = structuredClone(tile);
  for (const part of Object.keys(HEADER) as HeaderPart[]) if (typeof out[part] === "string") (out as Record<string, unknown>)[part] = settingWords(out[part]!, settings).slice(0, HEADER[part]);
  for (const view of [out.view, out.detail?.view, out.detail?.open?.view]) if (view) for (const [at, text] of textsOfView(view)) putAt(view as Record<string, any>, at, settingWords(text, settings).slice(0, 200));
  return out;
}
const scopeOf = (tile: Tile, result: Result | undefined, drawing: Drawing, keyed = true): Scope => ({
  result: result && { markdown: result.markdown, json: result.json },
  now: drawing.now ?? result?.at ?? Date.now(), timeZone: drawing.timeZone ?? "UTC", approval: drawing.approval, locals: drawing.locals,
  ...(tile.hidden?.length ? { hidden: tile.hidden } : {}),
  ...(keyed && (tile.detail?.open || tile.aside) ? { keyOf: (item: unknown) => itemKey(tile, item), ...(tile.detail?.open ? { opens: true } : {}) }
    : keyed && drawing.key !== undefined ? { keyOf: (item: unknown) => rowKey(item, drawing.key!) } : {}),
  ...(keyed && tile.aside && drawing.aside ? { aside: drawing.aside } : {}),
});

const at = (v: unknown, path: string) => path.split(".").reduce<unknown>((x, k) => (isObject(x) && Object.hasOwn(x, k) ? x[k] : undefined), v);

/**
 * A call's input for one item: its fixed values, the item's at each `$item` (null where the item has none), and the
 * person's typed text at each `$input` (null where none is given).
 */
export function inputFor(call: Pick<OpenRead, "input">, item: unknown, typed?: Record<string, string>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(call.input ?? {}).map(([k, v]) => [k,
    isObject(v) && typeof v.$item === "string" ? at(item, v.$item) ?? null
      : isObject(v) && typeof v.$input === "string" ? typed?.[v.$input] ?? null
      : v]));
}

/** The input of the action that sets `item` aside in `tile`, with what the person typed; undefined for a tile that sets none aside. */
export function asideInput(tile: Tile, item: unknown, typed?: Record<string, string>): Record<string, unknown> | undefined {
  return tile.aside ? inputFor(tile.aside.act, item, typed) : undefined;
}

/** The item's values at its set-aside's `back` fields, in order (null where it has none): what brings it back when they change. */
export function asideBack(tile: Tile, item: unknown): unknown[] | undefined {
  return tile.aside?.back.map((b) => at(item, b) ?? null);
}

/** The input of the read that opens `item` in `tile`: its fixed values, and the item's at each `$item`; undefined for a tile that opens no item with a read. */
export function openInput(tile: Tile, item: unknown): Record<string, unknown> | undefined {
  const read = tile.detail?.open?.read;
  return read ? inputFor(read, item) : undefined;
}

/**
 * An item's key, for `tile.open` and `tile.aside`: a short hash (FNV-1a, two rounds) of the input that opens it, else of
 * the input that sets it aside, so the same item has the same key from one run to the next.
 */
export function itemKey(tile: Tile, item: unknown): string | undefined {
  const input = openInput(tile, item) ?? asideInput(tile, item);
  return input ? hashed(looseCanonical(input)) : undefined;
}

function rowKey(item: unknown, field: string): string | undefined {
  const value = at(item, field);
  return value === undefined || value === null ? undefined : hashed(looseCanonical({ [field]: value }));
}

function hashed(text: string): string {
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 0x01000193);
    b = Math.imul(b ^ text.charCodeAt(i), 0x5bd1e995);
  }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
}

/** The tile as a client draws it from its task's latest result: its view resolved without its parts turned off, its items keyed when an item opens with a read. */
export function resolveTile(tile: Tile, result: Result | undefined, drawing: Drawing = {}): Drawn {
  const off = tile.hidden?.length ? partsOff(tile.view, tile.hidden) : undefined;
  const list = blocksIn(tile.view).some(({ block }) => ["repeat", "timeline", "table"].includes(block.type) && !off?.has(block));
  return { view: resolveView(withSettings(tile, drawing.settings).view, scopeOf(tile, result, drawing)), hasDetail: tile.detail?.view !== undefined || list };
}

/**
 * The widget opened: its detail's own view, else its view with every item of its lists, resolved as `resolveTile` resolves
 * it; with `most`, the list it opens with shows up to that many items (a read that pages, read further).
 */
export function openedView(tile: Tile, result: Result | undefined, drawing: Drawing = {}, most?: number): Resolved {
  const words = withSettings(tile, drawing.settings);
  return resolveView(words.detail?.view ?? words.view, { ...scopeOf(tile, result, drawing), ...(tile.detail?.view ? {} : { whole: true }), ...(most !== undefined ? { most } : {}) });
}

/**
 * Where the list a widget opened opens with takes its items (`{ $from, path }` or `{ $result }`): the first list of its
 * detail's view, else of its view, as firstOpening finds it. Undefined without a list.
 */
export function openingList(tile: Tile): Ref | undefined {
  return (firstOpening(tile.detail?.view ?? tile.view) as Record<string, any> | undefined)?.items as Ref | undefined;
}

/**
 * The items of the list the tile opens with, by their keys, in `result`: those keyed on the canvas, then those keyed in
 * the widget opened; empty for a tile whose items have no key.
 */
export function keyedItems(tile: Tile, result: Result | undefined): Map<string, unknown> {
  const out = new Map<string, unknown>();
  if (!tile.detail?.open && !tile.aside) return out;
  const json = result?.json as any;
  for (const view of [tile.view, tile.detail?.view]) {
    const ref = (view && (firstOpening(view) as Record<string, any> | undefined))?.items as Ref | undefined;
    const items = !ref ? undefined : "$from" in ref ? at(json?.steps?.[ref.$from], ref.path) : "$result" in ref ? at({ markdown: result?.markdown, json }, ref.$result) : undefined;
    for (const item of Array.isArray(items) ? items : []) {
      const key = itemKey(tile, item);
      if (key !== undefined && !out.has(key)) out.set(key, item);
    }
  }
  return out;
}

/** The item of the opening list whose key is `key`, in the latest result; undefined when it is no longer there. */
export function itemOf(tile: Tile, result: Result | undefined, key: string): unknown {
  return keyedItems(tile, result).get(key);
}

/** An opened item's view: the detail's open view with the item (`$item`) and what its read gave (`$open`). */
export function openedItem(tile: Tile, result: Result | undefined, item: unknown, read: unknown, drawing: Drawing = {}): Resolved | undefined {
  if (!tile.detail?.open) return undefined;
  return resolveView(withSettings(tile, drawing.settings).detail!.open!.view, { ...scopeOf(tile, result, drawing, false), item, open: read });
}
