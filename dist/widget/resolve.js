import { caseOf } from "./cases.js";
import { asTime, at, dateIn, meets } from "./values.js";
import { currencyOf, fromMinor } from "./money.js";
import { INPUT_MOST, MAX_BARS, MAX_ITEMS, MAX_PICTURES, MAX_POINTS, partsOff, TONES } from "./blocks.js";
/** A text value longer than this is cut: a widget is not a page. */
export const MAX_VALUE = 1000;
/** The most items a whole resolved view holds, its lists' together, however its lists nest. */
export const MAX_RESOLVED = 400;
/** The most items the list a widget opens with shows when its read pages (Scope.most): a read's most rows. */
export const MOST_OPENED = 500;
/**
 * A picture's id, the SHA-256 of its bytes in lower-case hex. The client draws a picture only from such an id, through
 * the connection engine (`GET /pictures/{id}`), so a widget never makes the client load an address.
 */
export const PICTURE_ID = /^[0-9a-f]{64}$/;
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
function refValue(ref, scope, item) {
    const got = "$item" in ref ? at(item, ref.$item)
        : "$open" in ref ? at(scope.open, ref.$open)
            : "$result" in ref ? at(scope.result && { markdown: scope.result.markdown, json: scope.result.json }, ref.$result)
                : at(scope.result?.json?.steps?.[ref.$from], ref.path);
    if (typeof ref.first !== "string" && typeof ref.last !== "string")
        return got;
    const list = Array.isArray(got) && typeof ref.limit === "number" ? got.slice(0, ref.limit) : got;
    return Array.isArray(list) && list.length ? at(typeof ref.first === "string" ? list[0] : list.at(-1), (ref.first ?? ref.last)) : undefined;
}
function valueOf(ref, scope, item, kind) {
    const got = refValue(ref, scope, item);
    const as = (ref.as ?? kind);
    if (as === "picture")
        return typeof got === "string" && PICTURE_ID.test(got) ? { as, value: got } : null;
    const fits = typeof got === "number" ? Number.isFinite(got) : typeof got === "string" && (as === "text" || as === "time" || as === "relative");
    if (!fits)
        return typeof got === "boolean" && as === "text" ? { as, value: String(got) } : null;
    const currency = as === "amount" ? currencyOf(isObject(ref.currency) ? refValue(ref.currency, scope, item) : ref.currency) : undefined;
    if (as === "amount" && (currency === undefined || typeof got !== "number"))
        return null;
    const value = typeof got === "string" && got.length > MAX_VALUE ? got.slice(0, MAX_VALUE)
        : typeof got === "number" && (as === "time" || as === "relative") ? asTime(got)
            : typeof got === "number" && ref.minor === true && currency ? fromMinor(got, currency) : got;
    return { as, value, ...(currency ? { currency } : {}), ...(ref.unit ? { unit: ref.unit } : {}), ...((as === "number" || as === "amount") && typeof ref.decimals === "number" ? { decimals: ref.decimals } : {}) };
}
function toneOf(tone, subject, when) {
    if (typeof tone === "string")
        return tone;
    if (!isObject(tone))
        return null;
    for (const name of TONES)
        if (tone[name] && meets(subject, tone[name], when))
            return name;
    return null;
}
/**
 * The view `view` resolved from `scope`: each binding its value, each list its items, each block whose `when` does not
 * hold left out, cases chosen, tones judged. Never throws on data that does not fit: a value it cannot take is null.
 */
export function resolveView(view, scope = {}) {
    const when = { now: scope.now ?? Date.now(), timeZone: scope.timeZone ?? "UTC" };
    const paged = scope.most !== undefined ? firstOpening(view) : undefined;
    const most = paged ? Math.max(Math.min(Math.floor(scope.most), MOST_OPENED), MAX_ITEMS) : MAX_ITEMS;
    let budget = MAX_RESOLVED + (paged ? most : 0);
    const listOf = (ref, item) => {
        const got = refValue(ref, scope, item);
        return Array.isArray(got) ? got : [];
    };
    const media = (n, x) => {
        const out = {};
        if (n.avatar)
            out.avatar = valueOf(n.avatar, scope, x, "picture");
        if (isObject(n.pictures)) {
            const album = n.pictures;
            out.pictures = listOf(album.items, x).map((e) => valueOf(album.picture, scope, e, "picture")).filter((v) => v !== null).slice(0, MAX_PICTURES);
        }
        if (n.clip)
            out.clip = valueOf(n.clip, scope, x, "picture");
        const motion = n.motion !== undefined ? value(n.motion, x) : null;
        const kind = typeof motion?.value === "string" ? motion.value.trim().toLowerCase() : "";
        if (kind === "gif" || kind === "video" || kind === "true")
            out.motion = kind === "gif" ? "gif" : "video";
        if (n.duration !== undefined)
            out.duration = value(n.duration, x);
        const link = n.link ? valueOf(n.link, scope, x, "text") : null;
        if (link && typeof link.value === "string" && /^https:\/\/[^\s]+$/i.test(link.value))
            out.link = link.value;
        return out;
    };
    const value = (b, item, kind = "text") => {
        if (b === undefined)
            return null;
        if (typeof b === "string")
            return b === "" ? null : { as: "text", value: b };
        if (typeof b === "number")
            return { as: "number", value: b };
        if ("count" in b) {
            const { where, ...ref } = b.count;
            const items = refValue(ref, scope, item);
            if (!Array.isArray(items))
                return null;
            const condition = where && (Object.keys(where).join() === "field" ? { field: where.field, equals: true } : where);
            return { as: "number", value: condition ? items.filter((i) => meets(i, condition, when)).length : items.length };
        }
        if ("cases" in b) {
            const chosen = caseOf(b.cases, refValue(b.cases.on, scope, item), when);
            return chosen === "" ? { as: "text", value: "" } : value(chosen, item, kind);
        }
        if ("local" in b)
            return scope.locals?.[b.local] !== undefined ? { as: "text", value: scope.locals[b.local] } : null;
        if ("widget" in b)
            return null;
        return valueOf(b, scope, item, kind);
    };
    const subject = (b, item) => isObject(b) && !("count" in b) && !("cases" in b) && !("local" in b) && !("widget" in b) ? refValue(b, scope, item) : value(b, item)?.value;
    const part = (b, item) => {
        if (typeof b === "string")
            return { text: b };
        if (isObject(b) && "local" in b)
            return scope.locals?.[b.local] !== undefined ? { text: scope.locals[b.local] } : { local: b.local };
        if (isObject(b) && "widget" in b)
            return { widget: { ...b.widget } };
        if (isObject(b) && "cases" in b) {
            const chosen = caseOf(b.cases, refValue(b.cases.on, scope, item), when);
            if (chosen === "")
                return { text: "" };
            return typeof chosen === "string" ? { text: chosen } : { value: value(chosen, item) };
        }
        return { value: value(b, item) };
    };
    const partsOf = (node, item) => Array.isArray(node.parts) ? node.parts.map((p) => part(p, item)) : node.value !== undefined ? [part(node.value, item)] : [];
    const shows = (node, item) => {
        const w = node.when;
        return !w || meets(isObject(w.on) && "count" in w.on ? value(w.on, item)?.value : refValue(w.on, scope, item), w.is, when);
    };
    const off = scope.hidden?.length ? partsOff(view, scope.hidden) : undefined;
    const keptOf = (list, keyedList) => {
        if (!keyedList || !scope.aside)
            return list;
        return list.filter((x) => {
            const key = scope.keyOf(x);
            return key === undefined || scope.aside(key) !== "hidden";
        });
    };
    const marks = (x) => {
        const key = scope.keyOf(x);
        if (key === undefined)
            return {};
        return { key, opens: scope.opens === true, ...(scope.aside?.(key) === "waiting" ? { aside: "waiting" } : {}) };
    };
    const resolve = (node, item, keyed) => {
        const n = node;
        if (off?.has(node) || !shows(node, item))
            return null;
        if (node.type === "ask" && scope.approval === false)
            return null;
        const kept = {};
        for (const k of ["slot", "priority", "grow", "key"])
            if (n[k] !== undefined)
                kept[k] = n[k];
        if (n.tap === "open" || n.tap === "run")
            kept.tap = n.tap;
        else if (isObject(n.tap)) {
            const link = valueOf(n.tap.link, scope, item, "text");
            if (link && typeof link.value === "string" && /^https?:\/\/[^\s]+$/i.test(link.value))
                kept.tap = { link: link.value };
        }
        if (n.tone !== undefined && node.type !== "bars")
            kept.tone = toneOf(n.tone, inList.has(node) ? item : subject(n.value, item), when);
        const kids = (children) => children.map((c) => resolve(c, item, keyed)).flatMap((c, i, all) => (c === null ? [] : [all.slice(0, i).includes(null) ? { ...c, at: i } : c]));
        const items = (list, limit, cap = node === paged ? most : MAX_ITEMS, newest = false) => {
            const most = Math.min(scope.whole || node === paged ? cap : limit ?? cap, cap, Math.max(budget, 0));
            const shown = newest ? list.slice(Math.max(0, list.length - most)) : list.slice(0, most);
            budget -= shown.length;
            return shown;
        };
        switch (node.type) {
            case "col":
            case "row":
            case "grid":
            case "quote": {
                const { children: _c, when: _w, tap: _t, slot: _s, priority: _p, grow: _g, key: _k, ...rest } = n;
                return { ...rest, ...kept, children: kids(n.children) };
            }
            case "repeat":
            case "timeline": {
                const opens = keyed && scope.keyOf !== undefined && node === openList;
                const list = keptOf(listOf(n.items, item).filter((x) => shows(n.item, x)), opens);
                const out = items(list, n.limit).map((x) => {
                    const block = resolve(n.item, x, false);
                    const entry = { block: block ?? { type: "col", children: [] }, ...(opens ? marks(x) : {}) };
                    if (node.type === "timeline") {
                        entry.time = valueOf(n.time, scope, x, "time");
                        const t = entry.time ? (typeof entry.time.value === "number" ? entry.time.value : Date.parse(String(entry.time.value))) : NaN;
                        const raw = entry.time?.value;
                        entry.past = typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim()) ? raw.trim() < dateIn(when.now, when.timeZone).date : Number.isFinite(t) && t < when.now;
                    }
                    return entry;
                });
                const extra = Object.fromEntries(["fill", "divide", "gap", "columns", "more", "empty"].filter((k) => n[k] !== undefined).map((k) => [k, n[k]]));
                return { type: node.type, ...kept, ...extra, items: out, total: list.length };
            }
            case "thread": {
                const list = listOf(n.items, item);
                const mine = (x) => {
                    if (!isObject(n.mine))
                        return false;
                    if (isObject(n.mine.on))
                        return meets(refValue(n.mine.on, scope, x), n.mine.is, when);
                    return refValue(n.mine, scope, x) === true;
                };
                const senderText = (v) => (v && v.value !== null && v.value !== undefined ? String(v.value).trim() : "");
                let runWriter = null;
                const others = new Set();
                const prepared = list.map((x) => {
                    const own = mine(x);
                    const raw = n.sender !== undefined ? value(n.sender, x) : null;
                    const text = senderText(raw);
                    if (own)
                        runWriter = null;
                    else if (text) {
                        runWriter = raw;
                        others.add(text);
                    }
                    return { x, own, raw, runWriter };
                });
                const keptItems = items(prepared, n.limit, MAX_ITEMS, true);
                const messages = keptItems.map(({ x, own, raw, runWriter: inherited }, i) => ({
                    text: value(n.text, x),
                    media: n.media !== undefined ? value(n.media, x) : null,
                    at: n.at ? valueOf(n.at, scope, x, "time") : null,
                    sender: i === 0 && !own && !senderText(raw) && inherited ? inherited : raw,
                    mine: own,
                    picture: n.picture ? valueOf(n.picture, scope, x, "picture") : null,
                    ...media(n, x),
                }));
                const extra = Object.fromEntries(["more", "empty"].filter((k) => n[k] !== undefined).map((k) => [k, n[k]]));
                return { type: "thread", ...kept, messages, total: list.length, ...(others.size > 1 ? { group: true } : {}), ...extra };
            }
            case "text": return { type: "text", ...kept, role: n.role ?? "body", parts: partsOf(n, item), ...(n.lines ? { lines: n.lines } : {}) };
            case "badge": return { type: "badge", ...kept, parts: partsOf(n, item) };
            case "dot": return { type: "dot", ...kept };
            case "delta": return { type: "delta", ...kept, value: value(n.value, item, "number"), better: n.better ?? "up", ...(n.than ? { than: n.than } : {}) };
            case "avatar": return { type: "avatar", ...kept, name: value(n.name, item), picture: n.picture ? valueOf(n.picture, scope, item, "picture") : null, size: n.size ?? "md" };
            case "image": return { type: "image", ...kept, ...(n.photo ? { photo: n.photo } : { picture: valueOf(n.picture, scope, item, "picture") }), fit: n.fit ?? "square" };
            case "pictures": {
                const pictures = listOf(n.items, item).map((x) => valueOf(n.picture, scope, x, "picture")).filter((v) => typeof v?.value === "string" && v.value !== "");
                return pictures.length ? { type: "pictures", ...kept, pictures: pictures.slice(0, Math.min(n.limit ?? MAX_PICTURES, MAX_PICTURES)) } : null;
            }
            case "icon": return { type: "icon", ...kept, ...(n.symbol ? { symbol: n.symbol } : { site: value(n.site, item) }) };
            case "spark": return { type: "spark", ...kept, points: items(listOf(n.items, item), n.limit, MAX_POINTS).map((x) => value(n.value, x, "number")) };
            case "bars": {
                const list = items(listOf(n.items, item), n.limit, MAX_BARS);
                const bars = list.map((x) => ({ value: value(n.value, x, "number"), label: n.label ? value(n.label, x) : null, tone: n.tone !== undefined ? toneOf(n.tone, x, when) : null }));
                const numbers = bars.map((b) => (typeof b.value?.value === "number" ? b.value.value : NaN));
                const pick = n.highlight === "last" ? numbers.length - 1 : n.highlight ? numbers.indexOf((n.highlight === "max" ? Math.max : Math.min)(...numbers.filter(Number.isFinite))) : -1;
                if (pick >= 0 && bars[pick] && bars[pick].tone === null)
                    bars[pick].tone = "hi";
                return { type: "bars", ...kept, bars, ...(n.labels ? { labels: true } : {}) };
            }
            case "meter": return { type: "meter", ...kept, value: value(n.value, item, "number"), max: value(n.max, item, "number") ?? { as: "number", value: 100 }, style: n.style ?? "bar" };
            case "table": {
                const opens = keyed && scope.keyOf !== undefined && node === openList;
                const list = keptOf(listOf(n.items, item), opens);
                const rows = items(list, n.limit).map((x) => {
                    const cols = n.columns;
                    return { ...(opens ? marks(x) : {}), cells: cols.map((c) => value(c.value, x)), tones: cols.map((c) => (c.tone ? toneOf(c.tone, x, when) : null)) };
                });
                const extra = Object.fromEntries(["divide", "more", "empty"].filter((k) => n[k] !== undefined).map((k) => [k, n[k]]));
                return { type: "table", ...kept, columns: n.columns.map((c) => ({ header: c.header, ...(c.priority ? { priority: c.priority } : {}) })), rows, total: list.length, ...extra };
            }
            case "check": {
                const done = n.done ? refValue(n.done, scope, item) : undefined;
                return { type: "check", ...kept, parts: partsOf(n, item), done: typeof done === "boolean" ? done : null };
            }
            case "button": return { type: "button", ...kept, text: n.text };
            case "ask": return { type: "ask", ...kept, parts: partsOf(n, item) };
            case "input": {
                const most = n.most ?? INPUT_MOST[n.for];
                const lines = n.lines ?? (n.for === "ai" ? 1 : 4);
                const start = n.value === undefined ? null : value(n.value, item);
                const text = start === null ? "" : [...String(start.value)].slice(0, most).join("");
                return { type: "input", ...kept, name: n.name, label: n.label, text: lines === 1 ? text.replace(/\s*\n\s*/g, " ") : text, lines, most, for: n.for };
            }
        }
    };
    const inList = new Set();
    const mark = (node, inside) => {
        const n = node;
        if (inside)
            inList.add(node);
        for (const c of n.children ?? [])
            mark(c, inside);
        if (n.item)
            mark(n.item, inside || ["repeat", "timeline", "table"].includes(node.type));
    };
    mark(view, scope.item !== undefined);
    const openList = scope.keyOf ? firstOpening(view) : undefined;
    return resolve(view, scope.item, true) ?? { type: "col", children: [] };
}
/** The list whose items open with a read: the first repeat, timeline or table whose item (or row) has `tap: "open"`, else the first list. */
export function firstOpening(view) {
    const lists = [];
    const visit = (node) => {
        const n = node;
        if (["repeat", "timeline", "table"].includes(node.type))
            lists.push(node);
        for (const c of n.children ?? [])
            visit(c);
        if (n.item && !["repeat", "timeline", "table"].includes(node.type))
            visit(n.item);
    };
    visit(view);
    const tapped = lists.find((l) => {
        const n = l;
        return n.tap === "open" || n.item?.tap === "open" || JSON.stringify(n.item ?? {}).includes('"tap":"open"');
    });
    return tapped ?? lists[0];
}
