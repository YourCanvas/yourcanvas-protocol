import { cutDecimals } from "./templates.js";
import { hostOf, paragraphText } from "./conversions.js";
/** The most rows a list gives. */
export const LIST_CEILING = 500;
/** A field that found no value and has no default. */
export class NoValue extends Error {
}
/** The value at a dotted path from a row: names and list positions. */
export function valueAt(row, path) {
    let value = row;
    for (const key of path ? path.split(".") : []) {
        if (Array.isArray(value) && /^-?\d+$/.test(key))
            value = value.at(Number(key));
        else if (value && typeof value === "object" && !Array.isArray(value) && Object.hasOwn(value, key))
            value = value[key];
        else
            return undefined;
    }
    return value;
}
function asType(value, type, base) {
    if (value === undefined || value === null)
        return undefined;
    switch (type) {
        case undefined:
            return ["string", "number", "boolean"].includes(typeof value) ? value : undefined;
        case "text":
            return typeof value === "string" ? value.trim() : typeof value === "number" || typeof value === "boolean" ? String(value) : undefined;
        case "number": {
            const n = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value.trim()) : NaN;
            return Number.isFinite(n) ? n : undefined;
        }
        case "date": {
            // A number is milliseconds since 1970 (Esri's dates, Liander's).
            if (typeof value === "number")
                return Number.isFinite(new Date(value).getTime()) ? new Date(value).toISOString() : undefined;
            if (typeof value !== "string")
                return undefined;
            if (/^\d{4}-\d{2}-\d{2}$/.test(value))
                return value;
            // ISO 8601's basic form, as CBS writes a day: 20261123.
            const basic = /^(\d{4})(\d{2})(\d{2})$/.exec(value);
            if (basic)
                return dayThereIs(`${basic[1]}-${basic[2]}-${basic[3]}`);
            const ms = Date.parse(value);
            return Number.isFinite(ms) ? new Date(ms).toISOString() : undefined;
        }
        case "month": {
            // A year and a month: 2026-10, or as CBS writes it, 2026MM10.
            const month = typeof value === "string" ? /^(\d{4})(?:-|MM)(\d{2})$/.exec(value) : null;
            return month && Number(month[2]) >= 1 && Number(month[2]) <= 12 ? `${month[1]}-${month[2]}` : undefined;
        }
        case "url":
        case "picture": {
            const url = typeof value === "string" ? URL.parse(value.trim(), base) : null;
            return url && (url.protocol === "https:" || url.protocol === "http:") ? url.href : undefined;
        }
        case "host":
            return typeof value === "string" ? hostOf(value, base) : undefined;
        case "markup":
            return typeof value === "string" ? paragraphText(value) : undefined;
    }
}
function dayThereIs(day) {
    const ms = Date.parse(`${day}T00:00:00Z`);
    return Number.isFinite(ms) && new Date(ms).toISOString().startsWith(day) ? day : undefined;
}
const INPUT = /^\{input\.([A-Za-z_][A-Za-z0-9_]*)\}$/;
function one(field, row, base, limit, where, input) {
    const found = valueAt(row, field.path);
    if (field.each) {
        const rows = Array.isArray(found)
            ? found
            : found && typeof found === "object" ? Object.entries(found).map(([key, value]) => ({ key, value })) : undefined;
        if (!rows)
            return undefined;
        return rows.slice(0, limit).map((r, i) => pick(field.each, r, base, LIST_CEILING, `${where}[${i}]`, input));
    }
    if (field.has !== undefined)
        return Array.isArray(found) ? found.includes(field.has) : undefined;
    if (field.find) {
        const [[key, from]] = Object.entries(field.find);
        const holds = typeof from === "object";
        const named = holds ? undefined : INPUT.exec(from)?.[1];
        const wanted = holds ? from.has : named === undefined ? valueAt(row, from) : input[named];
        if (!Array.isArray(found) || wanted === undefined || wanted === null)
            return undefined;
        const entry = found.find((e) => {
            if (e === null || typeof e !== "object" || Array.isArray(e) || !Object.hasOwn(e, key))
                return false;
            const v = e[key];
            return holds ? Array.isArray(v) && v.includes(wanted) : v === wanted;
        });
        const value = entry === undefined ? undefined : asType(valueAt(entry, field.get), field.type, base);
        return value === "" ? undefined : value;
    }
    let value = asType(found, field.type, base);
    // Divided as a person writes the quotient: 15 significant digits drop the binary remainder (4.6 / 10 is
    // 0.45999999999999996 in floating point), so the cut to decimals below cuts the number meant.
    if (field.divide !== undefined && typeof value === "number")
        value = Number((value / field.divide).toPrecision(15));
    return field.decimals !== undefined && typeof value === "number" ? Number(cutDecimals(value, field.decimals)) : value;
}
/**
 * The fields read from a row of a body, as an open read's extract and an operation Via MCP's map say: per field the
 * first of its options that finds a value, else its default. A field without either throws `NoValue`. `input` is the
 * operation's, for a find Via MCP that matches one of its fields.
 */
export function pick(fields, row, base, limit, where = "", input = {}) {
    const out = {};
    for (const [name, field] of Object.entries(fields)) {
        const options = [field].flat();
        let value;
        for (const f of options) {
            value = one(f, row, base, limit, `${where}${where ? "." : ""}${name}`, input);
            if (value !== undefined)
                break;
        }
        if (value === undefined) {
            const fallback = options.find((f) => Object.hasOwn(f, "default"));
            if (!fallback)
                throw new NoValue(`${where}${where ? "." : ""}${name} has no value in the answer`);
            value = fallback.default;
        }
        out[name] = value;
    }
    return out;
}
