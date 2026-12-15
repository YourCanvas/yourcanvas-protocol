import { readFileSync } from "node:fs";
import { Ajv } from "ajv";
import { Invalid, Plain, widgetInvalid } from "./errors.js";
import { FORMS, wrongPlace } from "./grid.js";
import { cadence, scheduleTimes } from "./rrule.js";
import { listed, MISSING, schemaAt, stepsAgainst, unfitInput } from "./steps.js";
import { isEmptySetting, isQuery, isSettingRef, PLACE_WORDS, RESERVED_SETTING_NAMES, resolveSettings, settingDefinitionWrong, settingFromWrong, settingOf, settingRefsWrong, settingsTaken, settingValueWrong } from "./settings.js";
import { isListStep, parseTask } from "./tasks.js";
import { actsIn, blocksIn, viewWrong } from "./blocks.js";
import { resolveView } from "./resolve.js";
import { asideWrong, detailWrong, HEADER, hiddenWrong, tileAgainst, VERB } from "./tiles.js";
import { FORMAT, laterThan, READ_FLOOR, textsOfTile, WIDGET_FLOOR, widgetFormatOf } from "./format.js";
import { INTERFACES, isInterfaceName } from "../format/interfaces.js";
import { looseCanonical as canonical } from "./values.js";
export { FORMAT, READ_FLOOR, WIDGET_FLOOR, widgetFormatOf };
export const WIDGET_SCHEMA = JSON.parse(readFileSync(new URL("../../contracts/widget.schema.json", import.meta.url), "utf8"));
const isRead = (step) => !Object.hasOwn(step, "list");
const readsOf = (file) => file.steps.filter(isRead);
const IN_STEPS = { address: ["", "host", "origin"], text: [""] };
const IN_WORDS = { address: ["host"], text: [""] };
const SETTING_WORDS = { choice: ["label"], text: [""], number: [""], place: PLACE_WORDS };
const PLACEHOLDER = /\{([a-z][a-z0-9-]*)(?:\.([a-z][a-z0-9.-]*))?\}/g;
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isAsk = (v) => isObject(v) && Object.hasOwn(v, "$ask");
const quoted = (s) => JSON.stringify(s);
const ajv = new Ajv({ strict: false, allErrors: false, verbose: true });
const validate = ajv.compile(WIDGET_SCHEMA);
const where = (pointer) => pointer.split("/").slice(1).map((p) => p.replaceAll("~1", "/").replaceAll("~0", "~"))
    .reduce((path, part) => (/^\d+$/.test(part) ? `${path}[${part}]` : path ? `${path}.${part}` : part), "");
function schemaWords(errors) {
    const depth = (e) => e.instancePath.split("/").length;
    const choices = errors.filter((e) => e.keyword === "oneOf" || e.keyword === "anyOf");
    const others = errors.filter((e) => !choices.includes(e) && e.keyword !== "propertyNames");
    const deepest = others.reduce((a, b) => (depth(b) > depth(a) ? b : a), others[0] ?? errors[0]);
    const around = choices.filter((c) => deepest.instancePath.startsWith(c.instancePath) && c.parentSchema?.description).at(-1);
    const e = around && depth(deepest) <= depth(around) ? around : deepest;
    const subject = where(e.instancePath) || "The file";
    const p = e.params;
    const described = (text) => `${text[0].toLowerCase()}${text.slice(1).replace(/\.$/, "")}`;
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
        case "maxItems":
        case "maxProperties": return `${subject} holds at most ${p.limit}.`;
        case "minItems":
        case "minProperties": return `${subject} holds at least ${p.limit}.`;
        case "pattern": return `${subject} must ${e.parentSchema?.description ? `be ${described(e.parentSchema.description)}` : `match ${e.schema}`}.`;
        case "oneOf":
        case "anyOf": return `${subject} must be ${described(e.parentSchema.description)}.`;
        default: return `${subject} ${e.message}.`;
    }
}
function asksIn(file) {
    return file.steps.flatMap((step, i) => (!isRead(step) ? [] : Object.entries(step.settings ?? {}).flatMap(([key, v]) => (isAsk(v) ? [{ at: `steps[${i}].settings.${key}`, ref: v }] : []))));
}
const headerOf = (tile) => Object.keys(HEADER).flatMap((part) => (typeof tile?.[part] === "string" ? [[`tile.${part}`, tile[part]]] : []));
const verbOf = (tile) => {
    const verb = typeof tile?.aside === "string" ? tile.aside : isObject(tile?.aside) ? tile.aside.verb : undefined;
    return typeof verb === "string" ? [["tile.aside", verb]] : [];
};
const placeholders = (text, at = "") => [...text.matchAll(PLACEHOLDER)].map((m) => (m[2] === undefined ? m[1] : `${m[1]}.${m[2]}`)).filter((h) => !(h === "n" && at.endsWith(".more")));
function wordsIn(file, lang) {
    const tags = Object.keys(file.i18n ?? {});
    const chain = [];
    for (let parts = (lang ?? "en").split("-"); parts.length; parts = parts.slice(0, -1)) {
        const tag = tags.find((t) => t.toLowerCase() === parts.join("-").toLowerCase());
        if (tag)
            chain.push(file.i18n[tag]);
    }
    const pick = (get, english) => chain.map(get).find((v) => v !== undefined) ?? english;
    const header = (part, english) => pick((t) => t.tile?.[part], english);
    const textAt = (t, path) => t.tile?.texts?.[path];
    return {
        taskName: pick((t) => t.taskName, file.taskName),
        text: (at, english) => pick((t) => textAt(t, at), english),
        header,
        aside: (english) => pick((t) => t.tile?.aside, english),
        setting: (id, english) => pick((t) => t.settings?.[id]?.label, english),
        option: (id, value, english) => pick((t) => t.settings?.[id]?.options?.[value]?.label, english),
        hint: (id, value, english) => pick((t) => t.settings?.[id]?.options?.[value]?.hint, english),
    };
}
function answerValue(kind, answer, field) {
    if (kind === "address" && field === "host")
        return hostOf(answer);
    if (kind === "address" && field === "origin")
        return originOf(answer);
    return answer;
}
/** The value of each setting its example and its check read with: its sample, else its default. */
export const exampleSettings = (file) => Object.fromEntries(Object.entries(file.settings ?? {}).flatMap(([id, s]) => {
    const v = s.sample ?? s.default;
    return v === undefined ? [] : [[id, v]];
}));
function taskSettings(file, values, account, words) {
    return Object.fromEntries(Object.entries(file.settings ?? {}).map(([id, s]) => [id, {
            kind: s.kind, label: words ? words.setting(id, s.label) : s.label,
            ...(s.from ? { from: (({ source, ...read }) => ({ account: account(source), ...structuredClone(read) }))(s.from) } : {}),
            ...(s.options ? { options: s.options.map((o) => {
                    const hint = words ? words.hint(id, o.value, o.hint) : o.hint;
                    return { value: o.value, label: words ? words.option(id, o.value, o.label) : o.label, ...(hint !== undefined ? { hint } : {}) };
                }) } : {}),
            ...(s.min !== undefined ? { min: s.min } : {}), ...(s.max !== undefined ? { max: s.max } : {}),
            value: values[id],
        }]));
}
/** An address's origin, `https://<host>` without its path, query or a slash at the end: a site's own address, whatever page of it was pasted. */
export const originOf = (address) => {
    try {
        return new URL(address).origin;
    }
    catch {
        return address;
    }
};
export const hostOf = (address) => {
    try {
        return new URL(address).host.replace(/^www\./, "");
    }
    catch {
        return address;
    }
};
function samplesOf(file, now, sample = file.sample) {
    const outputs = new Map(Object.entries(sample));
    const values = exampleSettings(file);
    const steps = resolveSettings(file.steps, Object.fromEntries(Object.entries(values).map(([id, value]) => [id, { value }])));
    for (const step of steps) {
        if (isRead(step) || outputs.has(step.id))
            continue;
        try {
            outputs.set(step.id, listed(step, outputs, { now, timeZone: "UTC" }));
        }
        catch (error) {
            if (!(error instanceof Plain))
                throw error;
        }
    }
    return Object.fromEntries(outputs);
}
function stepsWith(file, account) {
    return file.steps.map((s) => (!isRead(s) ? structuredClone(s) : {
        id: s.id, account: account(s.source), operation: s.operation,
        input: structuredClone(s.input ?? {}),
        ...(s.each ? { each: structuredClone(s.each) } : {}),
    }));
}
function settingsWith(file, answers, source) {
    const step = readsOf(file).find((s) => s.source === source && s.settings);
    return Object.fromEntries(Object.entries(step?.settings ?? {}).map(([k, v]) => [k, answerValue(file.asks[v.$ask].kind, answers[v.$ask], v.field)]));
}
function probeTask(file, now) {
    try {
        return parseTask({
            name: "widget", kind: "fixed run", accounts: [...new Set(readsOf(file).map((s) => s.source))], when: { rrule: file.when.rrule, timeZone: "UTC" },
            what: { steps: stepsWith(file, (source) => source) },
            ...(file.settings ? { settings: taskSettings(file, exampleSettings(file), (source) => source) } : {}),
        }, now);
    }
    catch (error) {
        if (error instanceof Plain)
            throw widgetInvalid(error.message.replace("This task cannot be saved. ", "").replaceAll("what.steps", "steps"));
        throw error;
    }
}
function tileOf(file) {
    const { detail, aside, ...rest } = structuredClone(file.tile);
    const open = detail?.open && { read: onAccount(detail.open.read, (source) => source), view: detail.open.view };
    return {
        task: "widget", ...rest, ...(detail ? { detail: { ...(detail.view ? { view: detail.view } : {}), ...(open ? { open } : {}) } } : {}),
        ...(aside ? { aside: { verb: aside.verb, act: onAccount(aside.act, (source) => source), back: aside.back } } : {}),
    };
}
const onAccount = (call, account) => ({ account: account(call.source), operation: call.operation, ...(call.input ? { input: call.input } : {}) });
function emptyIn(node, at) {
    const n = node;
    const none = (parts) => (parts ?? []).some((p) => Object.hasOwn(p, "value") && p.value === null);
    if (["text", "badge", "check", "ask"].includes(node.type) && none(n.parts))
        return at;
    if ((node.type === "delta" || node.type === "meter") && n.value === null)
        return `${at}.value`;
    if (node.type === "spark" && (n.points.length === 0 || n.points.includes(null)))
        return `${at}.points`;
    if (node.type === "bars" && (n.bars.length === 0 || n.bars.some((b) => b.value === null)))
        return `${at}.bars`;
    if (node.type === "table")
        return n.rows.length === 0 ? `${at}.items` : n.rows[0].cells.includes(null) ? `${at}.columns` : undefined;
    if (node.type === "thread")
        return n.messages.length === 0 ? `${at}.items` : n.messages.every((m) => m.text === null && m.media === null) ? `${at}.text` : undefined;
    if (node.type === "repeat" || node.type === "timeline") {
        if (n.items.length === 0)
            return `${at}.items`;
        if (node.type === "timeline" && n.items[0].time === null)
            return `${at}.time`;
        return emptyIn(n.items[0].block, `${at}.item`);
    }
    for (const [i, c] of (n.children ?? []).entries()) {
        const empty = emptyIn(c, `${at}.children[${i}]`);
        if (empty)
            return empty;
    }
    return undefined;
}
/**
 * The file `given`, checked by itself: its format and schema, its steps as a task's, its tile against those steps, its
 * answers, placeholders, translations and sample. A refusal in words of the first thing wrong.
 */
export function parseWidget(original, now) {
    const no = (why) => {
        throw widgetInvalid(why);
    };
    const stated = isObject(original) && Number.isInteger(original.format) ? original.format : undefined;
    if (stated !== undefined && stated > FORMAT) {
        throw new Invalid(`This widget needs a newer Your Canvas: its file is of format ${stated}, and this one reads format ${FORMAT}.`, { code: "widget newer", format: stated, reads: FORMAT });
    }
    if (stated !== undefined && stated < READ_FLOOR)
        no(`It is of format ${stated}, which this Your Canvas no longer reads: it reads format ${READ_FLOOR} to ${FORMAT}.`);
    const added = stated !== undefined && stated < FORMAT ? laterThan(original, stated) : undefined;
    if (added)
        no(`It is of format ${stated}, which has no ${added}.`);
    const given = stated !== undefined && stated < FORMAT ? { ...original, format: FORMAT } : original;
    const givenTile = isObject(given) && isObject(given.tile) ? given.tile : undefined;
    if (givenTile?.kind === "text")
        no("A text widget is not shared in the gallery: it holds your own words, with values from your own device and canvas (tile.kind).");
    if (givenTile && Object.hasOwn(givenTile, "view")) {
        const wrong = viewWrong(givenTile.view, { gallery: true });
        if (wrong)
            no(`tile.${wrong}`);
        const acting = actsIn(givenTile.view);
        if (acting)
            no(`A gallery widget only reads: it has no button, no approval strip and no tap that runs (tile.${acting}).`);
        if (givenTile.detail !== undefined) {
            const wrong = detailWrong(givenTile.detail, givenTile.view, { gallery: true, by: "source" });
            if (wrong)
                no(`tile.${wrong.replace(/^"detail"/, "detail")}`);
        }
        if (givenTile.aside !== undefined) {
            const wrong = asideWrong(givenTile.aside, givenTile.view, isObject(givenTile.detail) ? givenTile.detail.view : undefined, "source");
            if (wrong)
                no(`tile.${wrong.replace(/^"aside"/, "aside")}`);
        }
    }
    if (!validate(given))
        no(schemaWords(validate.errors));
    const file = structuredClone(given);
    const asks = file.asks ?? {};
    const anySlots = file.any ?? {};
    const sources = new Set(readsOf(file).map((s) => s.source));
    for (const [slot, iface] of Object.entries(anySlots)) {
        if (!isInterfaceName(iface))
            no(`any.${slot} names unknown interface ${quoted(iface)}.`);
        if (!sources.has(slot))
            no(`any.${slot} is not read by any step.`);
        if (readsOf(file).some((s) => s.source === slot && s.settings && Object.keys(s.settings).length > 0)) {
            no(`any.${slot}: a step standing on a kind of source takes no widget asks in settings.`);
        }
    }
    const settings = file.settings ?? {};
    for (const [id, setting] of Object.entries(settings)) {
        const at = `settings.${id}`;
        if (Object.hasOwn(asks, id))
            no(`${at} has the name of a question too: name them apart.`);
        if (RESERVED_SETTING_NAMES.includes(id))
            no(`${at}: "${id}" is a name the words of a tile use for something else ({n} a list's count, {account.<source>} an account): name it otherwise.`);
        const wrong = settingDefinitionWrong(setting, at);
        if (wrong)
            no(wrong);
        for (const key of ["default", "sample"]) {
            const bad = setting[key] === undefined ? undefined : settingValueWrong(setting, setting[key]);
            if (bad)
                no(`${at}.${key} ${bad}.`);
        }
        if (setting.from !== undefined) {
            const bad = settingFromWrong(setting.from, at, "source");
            if (bad)
                no(bad);
            if (!sources.has(setting.from.source))
                no(`${at}.from reads ${setting.from.source}, a source the steps do not read: a setting's options come from the widget's own account.`);
        }
        if (setting.default === undefined && setting.sample === undefined)
            no(`${at} needs "default" or "sample": the value its example is drawn with (one without a default is asked when the widget is added).`);
    }
    const refWrong = settingRefsWrong(file.steps, settings, "steps");
    if (refWrong)
        no(refWrong);
    const taken = new Set(settingsTaken(file.steps));
    for (const id of Object.keys(settings))
        if (!taken.has(id))
            no(`settings.${id} is a setting no step takes.`);
    for (const { at, ref } of asksIn(file)) {
        const ask = asks[ref.$ask];
        if (!ask)
            no(`${at} takes the answer to ${quoted(ref.$ask)}, which the file does not ask.`);
        if (!IN_STEPS[ask.kind].includes(ref.field ?? "")) {
            no(`${at} takes ${ref.field ? `"${ref.field}" of ` : ""}the answer to ${quoted(ref.$ask)}, a ${ask.kind}, which gives ${IN_STEPS[ask.kind].map((f) => (f ? `"${f}"` : "its value")).join(", ")}.`);
        }
    }
    const sourcesOf = (id, seen = new Set()) => {
        const from = file.steps.find((s) => s.id === id);
        if (!from || seen.has(id))
            return [];
        seen.add(id);
        return isRead(from) ? [from.source] : from.list.from.flatMap((l) => sourcesOf(l.$from, seen));
    };
    for (const [i, step] of file.steps.entries()) {
        if (!isRead(step))
            continue;
        for (const [key, v] of Object.entries(step.input ?? {})) {
            const other = isObject(v) && typeof v.$from === "string" ? sourcesOf(v.$from).find((source) => source !== step.source) : undefined;
            if (other)
                no(`steps[${i}].input.${key} takes what ${other} gives into a read of ${step.source}: a widget file reads each source apart.`);
        }
    }
    for (const source of sources) {
        const settings = readsOf(file).filter((s) => s.source === source).map((s) => canonical(s.settings ?? {}));
        if (new Set(settings).size > 1)
            no(`The steps that read ${source} have different settings: one widget reads a source with one account.`);
    }
    const english = [["taskName", file.taskName], ...headerOf(file.tile), ...verbOf(file.tile), ...textsOfTile(file.tile).map(([k, t]) => [`tile.${k}`, t])];
    const holderWrong = (at, text) => {
        for (const holder of placeholders(text, at)) {
            const [name, field] = holder.split(/\.(.*)/s);
            if (name === "account") {
                if (field === undefined || !sources.has(field))
                    no(`${at} has {${holder}}: {account.<source>} names the account of a source its steps read.`);
                continue;
            }
            const setting = settingOf(settings, name);
            if (setting && !Object.hasOwn(asks, name)) {
                const parts = setting.from !== undefined && setting.kind === "choice" ? [""] : SETTING_WORDS[setting.kind];
                if (at === "taskName")
                    no(`taskName has {${holder}}: a setting never goes into the task's name, which stays when the setting changes.`);
                if (at === "tile.aside")
                    no(`tile.aside has {${holder}}: a setting never goes into the words of setting an item aside, which are made once.`);
                if (setting.from !== undefined && field !== undefined)
                    no(`${at} has {${holder}}: a ${setting.kind} whose options are read gives {${name}} in words, the value it keeps, as its label is known only once read.`);
                if (parts === undefined || !parts.includes(field ?? ""))
                    no(`${at} has {${holder}}: ${parts === undefined ? `a ${setting.kind} goes into no words` : `a ${setting.kind} gives ${parts.map((f) => (f ? `{${name}.${f}}` : `{${name}}`)).join(", ")} in words`}.`);
                continue;
            }
            const ask = Object.hasOwn(asks, name) ? asks[name] : undefined;
            if (!ask)
                no(`${at} has {${holder}}, and the file asks nothing named ${quoted(name)}.`);
            if (!IN_WORDS[ask.kind].includes(field ?? ""))
                no(`${at} has {${holder}}: ${ask.kind === "address" ? "an" : "a"} ${ask.kind} gives ${IN_WORDS[ask.kind].map((f) => (f ? `{${name}.${f}}` : `{${name}}`)).join(", ")} in words.`);
        }
    };
    for (const [at, text] of english)
        holderWrong(at, text);
    const used = new Set([...asksIn(file).map((a) => a.ref.$ask), ...english.flatMap(([at, t]) => placeholders(t, at).map((h) => h.split(".")[0]))]);
    for (const id of Object.keys(asks))
        if (!used.has(id))
            no(`asks.${id} is asked, and no step or text uses its answer.`);
    for (const [tag, t] of Object.entries(file.i18n ?? {})) {
        if (tag.toLowerCase() === "en")
            no("i18n.en: the English is the file's own words, on top.");
        for (const id of Object.keys(t.asks ?? {}))
            if (!asks[id])
                no(`i18n.${tag}.asks.${id} translates a question the file does not ask.`);
        for (const [id, x] of Object.entries(t.settings ?? {})) {
            const setting = settingOf(settings, id);
            if (!setting)
                no(`i18n.${tag}.settings.${id} translates a setting the file does not have.`);
            if (x.pick !== undefined && setting.pick === undefined)
                no(`i18n.${tag}.settings.${id}.pick translates words the English does not have.`);
            for (const [value, o] of Object.entries(x.options ?? {})) {
                const own = setting.options?.find((e) => e.value === value);
                if (!own)
                    no(`i18n.${tag}.settings.${id}.options has ${quoted(value)}, which is none of its options' values.`);
                if (o.hint !== undefined && own.hint === undefined)
                    no(`i18n.${tag}.settings.${id}.options.${value}.hint translates words the English does not have.`);
            }
        }
        const theirs = [...(t.taskName ? [["taskName", t.taskName]] : []), ...headerOf(t.tile), ...verbOf(t.tile), ...Object.entries(t.tile?.texts ?? {}).map(([k, x]) => [`tile.${k}`, x])];
        for (const [at, text] of theirs) {
            const own = english.find(([e]) => e === at);
            if (!own)
                no(`i18n.${tag}.${at.replace(/^tile\.(?=view|detail)/, "tile.texts.")} translates a fixed text the English does not have.`);
            const missing = placeholders(text, at).find((h) => !placeholders(own[1], at).includes(h));
            if (missing)
                no(`i18n.${tag}.${at} has {${missing}}, which the English does not have.`);
        }
    }
    const task = probeTask(file, now);
    const tile = tileOf(file);
    const open = file.tile.detail?.open?.read.source;
    if (open !== undefined && !sources.has(open))
        no(`tile.detail.open.read reads ${open}, a source the steps do not read: an item opens with a read of a source the widget reads.`);
    const acts = file.tile.aside?.act.source;
    if (acts !== undefined && !sources.has(acts))
        no(`tile.aside.act acts on ${acts}, a source the steps do not read: an item is set aside on the source it came from.`);
    const wrong = tileAgainst(tile, task, undefined);
    if (wrong)
        no(`tile: ${wrong}`);
    const off = file.tile.hidden && hiddenWrong(file.tile.hidden, file.tile.view, file.tile.detail);
    if (off)
        no(`tile.${off.replace(/^"hidden"/, "hidden")}`);
    for (const tag of Object.keys(file.i18n ?? {})) {
        const shorter = tag.toLowerCase().split("-").map((_, i, all) => all.slice(0, i + 1).join("-"));
        const tags = Object.keys(file.i18n);
        const chain = shorter.flatMap((s) => {
            const at = tags.find((k) => k.toLowerCase() === s);
            return at ? [file.i18n[at]] : [];
        });
        const texts = chain.flatMap((t) => Object.entries(t.tile?.texts ?? {}));
        if (!texts.length)
            continue;
        const theirs = structuredClone(file.tile);
        for (const [path, text] of texts)
            put(theirs, path, text);
        const wrong = viewWrong(theirs.view, { gallery: true }) ?? (theirs.detail !== undefined ? detailWrong(theirs.detail, theirs.view, { gallery: true, by: "source" })?.replace(/^"detail"/, "detail") : undefined);
        if (wrong)
            no(`i18n.${tag}: tile.${wrong}`);
    }
    for (const form of FORMS) {
        const size = file.size?.[form];
        const misfit = size && wrongPlace(form, { x: 0, y: 0, ...size });
        if (misfit)
            no(`size.${form}: ${misfit}`);
    }
    const sampled = [["sample", file.sample], ...Object.entries(file.i18n ?? {}).flatMap(([tag, t]) => (t.sample ? [[`i18n.${tag}.sample`, t.sample]] : []))];
    for (const [at, sample] of sampled) {
        for (const id of Object.keys(sample))
            if (!file.steps.some((s) => s.id === id))
                no(`${at}.${id} is the output of a step the file does not have.`);
        const empty = emptyIn(resolveView(file.tile.view, { result: { json: { steps: samplesOf(file, now, sample) } }, now, timeZone: "UTC" }), "view");
        if (empty)
            no(`${at} does not fit the tile: it gives no value for tile.${empty}${empty.endsWith("items") ? " (a list of at least one item)" : " of the kind it says"}.`);
    }
    return file;
}
/** The operations as the connection engine lists them (`GET /operations`), as a catalog whose accounts are sources. */
export function catalogBySource(operations) {
    const list = Array.isArray(operations) ? operations : [];
    const listed = (source, id) => list.find((o) => o?.source === source && o?.id === id);
    return {
        listed,
        operation: listed,
        words: (call) => `${listed(call.account, call.operation)?.title ?? call.operation} of ${call.account}`,
    };
}
/**
 * The rules every widget keeps, wherever it comes from: at most `mostReads` reads, and a refresh gap of at least
 * `leastMinutes` for the kind of each source it reads. `widgetAgainst` refuses a widget that breaks one.
 */
export const WIDGET_RULES = { mostReads: 5, leastMinutes: { "signed-in": 15, open: 30 } };
const MINUTE = 60_000;
/** The shortest gap between two of the next thousand refreshes of `rrule` within ten years, in minutes; Infinity when it runs once. */
export function shortestGap(rrule, now) {
    let previous;
    let least = Infinity;
    let count = 0;
    for (const time of scheduleTimes({ rrule, timeZone: "UTC" }, now).after(now)) {
        if (previous !== undefined)
            least = Math.min(least, time - previous);
        previous = time;
        if (++count >= 1000)
            break;
    }
    return least / MINUTE;
}
function readsSourceAs(file, source, catalogue) {
    if (file.any && Object.hasOwn(file.any, source))
        return "signed-in";
    const entry = catalogue?.find((e) => e.id === source);
    if (!entry)
        return undefined;
    if (entry.kind === "open")
        return "open";
    if (entry.kind === "imap")
        return "signed-in";
    const opened = file.tile.detail?.open?.read;
    const ids = [...readsOf(file).filter((s) => s.source === source).map((s) => s.operation), ...(opened?.source === source ? [opened.operation] : [])];
    return ids.length && ids.every((id) => entry.operations.find((o) => o.id === id)?.sends !== undefined) ? "open" : "signed-in";
}
function keepsTheRules(file, now, catalogue) {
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
function inputUnfit(listed, key, value) {
    if (!listed?.input)
        return undefined;
    const schema = schemaAt(listed.input, [key]);
    if (schema === MISSING)
        return `which ${listed.title ?? "its read"} does not take`;
    if (!schema)
        return undefined;
    return unfitInput({ title: listed.title, input: { type: "object", properties: { [key]: schema } } }, { [key]: value })?.replace(/^its input does not fit [^:]*: /, "");
}
/**
 * The file against the operations the connection engine lists now, and with the `catalogue` a source not added yet by
 * its reads' names and effects; then WIDGET_RULES. What a client shows of it, derived; a refusal in words otherwise.
 */
export function widgetAgainst(file, operations, now, catalogue) {
    const no = (why) => {
        throw widgetInvalid(why);
    };
    const listed = Array.isArray(operations) ? operations : [];
    const inFull = new Set(listed.map((o) => o?.source));
    const anySlots = file.any ?? {};
    const matchingFor = (iface) => (catalogue ?? []).filter((e) => e.implements?.includes(iface));
    const slotOps = Object.entries(anySlots).flatMap(([slot, iface]) => INTERFACES[iface].operations.map((o) => ({ source: slot, id: o.id, title: o.title, effect: o.effect, input: o.input, output: o.output })));
    const unlisted = (catalogue ?? []).filter((e) => !inFull.has(e.id))
        .flatMap((e) => e.operations.map((o) => ({ source: e.id, id: o.id, title: o.title, effect: o.effect })));
    const catalog = catalogBySource([...listed, ...unlisted, ...slotOps]);
    for (const step of readsOf(file)) {
        const name = `The step ${quoted(step.id)} reads ${step.operation} of ${step.source}`;
        if (step.source.startsWith("imported."))
            no(`${name}, a source imported on this machine: a widget stands only on the sources that come with Your Canvas.`);
        const found = catalog.listed(step.source, step.operation);
        if (!found)
            no(`${name}, which the connection engine does not have.`);
        if (found.effect !== "read")
            no(`${name}, which is an action: a widget only reads.`);
    }
    for (const [id, s] of Object.entries(file.settings ?? {})) {
        if (!s.from)
            continue;
        const found = catalog.listed(s.from.source, s.from.operation);
        if (!found)
            no(`settings.${id}.from reads ${s.from.operation} of ${s.from.source}, which the connection engine does not have.`);
        if (found.effect !== "read")
            no(`settings.${id}.from reads ${found.title ?? s.from.operation} of ${s.from.source}, an action: a setting's options come from a read.`);
    }
    const task = probeTask(file, now);
    const steps = task.what.steps;
    const wrong = stepsAgainst(task, catalog);
    if (wrong)
        no(wrong);
    const checkCatalog = (cat, label) => {
        const prefix = label ? `${label}: ` : "";
        const w = stepsAgainst(task, cat);
        if (w)
            no(`${prefix}${w}`);
        const inputsWrong = (values) => {
            const resolved = resolveSettings(steps, task.settings && Object.fromEntries(Object.entries(task.settings).map(([id, t]) => [id, { value: values[id] ?? t.value }])));
            for (const [i, step] of resolved.entries()) {
                const read = file.steps[i];
                if (isListStep(step) || !isRead(read))
                    continue;
                const found = cat.listed(read.source, step.operation);
                const given = Object.keys(read.input ?? {}).filter((k) => isObject(read.input[k]) && (Object.hasOwn(read.input[k], "$from") || Object.hasOwn(read.input[k], "$item")));
                const input = Object.fromEntries(Object.entries(step.input).filter(([k]) => !given.includes(k)));
                const schema = found?.input && { ...found.input, required: (found.input.required ?? []).filter((k) => !given.includes(k)) };
                const unfit = unfitInput(found && { ...found, input: schema }, input);
                if (unfit)
                    return `${prefix}steps[${i}]: ${unfit}`;
            }
            return undefined;
        };
        const unfit = inputsWrong({});
        if (unfit)
            no(`${unfit}.`);
        const added = inputsWrong(Object.fromEntries(Object.entries(file.settings ?? {}).map(([id, s]) => [id, (s.default ?? s.sample)])));
        if (added)
            no(`${added}, with the settings at their defaults.`);
        for (const [id, setting] of Object.entries(file.settings ?? {})) {
            const options = (setting.options ?? []).map((o) => o.value);
            const picks = [
                ...(setting.default !== undefined ? [setting.default] : []),
                ...(setting.kind === "choice" ? options : setting.kind === "list" && options.length ? [...options.map((v) => [v]), options.slice(0, setting.max ?? options.length)] : setting.kind === "toggle" ? [true, false] : []),
            ];
            for (const value of picks) {
                const bad = inputsWrong({ [id]: value });
                if (bad)
                    no(`${bad}, with the setting ${quoted(id)} at ${JSON.stringify(value)}.`);
            }
        }
        const tiled = tileAgainst(tileOf(file), task, cat);
        if (tiled)
            no(`${prefix}tile: ${tiled}`);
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
                const iface = anySlots[id];
                const matches = matchingFor(iface);
                const matching = matches.map((e) => e.id);
                const added = matches.some((e) => e.added || inFull.has(e.id));
                const checked = matches.some((e) => inFull.has(e.id)) ? "in full" : "when added";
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
function freeName(base, taken) {
    const name = base.slice(0, 90).trim();
    if (!taken.includes(name))
        return name;
    for (let n = 2;; n++)
        if (!taken.includes(`${name} ${n}`))
            return `${name} ${n}`;
}
function answerWrong(kind, given) {
    if (kind === "address") {
        let url;
        try {
            url = typeof given === "string" && given.length <= 2000 ? new URL(given) : undefined;
        }
        catch {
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
export function widgetTask(file, making, accounts, operations, taken, catalogue) {
    const no = (why) => {
        throw new Invalid(`This widget cannot be made. ${why}`, { code: "widget cannot make", detail: why });
    };
    const asks = file.asks ?? {};
    for (const id of Object.keys(making.answers))
        if (!asks[id])
            no(`It asks nothing named ${quoted(id)}.`);
    for (const [id, ask] of Object.entries(asks)) {
        if (!Object.hasOwn(making.answers, id))
            no(`It needs an answer to ${quoted(ask.label)} (answers.${id}).`);
        const wrong = answerWrong(ask.kind, making.answers[id]);
        if (wrong)
            no(`answers.${id} ${wrong}.`);
    }
    const answers = making.answers;
    const given = making.settings ?? {};
    const settings = file.settings ?? {};
    for (const id of Object.keys(given))
        if (!settingOf(settings, id))
            no(`It has no setting named ${quoted(id)}.`);
    const values = {};
    for (const [id, setting] of Object.entries(settings)) {
        const value = Object.hasOwn(given, id) ? given[id] : setting.default;
        if (value === undefined || (setting.default === undefined && isEmptySetting(value)))
            no(`It needs a value for ${quoted(setting.label)} (settings.${id}).`);
        const wrong = settingValueWrong(setting, value);
        if (wrong)
            no(`settings.${id} ${wrong}.`);
        values[id] = value;
    }
    const listed = Array.isArray(accounts) ? accounts : [];
    const anySlots = file.any ?? {};
    const sources = [...new Set(readsOf(file).map((s) => s.source))];
    for (const source of Object.keys(making.accounts))
        if (!sources.includes(source))
            no(`It reads no ${source}: accounts names only the sources its steps read (${sources.join(", ")}).`);
    const account = (source) => {
        const id = making.accounts[source];
        if (id === undefined)
            no(`It reads ${source}: accounts.${source} names the account to read it with.`);
        const a = listed.find((x) => x?.id === id);
        if (!a)
            no(`accounts.${source}: the connection engine has no account ${quoted(id)}.`);
        const concrete = String(a.entry ?? a.source);
        const meta = catalogue?.find((c) => c.id === concrete);
        const isAny = Object.hasOwn(anySlots, source);
        if (isAny) {
            const iface = anySlots[source];
            const impl = Array.isArray(meta?.implements) ? meta.implements : [];
            if (!impl.includes(iface))
                no(`accounts.${source}: the account ${quoted(id)} is one of ${concrete}, which does not implement ${iface}.`);
        }
        else if (concrete !== source) {
            no(`accounts.${source}: the account ${quoted(id)} is one of ${concrete}, not of ${source}.`);
        }
        const secret = Array.isArray(a.secret) ? a.secret.filter((k) => typeof k === "string") : [];
        const given = settingsWith(file, answers, source);
        const shown = Object.fromEntries(Object.entries(given).filter(([k]) => !secret.includes(k)));
        const entry = a.entry === source && a.source !== source;
        const connectionSettings = (meta?.kind === "imap" || a.kind === "imap") && Object.keys(given).length === 0;
        if (!entry && !connectionSettings && (secret.some((k) => !Object.hasOwn(given, k)) || canonical(a.settings ?? {}) !== canonical(shown))) {
            no(`accounts.${source}: the account's settings are not the ones the answers give; add a connection with those settings first.`);
        }
        return { id: a.id, name: a.name, source: concrete };
    };
    const chosen = Object.fromEntries(sources.map((s) => [s, account(s)]));
    const catalog = catalogBySource(operations);
    const asTask = Object.fromEntries(Object.entries(values).map(([id, value]) => [id, { value }]));
    for (const [i, step] of resolveSettings(file.steps, asTask).entries()) {
        if (!isRead(step) || !step.input)
            continue;
        const own = file.steps[i];
        const concreteSource = chosen[own.source].source;
        const changed = Object.keys(step.input).filter((k) => canonical(step.input[k]) !== canonical(own.input[k]));
        for (const key of changed) {
            const unfit = inputUnfit(catalog.listed(concreteSource, step.operation), key, step.input[key]);
            if (unfit)
                no(`A setting does not fit steps[${i}].input.${key}: ${unfit}.`);
        }
        if (own.each) {
            const texts = values[own.each.$setting];
            for (const text of (Array.isArray(texts) ? texts : []).slice(0, own.each.limit)) {
                for (const key of Object.keys(own.input ?? {}).filter((k) => isObject(own.input[k]) && Object.hasOwn(own.input[k], "$item"))) {
                    const unfit = inputUnfit(catalog.listed(concreteSource, step.operation), key, text);
                    if (unfit)
                        no(`${JSON.stringify(text)} does not fit steps[${i}].input.${key}: ${unfit}.`);
                }
            }
        }
    }
    const words = wordsIn(file, making.lang);
    const filled = (text, at = "") => text.replace(PLACEHOLDER, (m, name, field) => {
        if (name === "n" && field === undefined && at.endsWith(".more"))
            return m;
        if (name === "account")
            return chosen[field].name;
        if (!Object.hasOwn(asks, name) && settingOf(settings, name))
            return m;
        return String(answerValue(asks[name].kind, answers[name], field) ?? "");
    });
    const { detail, aside, label: _l, sub: _s, foot: _f, ...rest } = structuredClone(file.tile);
    const tile = { ...rest, ...(detail ? { detail } : {}) };
    for (const [path, english] of textsOfTile(file.tile)) {
        const most = /\.header$/.test(path) ? 30 : /\.(more|empty|than|text)$/.test(path) ? 60 : 200;
        const own = words.text(path, english);
        const text = filled(own, path).slice(0, most);
        put(tile, path, text.trim() === "" ? own.slice(0, most) : text);
    }
    const read = detail?.open?.read;
    if (read)
        tile.detail.open.read = onAccount(read, (source) => chosen[source].id);
    if (aside)
        tile.aside = { verb: words.aside(aside.verb).slice(0, VERB), act: onAccount(aside.act, (source) => chosen[source].id), back: aside.back };
    const header = Object.fromEntries(headerOf(file.tile).map(([at, english]) => {
        const part = at.slice("tile.".length);
        return [part, filled(words.header(part, english)).slice(0, HEADER[part]).trim()];
    }).filter(([, text]) => text !== ""));
    const steps = stepsWith(file, (source) => chosen[source].id);
    return {
        task: {
            name: freeName(filled(words.taskName), taken), kind: "fixed run", accounts: [...new Set(steps.flatMap((s) => (isListStep(s) ? [] : [s.account])))],
            when: { rrule: file.when.rrule, timeZone: making.timeZone }, what: { steps },
            ...(file.settings ? { settings: taskSettings(file, values, (source) => chosen[source].id, words) } : {}),
        },
        tile: { ...header, ...tile },
        look: file.look,
        size: file.size,
    };
}
function put(into, path, value) {
    const keys = path.split(".");
    let node = into;
    for (const [i, key] of keys.slice(0, -1).entries())
        node = node[key] !== null && typeof node[key] === "object" ? node[key] : (node[key] = /^\d+$/.test(keys[i + 1]) ? [] : {});
    node[keys.at(-1)] = value;
}
function conditionTextsAt(c, at) {
    if (Array.isArray(c))
        return c.flatMap((x, i) => conditionTextsAt(x, `${at}[${i}]`));
    for (const k of ["all", "any"])
        if (c[k])
            return c[k].flatMap((x, i) => conditionTextsAt(x, `${at}.${k}[${i}]`));
    if (c.not)
        return conditionTextsAt(c.not, `${at}.not`);
    const list = (k) => (Array.isArray(c[k]) ? c[k] : []).flatMap((v, i) => (typeof v === "string" ? [[`${at}.${k}[${i}]`, v]] : []));
    return ["equals", "contains", "matches"].flatMap((k) => (typeof c[k] === "string" ? [[`${at}.${k}`, c[k]]] : []))
        .concat(list("contains"), list("in"));
}
/** Every literal text a file holds that a person wrote or a site gave, by where it is: what leaves the machine. */
export function literalTexts(file) {
    const out = [];
    const add = (at, v) => {
        if (typeof v === "string")
            out.push({ at, text: v });
        else if (Array.isArray(v))
            v.forEach((x, i) => add(`${at}[${i}]`, x));
        else if (isObject(v) && !isAsk(v) && !Object.hasOwn(v, "$from") && !Object.hasOwn(v, "$setting") && !Object.hasOwn(v, "$item")) {
            for (const [k, x] of Object.entries(v))
                if (!(k === "setting" && /\.\$query\[\d+\]$/.test(at)))
                    add(`${at}.${k}`, x);
        }
    };
    add("name", file.name);
    add("line", file.line);
    add("taskName", file.taskName);
    for (const [id, ask] of Object.entries(file.asks ?? {}))
        add(`asks.${id}.label`, ask.label);
    for (const [id, s] of Object.entries(file.settings ?? {}))
        for (const key of ["label", "pick", "options", "default", "sample"])
            if (s[key] !== undefined)
                add(`settings.${id}.${key}`, s[key]);
    for (const [id, s] of Object.entries(file.settings ?? {}))
        if (s.from?.input)
            add(`settings.${id}.from.input`, s.from.input);
    file.steps.forEach((s, i) => isRead(s) && add(`steps[${i}].input`, s.input ?? {}));
    for (const [at, text] of [...headerOf(file.tile), ...verbOf(file.tile)])
        add(at, text);
    for (const [at, text] of textsOfTile(file.tile))
        add(`tile.${at}`, text);
    for (const [tree, where] of [[file.tile.view, "tile.view"], [file.tile.detail?.view, "tile.detail.view"], [file.tile.detail?.open?.view, "tile.detail.open.view"]]) {
        if (tree)
            for (const { block, at } of blocksIn(tree, where))
                if (typeof block.slot === "string")
                    add(`${at}.slot`, block.slot);
    }
    const conditions = (v, where) => {
        if (Array.isArray(v))
            return v.forEach((x, i) => conditions(x, `${where}[${i}]`));
        if (!isObject(v))
            return;
        if (isObject(v.cases) && Array.isArray(v.cases.when))
            v.cases.when.forEach((c, i) => conditionTextsAt(c.is, `${where}.cases.when[${i}].is`).forEach(([a, t]) => add(a, t)));
        if (isObject(v.count) && v.count.where)
            conditionTextsAt(v.count.where, `${where}.count.where`).forEach(([a, t]) => add(a, t));
        if (isObject(v.when) && v.when.is)
            conditionTextsAt(v.when.is, `${where}.when.is`).forEach(([a, t]) => add(a, t));
        if (isObject(v.tone))
            for (const [name, c] of Object.entries(v.tone))
                conditionTextsAt(c, `${where}.tone.${name}`).forEach(([a, t]) => add(a, t));
        for (const [k, x] of Object.entries(v))
            if (!["cases", "count", "tone"].includes(k) && !(k === "when" && isObject(x) && "is" in x))
                conditions(x, `${where}.${k}`);
    };
    conditions(file.tile.view, "tile.view");
    if (file.tile.detail?.view)
        conditions(file.tile.detail.view, "tile.detail.view");
    if (file.tile.detail?.open) {
        conditions(file.tile.detail.open.view, "tile.detail.open.view");
        add("tile.detail.open.read.input", Object.fromEntries(Object.entries(file.tile.detail.open.read.input ?? {}).filter(([, v]) => !(isObject(v) && Object.hasOwn(v, "$item")))));
    }
    if (file.tile.aside)
        add("tile.aside.act.input", Object.fromEntries(Object.entries(file.tile.aside.act.input ?? {}).filter(([, v]) => !(isObject(v) && Object.hasOwn(v, "$item")))));
    file.steps.forEach((s, i) => {
        if (isRead(s))
            return;
        s.list.from.forEach((l, j) => Object.entries(l.tag ?? {}).forEach(([k, text]) => add(`steps[${i}].list.from[${j}].tag.${k}`, text)));
        if (s.list.where)
            conditionTextsAt(s.list.where, `steps[${i}].list.where`).forEach(([at, text]) => add(at, text));
    });
    for (const [tag, t] of Object.entries(file.i18n ?? {})) {
        for (const key of ["name", "line", "taskName"])
            if (t[key])
                add(`i18n.${tag}.${key}`, t[key]);
        for (const [id, a] of Object.entries(t.asks ?? {}))
            add(`i18n.${tag}.asks.${id}.label`, a.label);
        for (const [id, x] of Object.entries(t.settings ?? {}))
            add(`i18n.${tag}.settings.${id}`, x);
        for (const [at, text] of [...headerOf(t.tile), ...verbOf(t.tile)])
            add(`i18n.${tag}.${at}`, text);
        for (const [at, text] of Object.entries(t.tile?.texts ?? {}))
            add(`i18n.${tag}.tile.texts.${at}`, text);
    }
    return out;
}
