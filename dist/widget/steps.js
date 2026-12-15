import { Ajv } from "ajv";
import { compileSchema } from "../format/schema.js";
import { looseCanonical as canonical } from "./values.js";
export { chosen, listed, MAX_GROUPS } from "./lists.js";
import { carryOf, isEachSetting, isListStep, MAX_ACTIONS, referencesIn, timesOf } from "./tasks.js";
import { probeSettings, resolveSettings } from "./settings.js";
function originsOf(steps, id, path) {
    const from = steps.get(id);
    if (!isListStep(from))
        return [{ step: from, path: from.each ? path.replace(/^(\[\]\.)?output(\.|(?=\[)|$)/, "") : path }];
    const whole = from.list.group !== undefined || !/^items(?=$|[.[])/.test(path) || (from.list.ai !== undefined && /^items(\[\])?\.ai(?=$|[.[])/.test(path));
    return from.list.from.flatMap((list) => originsOf(steps, list.$from, whole ? `${list.items}[]` : path.replace(/^items(?=$|[.[])/, list.items)));
}
/** The task's flows, each once, in the order of its steps; none for an agent run. A list step is traced to every account it took from. */
export function flowsOf(task) {
    if (!("steps" in task.what))
        return [];
    const steps = new Map(task.what.steps.map((s) => [s.id, s]));
    const flows = new Map();
    for (const step of task.what.steps) {
        if (isListStep(step))
            continue;
        for (const { at: input, ref } of referencesIn(step.input)) {
            if ("$item" in ref && isEachSetting(step.each))
                continue;
            const each = step.each;
            const [id, path] = "$item" in ref ? [each.$from, `${each.items}[].${ref.$item}`] : [ref.$from, ref.path];
            for (const origin of originsOf(steps, id, path)) {
                if (origin.step.account === step.account)
                    continue;
                const flow = { from: { account: origin.step.account, operation: origin.step.operation, path: origin.path }, to: { account: step.account, operation: step.operation, input } };
                flows.set(canonical(flow), flow);
            }
        }
    }
    return [...flows.values()];
}
/** Whether two lists of flows are the same, in any order. */
export const sameFlows = (a, b) => canonical(a.map(canonical).sort()) === canonical(b.map(canonical).sort());
export function catalogFrom(accounts, operations) {
    const list = (value) => (Array.isArray(value) ? value : []);
    const accountOf = (id) => list(accounts).find((a) => a?.id === id);
    const operation = (account, id) => {
        const a = accountOf(account);
        if (a?.source === undefined)
            return undefined;
        const found = list(operations).find((o) => (o?.source === a.source || (typeof a.entry === "string" && o?.source === a.entry)) && o?.id === id);
        return a.kind === "open" && found?.sends === undefined ? undefined : found;
    };
    return {
        operation,
        words(call) {
            const title = operation(call.account, call.operation)?.title;
            const name = accountOf(call.account)?.name;
            return `${typeof title === "string" ? title : call.operation} on ${typeof name === "string" ? name : call.account}`;
        },
    };
}
/** No such field in the schema: it says which fields there are, and this is not one. */
export const MISSING = Symbol("missing");
/** The schema of the value at a dotted path; undefined where the schema does not say, MISSING where it says there is none. */
export function schemaAt(schema, path) {
    let node = schema;
    for (const key of path) {
        if (node === undefined || node === null || typeof node !== "object")
            return undefined;
        if (key === "[]")
            node = node.items;
        else if (node.properties && Object.hasOwn(node.properties, key))
            node = node.properties[key];
        else if (node.properties && node.additionalProperties === false)
            return MISSING;
        else
            return node.type === "array" ? MISSING : undefined;
    }
    return node;
}
const inputPath = (at) => at.replace(/\[\d+\]/g, ".[]").split(".").filter(Boolean);
/** The JSON types a schema says, a number and an integer each the other too: a test of a number takes either. */
export const types = (schema) => {
    const type = schema?.type;
    if (type === undefined)
        return undefined;
    const all = new Set(Array.isArray(type) ? type : [type]);
    if (all.has("number") || all.has("integer"))
        all.add("integer").add("number");
    return all;
};
function fits(given, wanted) {
    const a = types(given);
    const b = types(wanted);
    if (!a || !b)
        return true;
    return [...a].some((t) => b.has(t) || (t === "integer" && b.has("number")));
}
function listSchemaAt(schema, path) {
    let node = schema;
    const each = node?.type === "array";
    const outer = [];
    const into = () => {
        while (node && node.type === "array")
            node = node.items;
        if (node && typeof node === "object")
            outer.push(node);
    };
    for (const key of path.split(".")) {
        into();
        const next = schemaAt(node, [key]);
        if (next === MISSING)
            return MISSING;
        node = next;
    }
    if (node === undefined)
        return { item: undefined, outer };
    if (each && node.type === "object")
        return { item: node, outer };
    if (node.type !== undefined && node.type !== "array")
        return "no list";
    return { item: node.items, outer };
}
/**
 * What is wrong with a condition (or a list, all of them) on the items of a list of this schema, in words that follow
 * `at`; undefined when it fits or nothing is known.
 */
export function conditionUnfit(item, condition, at) {
    if (item === undefined)
        return undefined;
    const walk = (c, here) => {
        if (Array.isArray(c)) {
            for (const [i, one] of c.entries()) {
                const wrong = walk(one, `${here}[${i}]`);
                if (wrong)
                    return wrong;
            }
            return undefined;
        }
        if (c.all)
            return walk(c.all, `${here}.all`);
        if (c.any)
            return walk(c.any, `${here}.any`);
        if (c.not)
            return walk(c.not, `${here}.not`);
        const schema = c.field === undefined ? item : schemaAt(item, c.field.split("."));
        if (schema === MISSING)
            return `${here} tests "${c.field}", which the items do not have.`;
        const has = types(schema);
        if (!schema || !has)
            return undefined;
        const name = c.field === undefined ? "the value" : `"${c.field}"`;
        const test = ["above", "below", "after", "before", "day", "weekday", "contains", "matches"].find((t) => c[t] !== undefined);
        const is = [...has].filter((t) => t !== "integer").join(" or ");
        if ((test === "above" || test === "below") && !has.has("number"))
            return `${here} tests ${name} with "${test}", and it is ${is}, not a number.`;
        if ((test === "after" || test === "before" || test === "day" || test === "weekday") && !(schema.format === "date-time" || schema.format === "date" || has.has("number"))) {
            return `${here} tests ${name} with "${test}", and it is no time: only a field the read gives as a date.`;
        }
        if ((test === "contains" || test === "matches") && !has.has("string") && !has.has("array"))
            return `${here} tests ${name} with "${test}", and it is ${is}, not a text.`;
        return undefined;
    };
    return walk(condition, at);
}
function outputSchemas(steps, catalog) {
    const made = new Map();
    const byId = new Map(steps.map((s) => [s.id, s]));
    const output = (step) => {
        if (!isListStep(step)) {
            const got = catalog.operation(step.account, step.operation)?.output;
            if (!step.each)
                return got;
            const item = isEachSetting(step.each) ? { type: "string" } : { type: ["string", "number"] };
            return { type: "array", items: { type: "object", properties: { item, output: got ?? {} }, required: ["item", "output"], additionalProperties: false } };
        }
        if (made.has(step.id))
            return made.get(step.id).output;
        const lists = step.list.from.map((list) => {
            const got = listSchemaAt(output(byId.get(list.$from)), list.items);
            return typeof got === "object" && got.item?.type === "object" ? { list, ...got, item: got.item } : undefined;
        });
        let item;
        if (lists.every((l) => l !== undefined)) {
            const properties = {};
            for (const l of lists) {
                for (const { field, as } of (l.list.carry ?? []).map(carryOf)) {
                    const from = [...l.outer].reverse().find((o) => o.properties && Object.hasOwn(o.properties, field));
                    if (from && !Object.hasOwn(properties, as))
                        properties[as] = from.properties[field];
                }
            }
            for (const l of lists)
                Object.assign(properties, l.item.properties ?? {});
            for (const l of lists)
                for (const field of Object.keys(l.list.tag ?? {}))
                    properties[field] = { type: "string" };
            item = { type: "object", properties, ...(lists.every((l) => l.item.additionalProperties === false) ? { additionalProperties: false } : {}) };
        }
        const { group, totals } = step.list;
        const field = (path) => {
            const got = item && schemaAt(item, path.split("."));
            return got === MISSING ? undefined : got;
        };
        const totalSchemas = Object.fromEntries(Object.entries(totals ?? {}).map(([name, total]) => {
            const [kind, path] = Object.entries(total)[0];
            return [name, kind === "count" ? { type: "integer" } : (kind === "min" || kind === "max") && field(path) ? { ...field(path), type: [types(field(path))?.has("number") ? "number" : "string", "null"] } : { type: ["number", "null"] }];
        }));
        const key = group?.per === "day" ? { type: "string", format: "date" } : group ? field(group.by) ?? {} : undefined;
        const ai = step.list.ai && !group ? { ai: aiSchema(step.list.ai.gives) } : undefined;
        const withAi = item && ai ? { ...item, properties: { ...item.properties, ...ai } } : !item && ai ? { type: "object", properties: ai } : item;
        const shown = group ? { type: "object", properties: { key, ...totalSchemas }, required: ["key", ...Object.keys(totalSchemas)], additionalProperties: false } : withAi;
        const schema = {
            type: "object", properties: { items: { type: "array", ...(shown ? { items: shown } : {}) }, ...(totals && !group ? { totals: { type: "object", properties: totalSchemas, additionalProperties: false } } : {}) },
            required: ["items"], additionalProperties: false,
        };
        made.set(step.id, { output: schema, kept: item });
        return schema;
    };
    const kept = (step) => {
        output(step);
        return made.get(step.id).kept;
    };
    return { output, kept };
}
/** The schema of what an AI step gives an item, null until it has one. */
export function aiSchema(gives) {
    if ("label" in gives && "text" in gives) {
        return { type: ["object", "null"], properties: { label: { type: "string", enum: [...gives.label] }, text: { type: "string", maxLength: gives.text } }, required: ["label", "text"], additionalProperties: false };
    }
    if ("text" in gives)
        return { type: ["string", "null"], maxLength: gives.text };
    if ("label" in gives)
        return { type: ["string", "null"], enum: [...gives.label, null] };
    return { type: ["number", "null"], minimum: gives.number[0], maximum: gives.number[1] };
}
const SETTING_ITEM = { type: "object", properties: { value: { type: "string" } }, required: ["value"], additionalProperties: false };
/** A step in words: a read's or action's title on its account, or a list step by its id. */
export const stepWords = (catalog, step) => (isListStep(step) ? `the list step ${JSON.stringify(step.id)}` : catalog.words(step));
function listAgainst(step, steps, { output, kept }, catalog) {
    const name = JSON.stringify(step.id);
    for (const list of step.list.from) {
        const from = steps.get(list.$from);
        const got = listSchemaAt(output(from), list.items);
        if (got === MISSING || got === "no list")
            return `The list step ${name} takes the list at "${list.items}" of the step ${JSON.stringify(from.id)}, which ${stepWords(catalog, from)} does not give as a list.`;
        for (const { field, as } of (list.carry ?? []).map(carryOf)) {
            const known = got.outer.filter((o) => o.properties);
            if (known.length === got.outer.length && known.length > 0 && !known.some((o) => Object.hasOwn(o.properties, field) || o.additionalProperties !== false)) {
                return `The list step ${name} carries "${field}" onto the items of "${list.items}", and no item around them has it.`;
            }
            if (as !== field && got.item?.properties && Object.hasOwn(got.item.properties, as))
                return `The list step ${name} carries "${field}" as "${as}" onto the items of the step ${JSON.stringify(from.id)}, which have "${as}" already: carry it as another field.`;
        }
        for (const field of Object.keys(list.tag ?? {})) {
            if (got.item?.properties && Object.hasOwn(got.item.properties, field))
                return `The list step ${name} tags the items of the step ${JSON.stringify(from.id)} with "${field}", which they have already: name the tag another field, such as source.`;
        }
    }
    const item = kept(step);
    const wrong = step.list.where && conditionUnfit(item, step.list.where, `The list step ${name}'s where`);
    if (wrong)
        return wrong;
    const { group, totals, orderBy } = step.list;
    const fieldOf = (path) => (item ? schemaAt(item, path.split(".")) : undefined);
    const isTime = (schema) => schema?.format === "date-time" || schema?.format === "date";
    if (group) {
        const by = fieldOf(group.by);
        if (by === MISSING)
            return `The list step ${name} groups by "${group.by}", which the items do not have.`;
        if (group.per === "day" && by && types(by) && !isTime(by) && !types(by).has("number"))
            return `The list step ${name} groups "${group.by}" per day, and it is no time: only a field the read gives as a date.`;
    }
    for (const [total, given] of Object.entries(totals ?? {})) {
        const [kind, path] = Object.entries(given)[0];
        if (kind === "count")
            continue;
        const schema = fieldOf(path);
        if (schema === MISSING)
            return `The list step ${name}'s total ${JSON.stringify(total)} takes the ${kind} of "${path}", which the items do not have.`;
        const has = types(schema);
        if (!has)
            continue;
        if ((kind === "sum" || kind === "average") && !has.has("number"))
            return `The list step ${name}'s total ${JSON.stringify(total)} takes the ${kind} of "${path}", which is ${[...has].filter((t) => t !== "integer").join(" or ")}, not a number.`;
        if (!has.has("number") && !isTime(schema))
            return `The list step ${name}'s total ${JSON.stringify(total)} takes the ${kind} of "${path}", which is neither a number nor a time.`;
    }
    const ai = step.list.ai;
    if (ai && item) {
        if (fieldOf(ai.id) === MISSING)
            return `The list step ${name}'s ai names its items by "${ai.id}", which they do not have.`;
        const idTypes = types(fieldOf(ai.id));
        if (idTypes && !idTypes.has("string") && !idTypes.has("number"))
            return `The list step ${name}'s ai names its items by "${ai.id}", which is no text or number.`;
        const watch = (ai.watch ?? []).find((f) => fieldOf(f) === MISSING);
        if (watch !== undefined)
            return `The list step ${name}'s ai watches "${watch}", which the items do not have.`;
    }
    const shown = output(step)?.properties.items.items;
    if (orderBy && shown && schemaAt(shown, orderBy.field.split(".")) === MISSING) {
        return `The list step ${name} orders by "${orderBy.field}", which ${group ? `its groups do not have: they have "key"${Object.keys(totals ?? {}).map((t) => `, "${t}"`).join("")}` : "the items do not have"}.`;
    }
    return undefined;
}
/**
 * Checks the task's steps against the connection engine's operations, when the list is at hand, its actions within
 * `MAX_ACTIONS` a run. The words of what is wrong; undefined when nothing is, or nothing is known.
 */
export function stepsAgainst(given, catalog) {
    if (!("steps" in given.what))
        return undefined;
    const task = { ...given, what: { ...given.what, steps: resolveSettings(given.what.steps, probeSettings(given.settings)) } };
    const counted = resolveSettings(given.what.steps, given.settings);
    const steps = new Map(task.what.steps.map((s) => [s.id, s]));
    const schemas = outputSchemas(task.what.steps, catalog);
    const { output } = schemas;
    let actions = 0;
    for (const step of task.what.steps) {
        if (isListStep(step)) {
            const wrong = listAgainst(step, steps, schemas, catalog);
            if (wrong)
                return wrong;
            continue;
        }
        const listed = catalog.operation(step.account, step.operation);
        if (listed?.effect === "action")
            actions += timesOf(counted.find((s) => s.id === step.id));
        const name = JSON.stringify(step.id);
        let item;
        if (step.each && isEachSetting(step.each))
            item = SETTING_ITEM;
        else if (step.each) {
            const from = steps.get(step.each.$from);
            const list = schemaAt(output(from), step.each.items.split("."));
            if (list === MISSING || (list && list.type !== undefined && list.type !== "array")) {
                return `The step ${name} runs for each item at "${step.each.items}" of the step ${JSON.stringify(from.id)}, which ${stepWords(catalog, from)} does not give as a list.`;
            }
            item = list?.items;
        }
        for (const { at: where, ref } of referencesIn(step.input)) {
            const wanted = schemaAt(listed?.input, inputPath(where));
            if (wanted === MISSING)
                return `The step ${name} puts a value at "${where}", which ${catalog.words(step)} does not take.`;
            if ("$item" in ref && isEachSetting(step.each)) {
                if (!fits(SETTING_ITEM.properties.value, wanted))
                    return `The step ${name} puts a text of the list setting ${JSON.stringify(step.each.$setting)} at "${where}", which ${catalog.words(step)} takes as another type.`;
                continue;
            }
            const [from, path, schema] = "$item" in ref
                ? [steps.get(step.each.$from), `${step.each.items}[].${ref.$item}`, schemaAt(item, ref.$item.split("."))]
                : [steps.get(ref.$from), ref.path, schemaAt(output(steps.get(ref.$from)), ref.path.split("."))];
            if (schema === MISSING)
                return `The step ${name} takes "${path}" of the step ${JSON.stringify(from.id)}, which ${stepWords(catalog, from)} does not give.`;
            if (!fits(schema, wanted))
                return `The step ${name} puts "${path}" of the step ${JSON.stringify(from.id)} at "${where}", which ${catalog.words(step)} takes as another type.`;
        }
    }
    for (const [id, s] of Object.entries(given.settings ?? {})) {
        if (!s.from)
            continue;
        const wrong = optionsReadWrong(s.from, catalog.operation(s.from.account, s.from.operation), `settings.${id}.from`, catalog.words(s.from));
        if (wrong)
            return wrong;
    }
    if (actions > MAX_ACTIONS)
        return `Its steps may ask for ${actions} actions in one run, each waiting for your approval, and a run asks for at most ${MAX_ACTIONS}: lower a limit of "each".`;
    return undefined;
}
/**
 * What is wrong with a setting's read of its options (`at`, `settings.list.from`) against the read as the engine lists
 * it (`words` names it): a read, its input fits, its output gives a list at `items` whose items give `value`, `label`
 * and `hint`, the value a text or a number. Undefined when it fits or nothing is known of the read.
 */
export function optionsReadWrong(from, listed, at, words) {
    if (!listed)
        return undefined;
    if (listed.effect === "action")
        return `${at} reads ${words}, an action: a setting's options come from a read.`;
    const unfit = unfitInput(listed, from.input ?? {});
    if (unfit)
        return `${at}: ${unfit}.`;
    const list = schemaAt(listed.output, from.items.split("."));
    if (list === MISSING)
        return `${at}.items is ${JSON.stringify(from.items)}, which ${words} does not give.`;
    if (list?.type !== undefined && !types(list).has("array"))
        return `${at}.items is ${JSON.stringify(from.items)}, which ${words} does not give as a list.`;
    for (const k of ["value", "label", "hint"]) {
        const path = from[k];
        if (path === undefined)
            continue;
        const field = schemaAt(list?.items, path.split("."));
        if (field === MISSING)
            return `${at}.${k} takes ${JSON.stringify(path)} of each item, which the list does not give.`;
        const kinds = types(field);
        if (kinds && ![...kinds].some((t) => ["string", "number", "integer"].includes(t)))
            return `${at}.${k} takes ${JSON.stringify(path)} of each item, which is not a text or a number.`;
    }
    return undefined;
}
/** The schema of a step's output, as `stepsAgainst` reads it: for a tile's check of a reference into a list step. */
export const outputSchemaOf = (task, step, catalog) => outputSchemas("steps" in task.what ? task.what.steps : [step], catalog).output(step);
/** An MCP server's tool may say its schema is draft-07; every other is JSON Schema 2020-12, as a source's (compileSchema). */
const DRAFT_07 = /^https?:\/\/json-schema\.org\/draft-07\/schema#?$/;
const draft07 = new Ajv({ strict: false, logger: false });
const compiled = new Map();
/** Why the input does not fit the operation's input schema, in words without the input; undefined when it fits. */
export function unfitInput(listed, input) {
    if (!listed?.input)
        return undefined;
    const key = canonical(listed.input);
    if (!compiled.has(key)) {
        try {
            compiled.set(key, DRAFT_07.test(String(listed.input.$schema)) ? draft07.compile(listed.input) : compileSchema(listed.input));
        }
        catch (error) {
            compiled.set(key, error.message);
        }
    }
    const validate = compiled.get(key);
    if (typeof validate === "string")
        return `the input schema of ${listed.title ?? "the operation"} cannot be read: ${validate}`;
    if (validate(input))
        return undefined;
    const error = validate.errors[0];
    return `its input does not fit ${listed.title ?? "the operation"}: ${error.instancePath ? `${error.instancePath.slice(1).replaceAll("/", ".")} ` : ""}${error.message}`;
}
