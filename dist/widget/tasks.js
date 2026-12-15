import { Ajv } from "ajv";
import { Plain, taskInvalid } from "./errors.js";
import { checkSchedule } from "./rrule.js";
import { conditionWrong as shapeWrong } from "./values.js";
import { probeSettings, resolveSettings, settingRefsWrong, settingsWrong } from "./settings.js";
import taskSchema from "../../contracts/task.schema.json" with { type: "json" };
export const TASK_SCHEMA = taskSchema;
export const isEachSetting = (each) => Object.hasOwn(each, "$setting");
/** A name a list step gives a field: a tag's, or a carry's as. */
export const FIELD_NAME = /^[A-Za-z][A-Za-z0-9_]{0,29}$/;
/** A carry as { field, as }: a name alone keeps its own name. */
export const carryOf = (carry) => (typeof carry === "string" ? { field: carry, as: carry } : carry);
/** The most characters the AI's words for one item have, and its words for all the items of one run (`most` times them). */
export const MOST_TEXT = 1000;
export const MOST_TEXTS = 12_000;
export const isListStep = (step) => Object.hasOwn(step, "list");
/** The task's list step with AI, if it has one. */
export const aiStepOf = (task) => "steps" in task.what ? task.what.steps.find((s) => isListStep(s) && s.list.ai !== undefined) : undefined;
/** Whether a run of the task may use the person's assistant: one question, an agent run, or a fixed run with an AI step. */
export const usesAI = (task) => task.kind !== "fixed run" || aiStepOf(task) !== undefined;
/** The most steps a task has, and items an `each` runs for: the task schema's numbers. */
export const MAX_STEPS = TASK_SCHEMA.definitions.steps.maxItems;
export const MAX_EACH = TASK_SCHEMA.definitions.eachFrom.properties.limit.maximum;
/** The most reads and actions a run asks the connection engine for, its steps' items counted; of them the most actions. */
export const MAX_CALLS = 30;
export const MAX_ACTIONS = 5;
/** Names a task cannot have: they are the names of task proposals' runs by hand. */
export const PROPOSAL_NAME = /^task proposal \d+$/;
/** Nor these: the names of conversations' runs. */
export const CONVERSATION_NAME = /^conversation \d+$/;
/** Nor these: the names of tries of a task's settings (task.try), `try of` and the task's name as JSON. */
export const TRY_NAME = /^try of ".*"$/;
const ajv = new Ajv({ strict: false, useDefaults: true, verbose: true });
// Compiled on first use, not on import: a page that forbids eval (the client's) imports this module.
let validator;
const where = (pointer) => pointer.split("/").slice(1).map((p) => p.replaceAll("~1", "/").replaceAll("~0", "~"))
    .reduce((path, part) => (/^\d+$/.test(part) ? `${path}[${part}]` : path ? `${path}.${part}` : part), "");
function plain(error) {
    const at = where(error.instancePath);
    const subject = at || "The task";
    const p = error.params;
    switch (error.keyword) {
        case "required": {
            const why = error.schemaPath.endsWith("/then/required") ? error.parentSchema?.description : undefined;
            return `${subject} needs "${p.missingProperty}"${why ? `, ${why}` : ""}.`;
        }
        case "additionalProperties": return `${at ? at : "The task"} has "${p.additionalProperty}", which ${at ? "it" : "a task"} does not have.`;
        case "enum": return `${subject} must be one of: ${p.allowedValues.map((v) => JSON.stringify(v)).join(", ")}.`;
        case "const": return `${subject} must be ${JSON.stringify(p.allowedValue)}${error.parentSchema?.description ? `: ${error.parentSchema.description}` : ""}.`;
        case "type": return `${subject} must be ${/^[aeiou]/.test(p.type) ? "an" : "a"} ${p.type}.`;
        case "minItems": return `${subject} must hold at least ${p.limit} item${p.limit === 1 ? "" : "s"}.`;
        case "maxItems": return `${subject} must hold at most ${p.limit} item${p.limit === 1 ? "" : "s"}.`;
        case "uniqueItems": return `${subject} holds the same item twice.`;
        case "minLength": return `${subject} must not be empty.`;
        case "maxLength": return `${subject} must be at most ${p.limit} characters.`;
        case "minimum": return `${subject} must be at least ${p.limit}.`;
        case "maximum": return `${subject} must be at most ${p.limit}${error.parentSchema?.description ? `, ${error.parentSchema.description}` : ""}.`;
        case "pattern": return `${subject} must not start or end with a space.`;
        case "not": return `${subject} must be left out${error.parentSchema?.description ? `: ${error.parentSchema.description}` : ""}.`;
        case "oneOf":
        case "minProperties":
        case "maxProperties":
            return `${subject} must be ${error.parentSchema?.description ?? "as the task schema describes"}.`;
        default: return `${subject} ${error.message}.`;
    }
}
function firstError(errors) {
    const oneOf = errors.find((e) => e.keyword === "oneOf");
    return oneOf && errors[0].instancePath.startsWith(oneOf.instancePath) ? oneOf : errors.find((e) => e.keyword !== "if") ?? errors[0];
}
/** The task `given` as a copy with its defaults filled in, or a refusal saying what is wrong; `now` for its schedule. */
export function parseTask(given, now) {
    const data = structuredClone(given);
    const settings = data?.settings;
    const steps = data?.what?.steps;
    const check = data?.check;
    const wrongSetting = settingsWrong(settings, "settings")
        ?? (Array.isArray(steps) ? settingRefsWrong(steps, settings, "what.steps") : undefined)
        ?? (/"\$(setting|query)"/.test(JSON.stringify(check ?? null)) ? "check takes a setting, and a setting goes only into a step: the check beforehand reads as it is." : undefined);
    if (wrongSetting)
        throw taskInvalid(wrongSetting);
    const probe = probeSettings(settings);
    const condition = conditionsWrong(Array.isArray(steps) ? resolveSettings(steps, probe) : steps);
    if (condition)
        throw taskInvalid(condition);
    const validate = (validator ??= ajv.compile(TASK_SCHEMA));
    if (!validate(data))
        throw taskInvalid(plain(firstError(validate.errors)));
    const task = data;
    if (PROPOSAL_NAME.test(task.name))
        throw taskInvalid(`The name ${JSON.stringify(task.name)} is how the engine names the runs of a task proposal.`);
    if (CONVERSATION_NAME.test(task.name))
        throw taskInvalid(`The name ${JSON.stringify(task.name)} is how the engine names the runs of a conversation.`);
    if (TRY_NAME.test(task.name))
        throw taskInvalid(`The name ${JSON.stringify(task.name)} is how the engine names a try of a task's settings.`);
    const ais = "steps" in task.what ? task.what.steps.flatMap((s, i) => (isListStep(s) && s.list.ai ? [i] : [])) : [];
    if (ais.length && task.kind !== "fixed run")
        throw taskInvalid(`what.steps[${ais[0]}].list.ai is a fixed run's AI step: ${task.kind === "agent run" ? "an" : "a"} ${task.kind} asks its assistant otherwise.`);
    if (ais.length > 1)
        throw taskInvalid(`what.steps[${ais[1]}].list.ai is a second AI step: a task has at most one.`);
    const calls = [...("steps" in task.what ? task.what.steps.flatMap((c, i) => (isListStep(c) ? [] : [[`what.steps[${i}]`, c]])) : []),
        ...(task.check ? [["check.read", task.check.read]] : [])];
    for (const [at, call] of calls) {
        if (!task.accounts.includes(call.account)) {
            throw taskInvalid(`${at} uses the account "${call.account}", which is not among the task's accounts.`);
        }
    }
    for (const [id, s] of Object.entries(task.settings ?? {})) {
        if (s.from && !task.accounts.includes(s.from.account))
            throw taskInvalid(`settings.${id}.from uses the account "${s.from.account}", which is not among the task's accounts.`);
    }
    if ("steps" in task.what) {
        const wrong = stepsWrong(resolveSettings(task.what.steps, probeSettings(task.settings)), resolveSettings(task.what.steps, task.settings));
        if (wrong)
            throw taskInvalid(wrong);
    }
    if (task.when !== "by hand") {
        try {
            checkSchedule(task.when, now);
        }
        catch (error) {
            if (error instanceof Plain)
                throw taskInvalid(error.message);
            throw error;
        }
    }
    return task;
}
function conditionsWrong(steps) {
    if (!Array.isArray(steps))
        return undefined;
    for (const [i, step] of steps.entries()) {
        const where = step?.list?.where;
        if (!Array.isArray(where))
            continue;
        const wrong = shapeWrong(where, `what.steps[${i}].list.where`);
        if (wrong)
            return wrong;
    }
    return undefined;
}
const DOTTED = /^[^.\s\[\]]+(\.[^.\s\[\]]+)*$/;
export const dotted = (path) => typeof path === "string" && DOTTED.test(path) && !path.split(".").some((part) => /^\d+$/.test(part));
/** Whether a value of a step's input is meant as a reference: an object with `$from` or `$item`. */
export const meantAsReference = (value) => value !== null && typeof value === "object" && !Array.isArray(value) && (Object.hasOwn(value, "$from") || Object.hasOwn(value, "$item"));
/** Every reference in a step's input, with where it sits in the input (`to`, `reply.body`, `ids[0]`). */
export function referencesIn(input, at = "") {
    if (meantAsReference(input))
        return [{ at, ref: input }];
    if (Array.isArray(input))
        return input.flatMap((v, i) => referencesIn(v, `${at}[${i}]`));
    if (input !== null && typeof input === "object")
        return Object.entries(input).flatMap(([k, v]) => referencesIn(v, at ? `${at}.${k}` : k));
    return [];
}
/**
 * How many times a run asks the connection engine for the step: once, or once per item of its `each` at most (of a list
 * setting's, as many as its texts now, up to its limit); a list step never.
 */
export const timesOf = (step) => {
    if (isListStep(step))
        return 0;
    if (!step.each)
        return 1;
    return isEachSetting(step.each) && step.each.values ? Math.min(step.each.limit, step.each.values.length) : step.each.limit;
};
function givesWrong(gives) {
    const g = gives;
    const keys = gives !== null && typeof gives === "object" && !Array.isArray(gives) ? Object.keys(g).sort().join(",") : "";
    const one = keys === "label,text" ? "label and text" : keys.includes(",") ? undefined : keys || undefined;
    const words = (v) => typeof v === "string" && v.trim() !== "" && v.length <= 30;
    const text = Number.isInteger(g?.text) && g.text >= 1 && g.text <= MOST_TEXT;
    const label = Array.isArray(g?.label) && g.label.length >= 2 && g.label.length <= 12 && g.label.every(words) && new Set(g.label).size === g.label.length;
    if (one === "text" && text)
        return undefined;
    if (one === "label" && label)
        return undefined;
    if (one === "label and text" && label && text)
        return undefined;
    if (one === "number" && Array.isArray(g.number) && g.number.length === 2 && g.number.every((n) => typeof n === "number" && Number.isFinite(n))) {
        return g.number[0] < g.number[1] ? undefined : "is { \"number\": [least, most] }, the least below the most";
    }
    return `is { "text": <most characters, 1 to ${MOST_TEXT}> }, { "label": [2 to 12 different words, each at most 30 characters] }, both at once { "label": [...], "text": <most characters> } (each item's ai is then { "label", "text" }), or { "number": [least, most] }`;
}
/** What is wrong with the steps' ids, references and items against the caps; undefined when nothing is. */
export function stepsWrong(steps, counted = steps) {
    const earlier = new Map();
    const named = (at, id, step) => {
        const from = typeof id === "string" ? earlier.get(id) : undefined;
        if (!from)
            return `${at} names ${JSON.stringify(id)}, which is no earlier step of ${JSON.stringify(step.id)}.`;
        if (!isListStep(from) && from.each && !isListStep(step))
            return `${at} refers to the step ${JSON.stringify(from.id)}, which runs once per item: only a list step takes its output, a list of { item, output }.`;
        return undefined;
    };
    for (const [i, step] of steps.entries()) {
        const at = `what.steps[${i}]`;
        if (earlier.has(step.id))
            return `${at}.id ${JSON.stringify(step.id)} is the id of an earlier step too.`;
        if (isListStep(step)) {
            const { from, where, orderBy } = step.list;
            for (const [j, list] of from.entries()) {
                const wrong = named(`${at}.list.from[${j}].$from`, list.$from, step);
                if (wrong)
                    return wrong;
                if (!dotted(list.items))
                    return `${at}.list.from[${j}].items must be a dotted path, such as items or years.holidays.`;
                const carry = (list.carry ?? []).find((c) => { const { field, as } = carryOf(c); return !dotted(field) || field.includes(".") || (typeof c !== "string" && !FIELD_NAME.test(as)); });
                if (carry !== undefined)
                    return `${at}.list.from[${j}].carry names fields of the outer items by their names, such as name or { "field": "name", "as": "listName" }: ${JSON.stringify(carry)} is not one.`;
                const names = (list.carry ?? []).map((c) => carryOf(c).as);
                if (new Set(names).size < names.length)
                    return `${at}.list.from[${j}].carry keeps two fields under one name.`;
            }
            const wrong = where === undefined ? undefined : shapeWrong(where, `${at}.list.where`);
            if (wrong)
                return wrong;
            if (orderBy && !dotted(orderBy.field))
                return `${at}.list.orderBy.field must be a dotted path, such as published or score.`;
            if (step.list.group && !dotted(step.list.group.by))
                return `${at}.list.group.by must be a dotted path, such as region or at.`;
            const ai = step.list.ai;
            if (ai) {
                if (step.list.group)
                    return `${at}.list.ai gives each item a value, and a group's items are groups: put the AI step on a list step without group.`;
                if (!dotted(ai.id))
                    return `${at}.list.ai.id must be a dotted path, such as id or post.id.`;
                const watch = (ai.watch ?? []).find((field) => !dotted(field));
                if (watch !== undefined)
                    return `${at}.list.ai.watch names fields of the items as dotted paths, such as updated: ${JSON.stringify(watch)} is not one.`;
                const gives = givesWrong(ai.gives);
                if (gives)
                    return `${at}.list.ai.gives ${gives}.`;
                const text = ai.gives.text;
                if (text !== undefined && text * ai.most > MOST_TEXTS)
                    return `${at}.list.ai gives up to ${ai.most} items ${text} characters each, and one run's words are at most ${MOST_TEXTS}: keep the text tight (about 120 for a reason, 600 for a draft) or lower "most".`;
            }
            for (const [name, total] of Object.entries(step.list.totals ?? {})) {
                if (name === "key")
                    return `${at}.list.totals has "key", the name of a group's value: name the total another word.`;
                const [kind, field] = Object.entries(total)[0];
                if (kind !== "count" && !dotted(field))
                    return `${at}.list.totals.${name}.${kind} must be a dotted path, such as rain or price.`;
            }
            earlier.set(step.id, step);
            continue;
        }
        if (step.each && !isEachSetting(step.each)) {
            const wrong = named(`${at}.each.$from`, step.each.$from, step);
            if (wrong)
                return wrong;
            if (!dotted(step.each.items))
                return `${at}.each.items must be a dotted path, such as items or data.posts.`;
        }
        for (const { at: where, ref } of referencesIn(step.input)) {
            const there = `${at}.input${where ? `.${where}` : ""}`;
            const keys = Object.keys(ref).sort().join(",");
            if (keys === "$item") {
                if (!step.each)
                    return `${there} takes "$item", which only a step with "each" has.`;
                if (isEachSetting(step.each) && ref.$item !== "value")
                    return `${there} takes "$item" of a list setting's text, which is { "$item": "value" }.`;
                if (!dotted(ref.$item))
                    return `${there}.$item must be a dotted path, such as id or author.name.`;
            }
            else if (keys === "$from,path") {
                const wrong = named(`${there}.$from`, ref.$from, step);
                if (wrong)
                    return wrong;
                if (!dotted(ref.path))
                    return `${there}.path must be a dotted path, such as items or data.id.`;
            }
            else {
                return `${there} must be a reference, { "$from": "<an earlier step's id>", "path": "<dotted path>" } or { "$item": "<dotted path>" }, and nothing else.`;
            }
        }
        if (step.each && isEachSetting(step.each) && !referencesIn(step.input).some(({ ref }) => "$item" in ref)) {
            return `${at} runs once per text of the setting ${JSON.stringify(step.each.$setting)}, and its input takes none: put { "$item": "value" } where the text goes.`;
        }
        earlier.set(step.id, step);
    }
    const calls = counted.reduce((n, s) => n + timesOf(s), 0);
    if (calls > MAX_CALLS)
        return `Its steps may ask for ${calls} reads and actions in one run, and a run asks for at most ${MAX_CALLS}: lower a limit of "each", or use fewer steps.`;
    return undefined;
}
