const HTML_ENTITIES = {
    amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–", lsquo: "‘", rsquo: "’",
    ldquo: "“", rdquo: "”", laquo: "«", raquo: "»", bull: "•", middot: "·", copy: "©", reg: "®", trade: "™", euro: "€",
    eacute: "é", egrave: "è", euml: "ë", iuml: "ï", ouml: "ö", uuml: "ü", auml: "ä", aacute: "á", oacute: "ó", ccedil: "ç",
    szlig: "ß", deg: "°",
};
const codePoint = (n) => (n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : undefined);
const ATTRS = `(?:=\\s*(?:"[^"]*"|'[^']*'|[^\\s>"'][^\\s>]*(?=[\\s>]))|=(?=\\s*>)|[^>=])*`;
const BREAK = new RegExp(`<br\\b${ATTRS}>`, "gi");
const BLOCK = new RegExp(`<\\/?(p|div|li|ul|ol|h[1-6]|tr|td|th|table|blockquote|pre|section|article|figure|figcaption|hr)\\b${ATTRS}>`, "gi");
const TAG = new RegExp(`<\\/?[A-Za-z]${ATTRS}>`, "g");
function withoutMarkup(html) {
    return html
        .replace(/<!--[\s\S]*?(-->|$)/g, " ")
        .replace(/<(script|style|noscript|template|iframe|object|svg|math)\b[\s\S]*?(<\/\1\s*>|$)/gi, " ")
        .replace(BREAK, "\n")
        .replace(BLOCK, "\n\n")
        .replace(TAG, "")
        .replace(/<![^>]*>/g, "")
        .replace(/&(#[0-9]{1,7}|#x[0-9a-fA-F]{1,6}|[A-Za-z]+);/g, (whole, ref) => {
        if (ref[0] !== "#")
            return HTML_ENTITIES[ref] ?? HTML_ENTITIES[ref.toLowerCase()] ?? whole;
        return codePoint(ref[1] === "x" || ref[1] === "X" ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10)) ?? whole;
    });
}
/** Markup as plain text on one line: no element, script or style survives; only what a person would read is left. */
export function plainText(html) {
    return withoutMarkup(html).replace(/\s+/g, " ").trim();
}
/**
 * Markup as plain text that keeps its paragraphs (a field of type markup): as plainText, but a line break stays one and
 * a paragraph's edge is an empty line. What was written as a character reference (`&lt;b&gt;`) is text, and stays text.
 */
export function paragraphText(html) {
    return withoutMarkup(html)
        .split("\n")
        .map((line) => line.replace(/\s+/g, " ").trim())
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}
/** An http or https address's host name, without a leading www. (a field of type host). */
export function hostOf(text, base) {
    if (!text.trim())
        return undefined;
    const url = URL.parse(text.trim(), base);
    if (!url || (url.protocol !== "https:" && url.protocol !== "http:"))
        return undefined;
    return url.hostname.replace(/^www\./, "") || undefined;
}
const NUMBER = /([-−]?)(\d+(?:[.,]\d+)*)(?:\s?([kKmMbB])(?![A-Za-z]))?/;
const SCALE = { k: 1e3, m: 1e6, b: 1e9 };
/**
 * The first number in a text: "12 comments" 12, "1,234" 1234, "1.2k" 1200, "4,5M" 4500000, "-3 points" -3. One
 * separator followed by exactly three digits and no k, M or B separates thousands; with both kinds, the last one is
 * the decimal one.
 */
export function toNumber(text) {
    const m = NUMBER.exec(text);
    if (!m)
        return undefined;
    const digits = m[2];
    const scale = m[3] ? SCALE[m[3].toLowerCase()] : 1;
    const separators = digits.replace(/\d/g, "");
    const last = Math.max(digits.lastIndexOf("."), digits.lastIndexOf(","));
    const decimal = last >= 0 && (new Set(separators).size === 2 || (separators.length === 1 && (scale !== 1 || digits.length - last - 1 !== 3)));
    const whole = (decimal ? digits.slice(0, last) : digits).replace(/[.,]/g, "");
    const value = Number(decimal ? `${whole}.${digits.slice(last + 1)}` : whole) * scale;
    const signed = m[1] ? -value : value;
    return scale === 1 ? signed : Math.round(signed);
}
/**
 * A date read against the time of the read, in the profile's language and time zone: an ISO time, a Unix time, a
 * relative one ("5m", "2 uur geleden"), today or yesterday with a time, a time alone, or a written or numeric date
 * ("vr 20 nov", "3 Mar 2025", "20-11-2026"). A date without a year is the most recent one not in the future; a date
 * without a time stays a date (`YYYY-MM-DD`); a moment is ISO 8601 in UTC. A year and month alone is not a date.
 */
export function toDate(text, clock) {
    const t = text.replace(/[\s\u00a0\u202f]+/g, " ").trim();
    if (!t)
        return undefined;
    return iso(t, clock) ?? unix(t) ?? relative(t, clock) ?? written(t, clock);
}
const pad = (n, width = 2) => String(n).padStart(width, "0");
const dateText = (w) => `${pad(w.year, 4)}-${pad(w.month)}-${pad(w.day)}`;
const realDate = (w) => {
    try {
        Temporal.PlainDate.from({ year: w.year, month: w.month, day: w.day }, { overflow: "reject" });
        return true;
    }
    catch {
        return false;
    }
};
/**
 * A local time without an offset that the night a clock goes back shows twice (02:30 in Amsterdam on the last Sunday of
 * October) is the later of its two moments that is not after the read, else the earlier: a message of that hour is
 * never in the future.
 */
function moment(w, clock, offset) {
    const fields = { year: w.year, month: w.month, day: w.day, hour: w.hour ?? 0, minute: w.minute ?? 0, second: w.second ?? 0, millisecond: w.ms ?? 0 };
    if (offset !== undefined)
        return Date.UTC(fields.year, fields.month - 1, fields.day, fields.hour, fields.minute, fields.second, fields.millisecond) - offset * 60_000;
    const local = Temporal.PlainDateTime.from(fields, { overflow: "reject" });
    const earlier = local.toZonedDateTime(clock.timeZone, { disambiguation: "earlier" });
    const later = local.toZonedDateTime(clock.timeZone, { disambiguation: "later" });
    const twice = earlier.epochMilliseconds !== later.epochMilliseconds && later.toPlainDateTime().equals(local);
    if (!twice)
        return local.toZonedDateTime(clock.timeZone).epochMilliseconds;
    return later.epochMilliseconds <= clock.now ? later.epochMilliseconds : earlier.epochMilliseconds;
}
const today = (clock) => Temporal.Instant.fromEpochMilliseconds(clock.now).toZonedDateTimeISO(clock.timeZone).toPlainDate();
const out = (w, clock, offset) => {
    if (!realDate(w))
        return undefined;
    if (w.hour === undefined)
        return dateText(w);
    if (w.hour > 23 || (w.minute ?? 0) > 59 || (w.second ?? 0) > 59)
        return undefined;
    return new Date(moment(w, clock, offset)).toISOString();
};
const ISO = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3})\d*)?)?\s?(Z|[+-]\d{2}:?\d{2})?)?$/i;
function iso(t, clock) {
    const m = ISO.exec(t);
    if (!m)
        return undefined;
    const [year, month, day] = [m[1], m[2], m[3]].map(Number);
    if (m[4] === undefined)
        return out({ year, month, day }, clock);
    const w = { year, month, day, hour: Number(m[4]), minute: Number(m[5]), second: Number(m[6] ?? 0), ms: Number((m[7] ?? "0").padEnd(3, "0")) };
    return out(w, clock, m[8] === undefined ? undefined : zoneOffset(m[8]));
}
function zoneOffset(zone) {
    if (/^(z|gmt|utc)$/i.test(zone))
        return 0;
    const m = /^([+-])(\d{2}):?(\d{2})$/.exec(zone);
    return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : undefined;
}
function unix(t) {
    if (!/^\d{9,13}$/.test(t))
        return undefined;
    const n = Number(t);
    return new Date(n >= 1e11 ? n : n * 1000).toISOString();
}
const UNITS = ["second", "minute", "hour", "day", "week", "month", "year"];
/** The short forms sites show without a word for "ago": "5m", "2h", "3d", and X in Dutch "3u" (uur). */
const COMPACT = { s: "second", m: "minute", min: "minute", h: "hour", u: "hour", d: "day", w: "week", y: "year" };
const plain = (s) => s.toLowerCase().replace(/[\s\u00a0\u202f]+/g, " ").replace(/\./g, "").trim();
/** The profile's language, then English, which many sites show whatever the profile's language. */
const languages = (clock) => [clock.locale, "en-US", "en-GB"];
function ago(n, unit, clock) {
    const zoned = Temporal.Instant.fromEpochMilliseconds(clock.now).toZonedDateTimeISO(clock.timeZone);
    return new Date(zoned.subtract({ [`${unit}s`]: n }).epochMilliseconds).toISOString();
}
function relative(t, clock) {
    const compact = /^(\d+) ?([a-z]+)$/i.exec(t);
    const unit = compact && COMPACT[compact[2].toLowerCase()];
    if (compact && unit)
        return ago(Number(compact[1]), unit, clock);
    const text = plain(t);
    const numbers = text.match(/\d+/g) ?? [];
    for (const language of languages(clock)) {
        if (plain(new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(0, "second")) === text)
            return new Date(clock.now).toISOString();
        if (numbers.length !== 1)
            continue;
        const n = Number(numbers[0]);
        for (const style of ["long", "short", "narrow"]) {
            const format = new Intl.RelativeTimeFormat(language, { style, numeric: "always" });
            for (const u of UNITS)
                if (plain(format.format(-n, u)) === text)
                    return ago(n, u, clock);
        }
    }
    return undefined;
}
const wordsByLocale = new Map();
const wordsOf = (clock) => wordsByLocale.get(clock.locale) ?? wordsByLocale.set(clock.locale, makeWords(clock)).get(clock.locale);
function makeWords(clock) {
    const months = new Map();
    const weekdays = new Map();
    const days = new Map();
    for (const language of languages(clock)) {
        for (let month = 1; month <= 12; month++) {
            for (const style of ["long", "short"]) {
                months.set(plain(new Intl.DateTimeFormat(language, { month: style, timeZone: "UTC" }).format(Date.UTC(2026, month - 1, 15))), month);
            }
        }
        for (let day = 0; day < 7; day++) {
            for (const style of ["long", "short"]) {
                weekdays.set(plain(new Intl.DateTimeFormat(language, { weekday: style, timeZone: "UTC" }).format(Date.UTC(2026, 10, 15 + day))), ((day + 6) % 7) + 1);
            }
        }
        const auto = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
        days.set(plain(auto.format(0, "day")), 0).set(plain(auto.format(-1, "day")), -1);
    }
    const order = new Intl.DateTimeFormat(clock.locale, { year: "numeric", month: "numeric", day: "numeric" })
        .formatToParts(Date.UTC(2026, 10, 20)).map((p) => p.type).filter((type) => type === "day" || type === "month");
    return { months, weekdays, days, monthFirst: order[0] === "month" };
}
const FILLERS = new Set(["at", "om", "on", "op", "the"]);
const TOKEN = /(\d{1,2}):(\d{2})(?::(\d{2}))?|(\d{1,4})([-/])(\d{1,4})(?:\5(\d{1,4}))?|(\d{1,2})\.(\d{1,2})\.(\d{4})|([+-]\d{2}:?\d{2})|(\d+)(?:st|nd|rd|th|e)?|(\p{L}+)\.?|([,])|(\S)/gu;
function written(t, clock) {
    const words = wordsOf(clock);
    let year, month, day, shift;
    let hour, minute, second, half;
    let offset, weekday;
    const once = (current, value) => {
        if (current !== undefined)
            throw new Error("twice");
        return value;
    };
    try {
        for (const m of t.toLowerCase().matchAll(TOKEN)) {
            if (m[1] !== undefined) {
                hour = once(hour, Number(m[1]));
                minute = Number(m[2]);
                second = m[3] === undefined ? undefined : Number(m[3]);
            }
            else if (m[4] !== undefined || m[8] !== undefined) {
                const parts = (m[4] !== undefined ? [m[4], m[6], m[7]] : [m[8], m[9], m[10]]).filter((p) => p !== undefined);
                if (parts.length === 2 && parts.some((p) => p.length > 2))
                    return undefined;
                const [y, d, mo] = parts[0].length === 4 ? [parts[0], parts[2], parts[1]]
                    : m[8] === undefined && words.monthFirst ? [parts[2], parts[1], parts[0]] : [parts[2], parts[0], parts[1]];
                if ((y !== undefined && y.length !== 4) || d === undefined || d.length > 2 || mo.length > 2)
                    return undefined;
                day = once(day, Number(d));
                month = once(month, Number(mo));
                if (y !== undefined)
                    year = once(year, Number(y));
            }
            else if (m[11] !== undefined) {
                offset = once(offset, zoneOffset(m[11]));
            }
            else if (m[12] !== undefined) {
                if (m[12].length === 4)
                    year = once(year, Number(m[12]));
                else if (m[12].length <= 2)
                    day = once(day, Number(m[12]));
                else
                    return undefined;
            }
            else if (m[13] !== undefined) {
                const word = m[13];
                if (words.months.has(word))
                    month = once(month, words.months.get(word));
                else if (words.days.has(word))
                    shift = once(shift, words.days.get(word));
                else if (word === "am" || word === "pm")
                    half = once(half, word);
                else if (word === "gmt" || word === "utc" || word === "z")
                    offset = once(offset, 0);
                else if (words.weekdays.has(word))
                    weekday = once(weekday, words.weekdays.get(word));
                else if (!FILLERS.has(word))
                    return undefined;
            }
            else if (m[14] === undefined) {
                return undefined;
            }
        }
    }
    catch {
        return undefined;
    }
    if (half !== undefined) {
        if (hour === undefined || hour < 1 || hour > 12)
            return undefined;
        hour = (hour % 12) + (half === "pm" ? 12 : 0);
    }
    if (hour !== undefined && (hour > 23 || minute > 59 || (second ?? 0) > 59))
        return undefined;
    const time = hour === undefined ? {} : { hour, minute, second };
    const now = today(clock);
    if (shift !== undefined) {
        if (day !== undefined || month !== undefined || year !== undefined)
            return undefined;
        const date = now.add({ days: shift });
        return out({ year: date.year, month: date.month, day: date.day, ...time }, clock, offset);
    }
    if (day === undefined && month === undefined && year === undefined && weekday !== undefined) {
        let date = now.subtract({ days: (now.dayOfWeek - weekday + 7) % 7 });
        if (hour !== undefined && moment({ year: date.year, month: date.month, day: date.day, ...time }, clock, offset) > clock.now)
            date = date.subtract({ days: 7 });
        return out({ year: date.year, month: date.month, day: date.day, ...time }, clock, offset);
    }
    if (day === undefined) {
        if (month !== undefined || year !== undefined || hour === undefined)
            return undefined;
        const w = { year: now.year, month: now.month, day: now.day, ...time };
        if (!out(w, clock, offset))
            return undefined;
        if (moment(w, clock, offset) <= clock.now)
            return out(w, clock, offset);
        const before = now.subtract({ days: 1 });
        return out({ ...w, year: before.year, month: before.month, day: before.day }, clock, offset);
    }
    if (month === undefined)
        return undefined;
    if (year !== undefined)
        return out({ year, month, day, ...time }, clock, offset);
    for (let y = now.year; y > now.year - 8; y--) {
        const w = { year: y, month, day, ...time };
        if (!realDate(w))
            continue;
        const future = hour === undefined
            ? Temporal.PlainDate.compare(Temporal.PlainDate.from({ year: y, month, day }), now) > 0
            : moment(w, clock, offset) > clock.now;
        if (!future)
            return out(w, clock, offset);
    }
    return undefined;
}
/** Why a read has no value for a field: the field's path and selector, never the page's text. */
export class MissingValue extends Error {
    reason;
    constructor(message, reason) {
        super(message);
        this.reason = reason;
    }
}
class Why {
    text;
    found;
    constructor(text, found) {
        this.text = text;
        this.found = found;
    }
}
const whereOf = (f) => f.storage !== undefined ? `the page's storage has no ${f.storage}` : f.css !== undefined ? `nothing matches ${f.up !== undefined ? `${f.css} inside ${f.up}` : f.css}` : f.page !== undefined ? `nothing on the page matches ${f.page}`
    : f.up !== undefined ? `no ancestor matches ${f.up}` : f.self !== undefined ? `the row does not match ${f.self}` : "";
function valueOf(f, raw, at) {
    if (f.get === "count" || f.get === "exists")
        return raw;
    if (raw === null || raw === undefined) {
        const attribute = f.get?.startsWith("@") ? f.get.slice(1) : undefined;
        const where = whereOf(f);
        return new Why(!attribute ? where : where ? `${where}, or it has no ${attribute}` : `the row has no ${attribute}`, false);
    }
    let text = String(raw);
    if (f.after !== undefined) {
        const i = text.indexOf(f.after);
        if (i < 0)
            return new Why(`the text has no ${JSON.stringify(f.after)}`, true);
        text = text.slice(i + f.after.length);
    }
    if (f.before !== undefined) {
        const i = text.indexOf(f.before);
        if (i < 0)
            return new Why(`the text has no ${JSON.stringify(f.before)}`, true);
        text = text.slice(0, i);
    }
    text = text.trim();
    if (!f.type || f.type === "text")
        return text;
    if (f.type === "markup")
        return paragraphText(text);
    const value = !text ? undefined
        : f.type === "number" ? toNumber(text) : f.type === "date" ? toDate(text, at.clock) : f.type === "host" ? hostOf(text, at.url)
            : URL.parse(text, at.url)?.href;
    return value ?? new Why(`the text is not ${f.type === "url" || f.type === "picture" || f.type === "host" ? "an address" : `a ${f.type}`}`, true);
}
/** One field's value: its first alternative with a value, else its default. Throws `MissingValue` naming the path. */
export function valueOfField(field, raws, at, path) {
    let why;
    for (const [i, f] of [field].flat().entries()) {
        if (f.each)
            return (raws[i] ?? []).map((row, j) => shape(f.each, row, at, `${path}[${j}]`));
        const value = valueOf(f, raws[i], at);
        if (!(value instanceof Why))
            return value;
        if (f.default !== undefined)
            return f.default;
        why ??= value;
    }
    if (!why.found && at.closedShadowRoot) {
        throw new MissingValue(`${path}: ${why.text}; the page holds a closed shadow root, which no reader can look into`, "closed-shadow-root");
    }
    throw new MissingValue(`${path}: ${why.text}`, "missing-value");
}
/** The result from the reader's raw values: each field's first alternative that gives a value. */
export function shape(fields, values, at, path = "") {
    return Object.fromEntries(Object.entries(fields).map(([name, field]) => {
        const where = path ? `${path}.${name}` : name;
        return [name, valueOfField(field, values[name] ?? [], at, where)];
    }));
}
/**
 * The account's name in a JSON body (source format 18): the first `path` that holds a non-empty text or a number,
 * trimmed; undefined when none does.
 */
export function jsonName(name, body) {
    for (const { path } of [name].flat()) {
        let value = body;
        for (const key of path.split(".")) {
            if (Array.isArray(value) && /^\d+$/.test(key))
                value = value[Number(key)];
            else if (value && typeof value === "object" && !Array.isArray(value) && Object.hasOwn(value, key))
                value = value[key];
            else
                value = undefined;
        }
        const text = typeof value === "string" ? value.trim() : typeof value === "number" && Number.isFinite(value) ? String(value) : "";
        if (text)
            return text;
    }
    return undefined;
}
