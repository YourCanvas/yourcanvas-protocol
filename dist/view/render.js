const SVG = "http://www.w3.org/2000/svg";
const HUES = ["#E8D3B0", "#C9DCEB", "#D9CDEA", "#CFE5D3", "#F1CFC7", "#E6E1D5"];
const DAY = 86_400_000;
const MAX_DATE_MS = 8.64e15;
const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls)
        n.className = cls;
    if (text !== undefined)
        n.textContent = text;
    return n;
};
/**
 * A drawn element's words set in place: its one text node rewritten, not replaced. A node replaced changes the page's
 * structure, which the `:has()` rules of a page restyle it whole for, each time; fit rewrites a cut text many times.
 */
const setWords = (n, words) => {
    const only = n.firstChild;
    if (only && only === n.lastChild && only.nodeType === 3 && words) {
        if (only.data !== words)
            only.data = words;
    }
    else
        n.textContent = words;
};
const svg = (tag, attrs) => {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs))
        n.setAttribute(k, String(v));
    return n;
};
function timeOf(value) {
    if (typeof value === "number")
        return { t: value, day: false };
    const day = /^\d{4}-\d{2}-\d{2}$/.test(value);
    return { t: Date.parse(day ? `${value}T12:00:00Z` : value), day };
}
function dayNumber(t, timeZone) {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
    return Math.round(Date.parse(`${parts}T00:00:00Z`) / DAY);
}
/**
 * How many decimals a number or an amount shows: its own `decimals` exactly (0 to 4, the least and the most the same, so
 * a column of them does not jump), else up to `most`.
 */
export const fractionDigits = (v, most) => v.decimals === undefined ? { maximumFractionDigits: most } : { minimumFractionDigits: v.decimals, maximumFractionDigits: v.decimals };
/**
 * A value written in the device's language: a number with its unit, an amount with its currency; a time as "09:30"
 * today, "Tue 2" within a week, "2 Dec" further, relative as "4h ago"; text as it is; a picture as nothing.
 */
export function formatValue(v, options = {}) {
    if (!v)
        return "";
    const lang = options.lang;
    if (v.as === "picture")
        return "";
    if (v.as === "number" && typeof v.value === "number") {
        try {
            return new Intl.NumberFormat(lang, v.unit ? { style: "unit", unit: v.unit, unitDisplay: "short", ...fractionDigits(v, 1) } : fractionDigits(v, 2)).format(v.value);
        }
        catch {
            return new Intl.NumberFormat(lang, fractionDigits(v, 2)).format(v.value);
        }
    }
    if (v.as === "amount" && typeof v.value === "number") {
        try {
            return new Intl.NumberFormat(lang, { style: "currency", currency: v.currency ?? "EUR", ...(v.decimals === undefined ? {} : fractionDigits(v, 2)) }).format(v.value);
        }
        catch {
            return String(v.value);
        }
    }
    if (v.as === "time" || v.as === "relative") {
        const { t, day } = timeOf(v.value);
        if (!Number.isFinite(t) || Math.abs(t) > MAX_DATE_MS)
            return String(v.value);
        const now = options.now ?? Date.now();
        if (v.as === "relative" && day) {
            const days = dayNumber(t, "UTC") - dayNumber(now, options.timeZone);
            return new Intl.RelativeTimeFormat(lang, { numeric: "auto", style: "narrow" }).format(days, "day");
        }
        if (v.as === "relative") {
            const s = (t - now) / 1000;
            const [n, unit] = Math.abs(s) < 3600 ? [Math.round(s / 60), "minute"] : Math.abs(s) < 86400 ? [Math.round(s / 3600), "hour"] : [Math.round(s / 86400), "day"];
            return new Intl.RelativeTimeFormat(lang, { numeric: "auto", style: "narrow" }).format(n, unit);
        }
        const tz = day ? "UTC" : options.timeZone;
        const off = dayNumber(t, tz) - dayNumber(now, options.timeZone);
        if (off === 0 && !day)
            return new Intl.DateTimeFormat(lang, { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(t);
        if (Math.abs(off) < 7)
            return new Intl.DateTimeFormat(lang, day ? { timeZone: tz, weekday: "short", day: "numeric" } : { timeZone: tz, weekday: "short", hour: "2-digit", minute: "2-digit" }).format(t);
        return new Intl.DateTimeFormat(lang, { timeZone: tz, day: "numeric", month: "short" }).format(t);
    }
    return String(v.value);
}
const separator = (text) => /^[\s·•,;:\-–—/|]+$/u.test(text);
function partText(part, options) {
    if ("text" in part)
        return { text: part.text, value: part.text === "" };
    if ("value" in part)
        return { text: formatValue(part.value, options), value: true };
    if ("local" in part)
        return { text: options.locals?.[part.local] ?? "", value: true };
    return { text: options.widgetValue?.(part.widget.placement, part.widget.field) ?? "", value: true };
}
/**
 * The words of a list of parts: fixed words, values, local values and another widget's. A value that is empty takes the
 * separator beside it along (the one before it, or after it when it comes first); fixed words stay otherwise.
 */
export function partsText(parts, options = {}) {
    const out = [];
    let dropNext = false;
    for (const part of parts) {
        const p = partText(part, options);
        if (p.value && p.text === "") {
            const last = out.at(-1);
            if (last && !last.value && separator(last.text))
                out.pop();
            else if (!last)
                dropNext = true;
            continue;
        }
        if (dropNext && !p.value && separator(p.text)) {
            dropNext = false;
            continue;
        }
        dropNext = false;
        out.push(p);
    }
    return out.map((p) => p.text).join("");
}
const initials = (name) => name.replace(/^u\//, "").split(/[\s_.-]+/).filter(Boolean).slice(0, 2).map((w) => [...w][0].toUpperCase()).join("");
const hue = (s) => HUES[[...s].reduce((a, c) => a + c.codePointAt(0), 0) % HUES.length];
const toneClass = (tone) => (typeof tone === "string" ? ` yc-tn-${tone}` : "");
const SYMBOL_PATHS = {
    mail: "M3 6h18v12H3zM3 7l9 6 9-6", chat: "M4 5h16v11H9l-5 4z", bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20h4", star: "m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
    heart: "M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z", alert: "M12 3 2 20h20zM12 10v4M12 17v.5", check: "m5 12 5 5 9-10",
    clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2", calendar: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4", pin: "M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12zM12 7a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
    sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5", cloud: "M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 18z",
    rain: "M7 14h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 14zM8 17l-1 3M12 17l-1 3M16 17l-1 3", snow: "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9",
    wind: "M3 9h12a3 3 0 1 0-3-3M3 15h16a3 3 0 1 1-3 3", train: "M7 3h10a2 2 0 0 1 2 2v10a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V5a2 2 0 0 1 2-2zM5 11h14M8 21l2-3M16 21l-2-3",
    car: "M4 16V12l2-5h12l2 5v4zM4 16v2M20 16v2M7 13h.5M16.5 13h.5", bike: "M6 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15l4-7h5l3 7M10 8 8 5", home: "M4 11 12 4l8 7v9H4zM10 20v-6h4v6",
    money: "M3 7h18v10H3zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4z", cart: "M3 4h3l2 11h11l2-8H7M10 20h.5M17 20h.5", chart: "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3",
    code: "m9 8-4 4 4 4M15 8l4 4-4 4", link: "M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1", person: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21a8 8 0 0 1 16 0",
    people: "M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2 20a7 7 0 0 1 14 0M16 5.5a3.5 3.5 0 0 1 0 6.5M18 14a6 6 0 0 1 4 6", doc: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
    photo: "M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5M15 9h.5", music: "M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z", play: "M7 4v16l13-8z",
};
function picture(url, cls) {
    return url ? pictureOf(url, cls) : el("span", `${cls} yc-quiet`);
}
function pictureOf(url, cls) {
    const img = el("img", cls);
    img.alt = "";
    img.src = url;
    return img;
}
function hideFailed(img) {
    img.addEventListener("error", () => {
        if (!img.closest(".yc-it") && img.closest(".yc-view")?.dataset.fitted === undefined)
            img.hidden = true;
    }, { once: true });
}
const later = (options, id) => options.later ? (id === undefined ? {} : { id }) : { ...(id === undefined ? {} : { url: options.picture?.(id) }) };
const moreWords = (own, n, options) => (own?.includes("{n}") ? own : options.words?.more ?? "{n} more").replaceAll("{n}", new Intl.NumberFormat(options.lang).format(n));
const firstHead = (node, options) => {
    if (node.type === "text" && node.role === "head")
        return partsText(node.parts, options).trim();
    if ("children" in node && Array.isArray(node.children)) {
        for (const c of node.children) {
            const found = firstHead(c, options);
            if (found)
                return found;
        }
    }
    return "";
};
const drawnAs = new WeakMap();
/**
 * The view drawn into `el` (its content replaced), with the elements a list's fit needs marked; the view's root element.
 * An item with a key that is drawn as it was keeps its element, so a list that grows or comes back keeps what it shows.
 */
export function renderView(view, into, options = {}) {
    const peer = options.peer?.trim() || firstHead(view, options);
    const drawing = { ...options, ...(peer && options.peer !== peer ? { peer } : {}), later: true };
    const root = block(view, drawing, false);
    root.classList.add("yc-view");
    if (options.lang)
        root.lang = options.lang;
    const was = into.firstElementChild?.matches(".yc-view") ? into.firstElementChild : undefined;
    const had = new Map();
    for (const old of was?.querySelectorAll("[data-key]") ?? [])
        if (drawnAs.has(old))
            had.set(old.dataset.key, old);
    const clips = new Map();
    for (const v of was?.querySelectorAll("video[data-clip]") ?? [])
        clips.set(v.dataset.clip, [...(clips.get(v.dataset.clip) ?? []), v]);
    for (const item of root.querySelectorAll("[data-key]")) {
        if (!root.contains(item))
            continue;
        const drawn = shapeOf(item);
        const old = had.get(item.dataset.key);
        if (old && drawnAs.get(old) === drawn)
            (had.delete(item.dataset.key), item.replaceWith(old));
        else
            drawnAs.set(item, drawn);
    }
    for (const v of root.querySelectorAll("video[data-clip]")) {
        const old = clips.get(v.dataset.clip)?.shift();
        if (old && !root.contains(old) && old.hasAttribute("controls") === v.hasAttribute("controls"))
            v.replaceWith(old);
    }
    into.replaceChildren(root);
    showPictures(into, options.picture);
    const drawn = into.firstElementChild ?? root;
    mark(drawn);
    return drawn;
}
function shapeOf(n) {
    if (n.nodeType !== 1)
        return JSON.stringify(n.textContent ?? "");
    const e = n;
    return `<${e.localName}${[...e.attributes].map((a) => ` ${a.name}=${JSON.stringify(a.value)}`).join("")}>${[...e.childNodes].map(shapeOf).join("")}</>`;
}
/**
 * Puts each picture `picture` has an address for into the place a view drawn into `into` keeps for it, and leaves
 * those already in: a client calls it as its pictures arrive, so nothing else of the view is drawn again.
 */
export function showPictures(into, picture) {
    if (!picture)
        return;
    for (const v of into.querySelectorAll("video[data-clip]")) {
        const url = v.getAttribute("src") ? undefined : picture(v.dataset.clip);
        if (url)
            v.src = url;
    }
    for (const at of into.querySelectorAll("[data-picture]")) {
        const url = picture(at.dataset.picture);
        if (!url)
            continue;
        if (at.classList.contains("yc-av")) {
            if (at.querySelector(".yc-av-img"))
                continue;
            at.textContent = "";
            at.style.removeProperty("background");
            if (!at.getAttribute("style"))
                at.removeAttribute("style");
            at.append(pictureOf(url, "yc-av-img"));
        }
        else if (at.localName === "span") {
            const img = pictureOf(url, "");
            for (const { name, value } of at.attributes)
                img.setAttribute(name, value);
            img.classList.remove("yc-quiet");
            at.replaceWith(img);
            hideFailed(img);
        }
    }
}
/**
 * view.css reads classes where a `:has()` would otherwise read `hidden`, which restyles the whole page each time fit
 * hides or shows a block.
 */
function mark(root) {
    for (const n of root.querySelectorAll(".yc-red, .yc-red-in"))
        n.classList.remove("yc-red", "yc-red-in");
    for (const t of root.querySelectorAll(".yc-tl .yc-it.yc-past :is(.yc-t, .yc-badge, .yc-delta).yc-tn-bad")) {
        const hid = t.closest("[hidden]");
        if (hid && root.contains(hid))
            continue;
        t.classList.add("yc-red");
        for (let box = t.parentElement; box && root.contains(box); box = box.parentElement)
            box.classList.add("yc-red-in");
    }
}
function block(node, options, inItem) {
    const n = draw(node, options, inItem);
    n.dataset.b = node.type;
    if (node.grow)
        n.classList.add("yc-grow");
    if (node.priority)
        n.dataset.priority = node.priority;
    if (node.slot)
        n.dataset.slot = node.slot;
    if (node.at !== undefined)
        n.dataset.at = String(node.at);
    if (node.tap === "open" || node.tap === "run") {
        n.dataset.tap = node.tap;
        n.classList.add("yc-tap");
    }
    else if (node.tap && typeof node.tap === "object" && /^https?:\/\//i.test(node.tap.link)) {
        n.dataset.tap = "link";
        n.dataset.href = node.tap.link;
        n.classList.add("yc-tap");
    }
    return n;
}
const kids = (box, children, options, inItem) => {
    for (const c of children)
        box.append(block(c, options, inItem));
    return box;
};
function draw(node, options, inItem) {
    switch (node.type) {
        case "col": return kids(el("div", `yc-col yc-g-${node.gap ?? "sm"}${node.align ? ` yc-al-${node.align}` : ""}`), node.children, options, inItem);
        case "quote": return kids(el("div", `yc-col yc-quote yc-g-${node.gap ?? "xs"}`), node.children, options, inItem);
        case "pictures": {
            const box = el("div", "yc-pics");
            box.dataset.n = String(node.pictures.length);
            for (const p of node.pictures) {
                const { url, id } = later(options, typeof p.value === "string" ? p.value : undefined);
                const img = picture(url, "yc-img yc-pic");
                if (id !== undefined)
                    img.dataset.picture = id;
                box.append(img);
            }
            return box;
        }
        case "row": return kids(el("div", `yc-row yc-g-${node.gap ?? "sm"}${node.align ? ` yc-al-${node.align}` : ""}${node.wrap ? " yc-wrap" : ""}`), node.children, options, inItem);
        case "grid": {
            const g = kids(el("div", `yc-grid yc-g-${node.gap ?? "sm"}`), node.children, options, inItem);
            g.style.setProperty("--cols", String(node.columns ?? 2));
            return g;
        }
        case "repeat":
        case "timeline": return list(node, options);
        case "thread": return thread(node, options);
        case "text": {
            const t = el("div", `yc-t yc-r-${node.role}${toneClass(node.tone)}`, partsText(node.parts, options));
            if (node.role === "figure")
                figureUnits(t, node.parts, options);
            if (node.lines) {
                t.dataset.lines = String(node.lines);
                t.style.setProperty("--lines", String(node.lines));
                t.classList.add("yc-clamp");
            }
            return t;
        }
        case "badge": return el("span", `yc-badge${toneClass(node.tone)}`, partsText(node.parts, options));
        case "dot": return el("i", `yc-dot${toneClass(node.tone)}`);
        case "delta": {
            const v = node.value && typeof node.value.value === "number" ? node.value.value : NaN;
            const way = v > 0 ? "up" : v < 0 ? "down" : "";
            const d = el("span", `yc-delta${way ? (way === node.better ? " yc-tn-good" : " yc-tn-bad") : ""}`);
            if (way) {
                const s = svg("svg", { width: 10, height: 10, viewBox: "0 0 10 10", "aria-hidden": "true" });
                s.append(svg("path", { d: way === "down" ? "M5 8.5 1 3h8z" : "M5 1.5 9 7H1z", fill: "currentColor" }));
                d.append(s);
            }
            const abs = node.value && Number.isFinite(v) ? { ...node.value, value: Math.abs(v) } : node.value;
            d.append(el("span", "", [formatValue(abs, options), node.than].filter(Boolean).join(" ")));
            return d;
        }
        case "avatar": {
            const name = formatValue(node.name, options);
            const { url, id } = later(options, node.picture && typeof node.picture.value === "string" ? node.picture.value : undefined);
            const a = el("span", `yc-av yc-av-${node.size}${toneClass(node.tone)}`);
            if (id !== undefined)
                a.dataset.picture = id;
            if (url)
                a.append(picture(url, "yc-av-img"));
            else {
                a.textContent = initials(name);
                a.style.background = hue(name);
            }
            return a;
        }
        case "image": {
            const { url, id } = node.photo ? { url: options.photo?.(node.photo), id: undefined } : later(options, node.picture && typeof node.picture.value === "string" ? node.picture.value : undefined);
            const img = picture(url, `yc-img yc-img-${node.fit}`);
            if (id !== undefined)
                img.dataset.picture = id;
            if (url)
                hideFailed(img);
            return img;
        }
        case "icon": {
            if (node.symbol && SYMBOL_PATHS[node.symbol]) {
                const s = svg("svg", { class: "yc-icon", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" });
                s.append(svg("path", { d: SYMBOL_PATHS[node.symbol] }));
                return s;
            }
            const site = formatValue(node.site ?? null, options);
            const url = site ? options.site?.(site) : undefined;
            if (url)
                return picture(url, "yc-icon yc-icon-site");
            return el("span", "yc-icon yc-icon-letter", [...site.replace(/^https?:\/\/(www\.)?/i, "")][0]?.toUpperCase() ?? "");
        }
        case "spark": return spark(node.points);
        case "bars": return bars(node, options);
        case "meter": return meter(node, options);
        case "table": return table(node, options);
        case "check": {
            const c = el("div", `yc-check${node.done ? " yc-on" : ""}`);
            c.dataset.check = node.done ? "done" : "open";
            const box = el("i", "yc-box");
            if (node.done) {
                const s = svg("svg", { width: 12, height: 12, viewBox: "0 0 10 10", "aria-hidden": "true" });
                s.append(svg("path", { d: "m2 5.2 2 2 4-4.4", fill: "none", stroke: "currentColor", "stroke-width": 1.8, "stroke-linecap": "round" }));
                box.append(s);
            }
            c.append(box, el("span", "yc-t yc-r-body", partsText(node.parts, options)));
            return c;
        }
        case "button": {
            const b = el("button", "yc-btn", node.text);
            b.type = "button";
            b.dataset.button = "";
            b.dataset.tap = "run";
            return b;
        }
        case "input": return field(node, options);
        case "ask": {
            const a = el("div", "yc-ask");
            a.dataset.ask = "";
            const b = el("button", "yc-ask-go", options.words?.review ?? "Review");
            b.type = "button";
            a.append(el("span", "yc-ask-t", partsText(node.parts, options)), b);
            return a;
        }
        default: {
            const none = el("span");
            none.hidden = true;
            return none;
        }
    }
}
let fields = 0;
const nearMost = (most) => Math.max(20, Math.ceil(most / 10));
function field(node, options) {
    const box = el("div", "yc-input");
    box.dataset.input = node.name;
    box.dataset.for = node.for;
    const id = `yc-in-${++fields}`;
    const label = el("label", "yc-input-l", node.label);
    label.htmlFor = id;
    const one = node.lines === 1;
    const f = el(one ? "input" : "textarea", "yc-input-f");
    if (one)
        f.type = "text";
    else
        f.rows = node.lines;
    f.id = id;
    f.name = node.name;
    f.maxLength = node.most;
    f.autocomplete = "off";
    f.spellcheck = true;
    f.enterKeyHint = node.for === "ai" ? "send" : "enter";
    f.value = options.typed?.[node.name] ?? node.text;
    const foot = el("div", "yc-input-ft");
    const count = el("span", "yc-input-n");
    count.id = `${id}-n`;
    count.setAttribute("aria-live", "polite");
    f.setAttribute("aria-describedby", count.id);
    const counted = () => {
        const left = node.most - [...f.value].length;
        setWords(count, left <= nearMost(node.most) ? `${[...f.value].length} / ${node.most}` : "");
    };
    counted();
    f.addEventListener("input", counted);
    const go = el("button", "yc-btn yc-input-go", node.for === "ai" ? options.words?.again ?? "Ask again" : options.words?.act ?? "Save");
    go.type = "button";
    go.dataset.submit = "";
    foot.append(count, go);
    box.append(label, f, foot);
    return box;
}
function figureUnits(t, parts, options) {
    const one = parts.length === 1 && "value" in parts[0] ? parts[0].value : null;
    if (!one || one.as !== "number" || typeof one.value !== "number" || !one.unit)
        return;
    let pieces;
    try {
        pieces = new Intl.NumberFormat(options.lang, { style: "unit", unit: one.unit, unitDisplay: "short", ...fractionDigits(one, 1) }).formatToParts(one.value);
    }
    catch {
        return;
    }
    const u = pieces.findIndex((p) => p.type === "unit");
    if (u < 0)
        return;
    const lo = u > 0 && pieces[u - 1].type === "literal" ? u - 1 : u;
    const hi = u < pieces.length - 1 && pieces[u + 1].type === "literal" ? u + 1 : u;
    const text = (from, to) => pieces.slice(from, to).map((p) => p.value).join("");
    if (text(0, pieces.length) !== t.textContent)
        return;
    t.replaceChildren(document.createTextNode(text(0, lo)), el("span", "yc-unit", text(lo, hi + 1)), document.createTextNode(text(hi + 1, pieces.length)));
}
function marked(it, item) {
    if (item.key === undefined)
        return;
    it.dataset.key = item.key;
    if (item.opens !== false) {
        it.dataset.tap = "open";
        it.classList.add("yc-tap");
    }
    if (item.aside)
        it.dataset.aside = item.aside;
}
function list(node, options) {
    const tl = node.type === "timeline";
    const repeat = node;
    const box = el("div", `yc-list${tl ? " yc-tl" : ""}${!tl && repeat.divide ? " yc-div" : ""}${node.fill ? " yc-fill" : ""}`);
    box.dataset.total = String(node.total);
    if (node.more)
        box.dataset.more = node.more;
    const items = el("div", `yc-items yc-g-${!tl && repeat.gap ? repeat.gap : "sm"}`);
    if (!tl && repeat.columns) {
        items.classList.add("yc-cols");
        items.style.setProperty("--cols", String(repeat.columns));
    }
    const next = tl ? node.items.findIndex((i) => !i.past) : -1;
    node.items.forEach((item, i) => {
        const it = el("div", `yc-it${tl && item.past ? " yc-past" : ""}${i === next ? " yc-next" : ""}`);
        marked(it, item);
        if (tl) {
            const rail = el("span", "yc-rail", formatValue(item.time ?? null, options));
            const body = block(item.block, options, true);
            body.classList.add("yc-grow");
            it.classList.add("yc-row", "yc-g-sm", "yc-al-start");
            it.append(rail, body);
        }
        else
            it.append(block(item.block, options, true));
        items.append(it);
    });
    box.append(items);
    if (node.items.length === 0)
        box.append(el("div", "yc-empty", node.empty ?? ""));
    else if (node.total > node.items.length)
        box.append(el("div", "yc-more", moreWords(node.more, node.total - node.items.length, options)));
    return box;
}
const upFirst = (words, lang) => (words ? `${words[0].toLocaleUpperCase(lang)}${words.slice(1)}` : words);
function dayWords(day, options) {
    const off = day - dayNumber(options.now ?? Date.now(), options.timeZone);
    const noon = day * DAY + DAY / 2;
    if (off === 0 || off === -1)
        return upFirst(new Intl.RelativeTimeFormat(options.lang, { numeric: "auto" }).format(off, "day"), options.lang);
    if (off < 0 && off > -7)
        return upFirst(new Intl.DateTimeFormat(options.lang, { timeZone: "UTC", weekday: "long" }).format(noon), options.lang);
    const thisYear = new Date(noon).getUTCFullYear() === new Date(dayNumber(options.now ?? Date.now(), options.timeZone) * DAY).getUTCFullYear();
    return new Intl.DateTimeFormat(options.lang, { timeZone: "UTC", day: "numeric", month: "long", ...(thisYear ? {} : { year: "numeric" }) }).format(noon);
}
function thread(node, options) {
    const box = el("div", "yc-thread");
    box.dataset.total = String(node.total);
    const older = node.total - node.messages.length;
    if (older > 0)
        box.append(el("div", "yc-th-more", moreWords(node.more, older, options)));
    if (node.messages.length === 0) {
        box.append(el("div", "yc-empty", node.empty ?? ""));
        return box;
    }
    const tz = options.timeZone;
    const times = node.messages.map((m) => {
        if (!m.at)
            return null;
        const { t, day } = timeOf(m.at.value);
        return Number.isFinite(t) && Math.abs(t) <= MAX_DATE_MS ? { t, day } : null;
    });
    let last = null;
    const known = times.map((x) => (last = x ? dayNumber(x.t, x.day ? "UTC" : tz) : last));
    const firstDay = known.find((d) => d !== null) ?? null;
    const days = known.map((d) => d ?? firstDay);
    let writer = "";
    const who = node.messages.map((m) => (m.mine ? "" : (writer = formatValue(m.sender, options) || writer)));
    const others = new Set(node.messages.filter((m) => !m.mine).map((m) => formatValue(m.sender, options)).filter(Boolean));
    const named = node.group === true || others.size > 1;
    const peer = !named ? options.peer?.trim() ?? "" : "";
    const faces = named && node.messages.some((m) => m.avatar !== undefined);
    if (faces)
        box.classList.add("yc-th-faces");
    const clock = new Intl.DateTimeFormat(options.lang, { timeZone: tz, hour: "2-digit", minute: "2-digit" });
    const joins = (a, b) => b < node.messages.length && days[a] === days[b] && node.messages[a].mine === node.messages[b].mine && who[a] === who[b];
    const items = el("div", "yc-th-items");
    node.messages.forEach((m, i) => {
        const day = days[i];
        if (day !== null && (i === 0 || day !== days[i - 1]))
            items.append(el("div", "yc-th-day", dayWords(day, options)));
        const first = i === 0 || !joins(i - 1, i);
        const it = el("div", `yc-th-m ${m.mine ? "yc-th-mine" : "yc-th-theirs"}${first ? " yc-th-first" : ""}${joins(i, i + 1) ? "" : " yc-th-last"}`);
        const at = times[i] && !times[i].day ? clock.format(times[i].t) : "";
        const name = [m.mine ? options.words?.you ?? "You" : who[i] || peer, [day === null ? "" : dayWords(day, options), at].filter(Boolean).join(" ")].filter(Boolean).join(", ");
        if (name) {
            it.setAttribute("role", "group");
            it.setAttribute("aria-label", name);
        }
        const own = m.mine ? "" : formatValue(m.sender, options);
        if (!m.mine && first && named && (own || (i > 0 && !node.messages[i - 1].mine)) && who[i]) {
            const line = el("div", "yc-th-who", who[i]);
            line.setAttribute("aria-hidden", "true");
            it.append(line);
        }
        if (faces && !m.mine && first) {
            const face = faceOf(m.avatar ?? null, who[i] ?? "", options);
            face.setAttribute("aria-hidden", "true");
            it.append(face);
        }
        const bubble = el("div", "yc-th-b");
        const words = formatValue(m.text, options);
        const shown = bubbleMedia(m, formatValue(m.media, options), options);
        if (shown)
            (bubble.append(shown), bubble.classList.add("yc-th-with"));
        const media = words.trim() || shown ? "" : formatValue(m.media, options);
        if (media || words.trim() || !shown)
            bubble.append(el("span", `yc-th-t${media ? " yc-th-media" : ""}`, media || words));
        else
            bubble.classList.add("yc-th-bare");
        if (at) {
            const stamp = el("span", "yc-th-at", at);
            stamp.setAttribute("aria-hidden", "true");
            bubble.append(stamp);
        }
        it.append(bubble);
        items.append(it);
    });
    box.append(items);
    return box;
}
function faceOf(avatar, name, options) {
    const { url, id } = later(options, avatar && typeof avatar.value === "string" ? avatar.value : undefined);
    const a = el("span", "yc-av yc-av-sm yc-th-face");
    if (id !== undefined)
        a.dataset.picture = id;
    if (url)
        a.append(picture(url, "yc-av-img"));
    else {
        a.textContent = initials(name);
        a.style.background = hue(name);
    }
    return a;
}
function bubbleMedia(m, label, options) {
    const ids = (m.pictures?.length ? m.pictures : m.picture ? [m.picture] : []).flatMap((v) => (typeof v.value === "string" ? [v.value] : []));
    const clip = m.clip && typeof m.clip.value === "string" ? m.clip.value : undefined;
    const still = (cls, id) => {
        const got = later(options, id);
        const img = picture(got.url, cls);
        if (got.id !== undefined)
            img.dataset.picture = got.id;
        if (label)
            (img.setAttribute("role", "img"), img.setAttribute("aria-label", label));
        return img;
    };
    if (!m.motion && !clip) {
        if (ids.length === 1)
            return still("yc-th-img", ids[0]);
        if (ids.length === 0)
            return undefined;
        const grid = el("div", "yc-pics yc-th-pics");
        grid.dataset.n = String(ids.length);
        for (const id of ids)
            grid.append(still("yc-img yc-pic", id));
        return grid;
    }
    const box = el("div", "yc-th-pic");
    box.append(still("yc-th-img", ids[0]));
    const gif = m.motion === "gif";
    const mark = el("span", "yc-th-play yc-th-still");
    mark.setAttribute("aria-hidden", "true");
    const s = svg("svg", { viewBox: "0 0 24 24", width: 18, height: 18 });
    s.append(svg("path", { d: SYMBOL_PATHS.play, fill: "currentColor" }));
    mark.append(s);
    const length = gif ? "GIF" : formatValue(m.duration ?? null, options).trim();
    if (length)
        mark.append(el("span", "", length));
    const opens = (into) => {
        if (!m.link)
            return;
        into.dataset.tap = "link";
        into.dataset.href = m.link;
        into.classList.add("yc-tap");
        into.querySelector(".yc-th-play")?.classList.remove("yc-th-still");
    };
    if (clip) {
        const v = el("video", "yc-th-clip");
        v.dataset.clip = clip;
        v.playsInline = true;
        v.setAttribute("playsinline", "");
        v.preload = "metadata";
        const calm = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (gif && !calm) {
            v.muted = true;
            v.setAttribute("muted", "");
            v.loop = true;
            v.setAttribute("loop", "");
            v.autoplay = true;
            v.setAttribute("autoplay", "");
            v.tabIndex = 0;
            v.setAttribute("role", "button");
            const toggle = () => {
                if (v.paused)
                    void v.play()?.catch(() => { });
                else
                    v.pause();
            };
            v.addEventListener("click", toggle);
            v.addEventListener("keydown", (e) => {
                if (e.key !== "Enter" && e.key !== " ")
                    return;
                e.preventDefault();
                toggle();
            });
            v.addEventListener("pause", () => (v.dataset.paused = ""));
            v.addEventListener("play", () => delete v.dataset.paused);
        }
        else
            v.setAttribute("controls", "");
        if (label)
            v.setAttribute("aria-label", label);
        const ready = () => (v.dataset.ready = "");
        v.addEventListener("loadeddata", ready, { once: true });
        v.addEventListener("play", ready, { once: true });
        v.addEventListener("error", () => {
            const into = v.parentElement;
            v.remove();
            if (!into || !m.link)
                return;
            opens(into);
            into.tabIndex = 0;
            into.setAttribute("role", "link");
            into.setAttribute("aria-label", `${label || length} (${URL.parse(m.link)?.host ?? ""})`.trim());
        }, { once: true });
        box.append(v);
        const { url } = later(options, clip);
        if (url)
            v.src = url;
    }
    box.append(mark);
    if (!clip)
        opens(box);
    return box;
}
function spark(points) {
    const nums = points.map((p) => (p && typeof p.value === "number" ? p.value : NaN)).filter(Number.isFinite);
    const box = el("div", "yc-spark-box");
    if (nums.length < 2)
        return box;
    const w = 100;
    const h = 40;
    const max = Math.max(...nums);
    const min = Math.min(...nums);
    const xy = nums.map((v, i) => [(i * w) / (nums.length - 1), h - 4 - ((v - min) / (max - min || 1)) * (h - 10)]);
    const d = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
    const s = svg("svg", { class: "yc-spark", viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: "none", "aria-hidden": "true" });
    s.append(svg("path", { class: "yc-ar", d: `${d} L${w} ${h} L0 ${h} Z` }), svg("path", { class: "yc-ln", d }));
    box.append(s);
    return box;
}
/**
 * Where bars stand, in percent of the chart's height from its foot: the scale spans the smallest value or zero to the
 * largest or zero, and each bar grows from the zero line, up for a value above zero and down for one below it; `from`
 * is where its foot is. With no value below zero the zero line is the foot and a bar is at least 3% tall, so a zero
 * still shows; with one below zero every bar is in proportion, so none crosses the line.
 */
export function barScale(nums) {
    const max = Math.max(0, ...nums);
    const min = Math.min(0, ...nums);
    const span = max - min || 1;
    const zero = ((0 - min) / span) * 100;
    return {
        zero,
        bars: nums.map((v) => {
            const size = (Math.abs(v) / span) * 100;
            return v < 0 ? { from: zero - size, size, neg: true } : { from: zero, size: min < 0 ? size : Math.max(3, size), neg: false };
        }),
    };
}
function bars(node, options) {
    const box = el("div", "yc-bars-box");
    const nums = node.bars.map((b) => (b.value && typeof b.value.value === "number" ? b.value.value : 0));
    const scale = barScale(nums);
    const row = el("div", "yc-bars");
    scale.bars.forEach((at, i) => {
        const bar = el("i", toneClass(node.bars[i].tone).trim());
        bar.style.height = `${at.size}%`;
        if (at.from > 0)
            bar.style.bottom = `${at.from}%`;
        if (at.neg)
            bar.dataset.neg = "";
        row.append(bar);
    });
    if (scale.zero > 0) {
        const zero = el("span", "yc-bars-zero");
        zero.style.bottom = `${scale.zero}%`;
        row.append(zero);
    }
    box.append(row);
    if (node.labels) {
        const labels = el("div", "yc-bars-lb");
        const clockTimes = node.bars.map((b) => (b.label?.as === "time" ? timeOf(b.label.value) : null));
        const timed = clockTimes.some((x) => x !== null) && node.bars.every((b, i) => !b.label || (clockTimes[i] !== null && !clockTimes[i].day && Number.isFinite(clockTimes[i].t) && Math.abs(clockTimes[i].t) <= MAX_DATE_MS));
        if (timed) {
            const tz = options.timeZone;
            const days = clockTimes.map((x) => (x ? dayNumber(x.t, tz) : null));
            const validDays = days.filter((d) => d !== null);
            const span = validDays.length ? Math.max(...validDays) - Math.min(...validDays) : 0;
            const hourFmt = new Intl.DateTimeFormat(options.lang, { timeZone: tz, hour: "2-digit", minute: "2-digit" });
            const dayFmt = new Intl.DateTimeFormat(options.lang, span < 7 ? { timeZone: tz, weekday: "short" } : { timeZone: tz, day: "numeric", month: "short" });
            let prevDay = null;
            node.bars.forEach((b, i) => {
                const c = clockTimes[i];
                if (!c) {
                    labels.append(el("span", "", ""));
                    return;
                }
                const hour = hourFmt.format(c.t).replace(/:00(?=\s|$)/, "");
                const day = days[i];
                const dayLabel = dayFmt.format(c.t);
                const s = el("span", "", prevDay !== null && day !== prevDay ? `${dayLabel} ${hour}` : hour);
                prevDay = day;
                s.dataset.hour = hour;
                s.dataset.day = String(day);
                s.dataset.dayLabel = dayLabel;
                labels.append(s);
            });
        }
        else {
            for (const b of node.bars)
                labels.append(el("span", "", formatValue(b.label, options)));
        }
        box.append(labels);
    }
    return box;
}
function meter(node, options) {
    const v = node.value && typeof node.value.value === "number" ? node.value.value : 0;
    const most = typeof node.max.value === "number" && node.max.value > 0 ? node.max.value : 100;
    const share = Math.max(0, Math.min(1, v / most));
    if (node.style === "ring") {
        const ring = el("div", `yc-ring${toneClass(node.tone)}`);
        const s = svg("svg", { viewBox: "0 0 64 64", "aria-hidden": "true" });
        const r = 27;
        const c = 2 * Math.PI * r;
        s.append(svg("circle", { class: "yc-tr", cx: 32, cy: 32, r }), svg("circle", { class: "yc-vl", cx: 32, cy: 32, r, "stroke-dasharray": `${(share * c).toFixed(2)} ${c.toFixed(2)}`, transform: "rotate(-90 32 32)" }));
        ring.append(s, el("b", "", new Intl.NumberFormat(options.lang, { style: "percent", maximumFractionDigits: 0 }).format(share)));
        return ring;
    }
    const m = el("div", `yc-meter${toneClass(node.tone)}`);
    const fill = el("i");
    fill.style.width = `${(share * 100).toFixed(1)}%`;
    m.append(fill);
    return m;
}
function table(node, options) {
    const box = el("div", `yc-list yc-table${node.divide ? " yc-div" : ""}`);
    box.dataset.total = String(node.total);
    if (node.more)
        box.dataset.more = node.more;
    const cols = node.columns.length;
    const head = el("div", "yc-tr yc-th");
    const number = (cell) => cell?.as === "number" || cell?.as === "amount";
    node.columns.forEach((c, i) => {
        const cells = node.rows.map((r) => r.cells[i]).filter((cell) => cell != null && cell.value !== "");
        const h = el("span", `yc-td yc-t yc-r-kicker${cells.length > 0 && cells.every(number) ? " yc-num" : ""}`, c.header);
        h.dataset.col = String(i);
        if (c.priority)
            h.dataset.priority = c.priority;
        head.append(h);
    });
    const items = el("div", "yc-items");
    for (const row of node.rows) {
        const r = el("div", "yc-tr yc-it");
        marked(r, row);
        row.cells.forEach((cell, i) => {
            const td = el("span", `yc-td yc-t yc-r-body${toneClass(row.tones[i])}${number(cell) ? " yc-num" : ""}`, formatValue(cell, options));
            td.dataset.col = String(i);
            if (node.columns[i].priority)
                td.dataset.priority = node.columns[i].priority;
            r.append(td);
        });
        items.append(r);
    }
    box.style.setProperty("--cols", String(cols));
    box.append(head, items);
    if (node.rows.length === 0)
        box.append(el("div", "yc-empty", node.empty ?? ""));
    else if (node.total > node.rows.length)
        box.append(el("div", "yc-more", moreWords(node.more, node.total - node.rows.length, options)));
    return box;
}
/**
 * A widget's shell with its view: `.yc-w` (a card in the look, or bare for a text widget), its header (mark, label, sub,
 * a count for what its lists could not show, fresh), its body with the view, its foot; fitted to its box. `into` gets it.
 */
export function renderWidget(view, into, header = {}, options = {}) {
    const w = el("div", `yc-w${header.bare ? " yc-bare" : ""}`);
    if (options.lang)
        w.lang = options.lang;
    if (header.label) {
        const hd = el("div", "yc-w-hd");
        if (header.mark) {
            const mark = el("span", "yc-mark");
            mark.append(header.mark);
            hd.append(mark);
        }
        hd.append(el("span", "yc-lb", header.label));
        if (header.sub)
            hd.append(el("span", "yc-sb", header.sub));
        const count = el("span", "yc-cnt");
        count.dataset.count = "";
        count.hidden = true;
        hd.append(count);
        if (header.fresh)
            hd.append(el("span", "yc-fr", header.fresh));
        w.append(hd);
    }
    const body = el("div", "yc-w-bd");
    renderView(view, body, options);
    w.append(body);
    if (header.foot)
        w.append(el("div", "yc-w-ft yc-t yc-r-meta", header.foot));
    into.replaceChildren(w);
    fit(w, options);
    return w;
}
/**
 * Whether a text runs past its lines: by more than its glyphs may, since big type set tighter than its height (a figure,
 * a display line) reaches a little past its line box without a line more.
 */
export function textCut(t) {
    const style = getComputedStyle(t);
    const line = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2 || 17;
    const clamp = parseInt(style.getPropertyValue("-webkit-line-clamp"), 10);
    if (Number.isFinite(clamp) && clamp > 0) {
        // A clamped text reports its clamped height, and a flex parent may stretch it: measure it unclamped. Its width as
        // laid out, not as drawn: in a scaled box a text as wide as its words would wrap, and seem cut.
        const before = t.style.cssText;
        const laid = parseFloat(style.width);
        const width = Number.isFinite(laid) ? laid : t.getBoundingClientRect().width;
        t.style.setProperty("-webkit-line-clamp", "unset");
        t.style.display = "block";
        t.style.maxHeight = "none";
        t.style.height = "auto";
        t.style.minHeight = "0";
        t.style.flex = "none";
        t.style.alignSelf = "flex-start";
        t.style.width = `${width}px`;
        const height = t.scrollHeight;
        t.style.cssText = before;
        return height - clamp * line > Math.max(1, 0.4 * line) || Math.min(clamp, Math.round(height / line)) * line - t.clientHeight > 2;
    }
    return t.scrollHeight - t.clientHeight > Math.max(1, 0.4 * line);
}
const WORD_EMS = 5;
function wordsSqueezed(t, whole = false) {
    if (!shown(t) || t.matches(".yc-td, .yc-r-figure, .yc-r-display"))
        return false;
    const { width, height } = t.getBoundingClientRect();
    const style = getComputedStyle(t);
    const most = whole ? Infinity : WORD_EMS * (parseFloat(style.fontSize) || 14);
    if (width >= most)
        return false;
    const line = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.2 || 17;
    if (t.dataset.whole === undefined && height < 1.5 * line && t.scrollWidth <= t.clientWidth + 1 && t.scrollHeight <= t.clientHeight + 1)
        return false;
    const before = t.style.cssText;
    const cut = t.dataset.whole !== undefined ? t.textContent : null;
    if (cut !== null)
        setWords(t, t.dataset.whole);
    t.style.width = "min-content";
    t.style.minWidth = "0";
    t.style.maxWidth = "none";
    t.style.flex = "none";
    t.style.setProperty("-webkit-hyphens", "manual");
    t.style.hyphens = "manual";
    const word = t.getBoundingClientRect().width;
    t.style.cssText = before;
    if (cut !== null)
        setWords(t, cut);
    return width + 0.5 < Math.min(word, most);
}
const HYPHEN_EDGE = 4;
/** No browser hyphenates a capitalised word, a name, of its own accord: such a word gets soft hyphens. */
function softHyphens(t) {
    const only = t.firstChild;
    if (!only || only !== t.lastChild || only.nodeType !== 3 || t.dataset.whole !== undefined)
        return;
    const style = getComputedStyle(t);
    const room = t.getBoundingClientRect().width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const probe = el("span");
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;-webkit-hyphens:manual;hyphens:manual";
    t.append(probe);
    const width = (word, hyphens) => {
        setWords(probe, word);
        probe.style.whiteSpace = hyphens === "auto" ? "normal" : "nowrap";
        probe.style.width = hyphens === "auto" ? "min-content" : "";
        probe.style.setProperty("-webkit-hyphens", hyphens);
        probe.style.hyphens = hyphens;
        return probe.getBoundingClientRect().width;
    };
    const text = only.data;
    const words = text.split(/(\s+)/u).map((word) => {
        const letters = [...word];
        if (letters.length < 2 * HYPHEN_EDGE || /\s/u.test(word) || word.includes("\u00ad") || width(word, "manual") <= room + 0.5 || width(word, "auto") <= room + 0.5)
            return word;
        return letters.map((c, i) => (i >= HYPHEN_EDGE && letters.length - i >= HYPHEN_EDGE ? `\u00ad${c}` : c)).join("");
    });
    probe.remove();
    setWords(t, words.join(""));
}
function oneLine(n) {
    const before = n.style.cssText;
    n.style.width = "max-content";
    n.style.maxWidth = "none";
    n.style.flex = "none";
    const width = n.getBoundingClientRect().width;
    n.style.cssText = before;
    return width;
}
/** Whether a block's words run past its box by any part of a pixel, which scrollWidth (whole pixels) misses. */
function wider(n) {
    const words = document.createRange();
    words.selectNodeContents(n);
    const style = getComputedStyle(n);
    return words.getBoundingClientRect().width > n.getBoundingClientRect().width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + 0.01;
}
const kindOf = (n) => (n instanceof HTMLElement || n instanceof SVGElement ? `${n.dataset.b}|${n.dataset.priority ?? ""}|${[...n.classList].find((c) => c.startsWith("yc-r-")) ?? ""}` : "");
function showItem(it, on) {
    it.hidden = !on;
    it.previousElementSibling?.classList.toggle("yc-end", !on);
}
const shown = (n) => !n.hasAttribute("hidden") && n.getClientRects().length > 0;
function clampAtWord(t) {
    if (!t.isConnected || !textCut(t))
        return;
    const whole = t.dataset.whole ?? t.textContent ?? "";
    t.dataset.whole = whole;
    t.title = whole.replaceAll("\u00ad", "");
    const words = whole.split(/(?<=\s)/u);
    let lo = 0;
    let hi = words.length;
    while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        setWords(t, `${words.slice(0, mid).join("").trimEnd()}…`);
        if (!textCut(t))
            lo = mid;
        else
            hi = mid - 1;
    }
    if (lo === 0) {
        const chars = [...whole];
        let a = 0;
        let b = chars.length;
        while (a < b) {
            const mid = Math.ceil((a + b) / 2);
            setWords(t, `${chars.slice(0, mid).join("")}…`);
            if (!textCut(t))
                a = mid;
            else
                b = mid - 1;
        }
        setWords(t, `${chars.slice(0, a).join("")}…`);
    }
    else
        setWords(t, `${words.slice(0, lo).join("").trimEnd()}…`);
}
/**
 * Makes a drawn widget (`.yc-w`, or a view's root in a host of a fixed size) fit its box. Fit once the fonts have
 * loaded, and draw again before fitting again: it only takes away. Gives what it could not make right (fitFindings).
 */
export function fit(w, options = {}) {
    const body = w.querySelector(".yc-w-bd") ?? w;
    const root = w.matches(".yc-view") ? w : body.querySelector(".yc-view") ?? body;
    const host = root.parentElement;
    if (host && !host.classList.contains("yc-w-bd") && host.clientHeight > 0) {
        const pad = getComputedStyle(host);
        root.style.height = `${host.clientHeight - parseFloat(pad.paddingTop) - parseFloat(pad.paddingBottom)}px`;
        root.style.width = `${host.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight)}px`;
    }
    const all = (selector) => [...(root.matches(selector) ? [root] : []), ...root.querySelectorAll(selector)];
    const lists = all(".yc-list");
    root.dataset.fitted = "";
    const header = () => {
        const part = (s) => w.querySelector(`:scope > .yc-w-hd > ${s}`);
        const [sub, label, fresh] = [part(".yc-sb"), part(".yc-lb"), part(".yc-fr")];
        if (fresh)
            fresh.hidden = false;
        if (sub)
            sub.hidden = false;
        // The sub by whole pixels: its words leave out the dot before them (::before), which a range does not hold.
        if (sub && sub.scrollWidth > sub.clientWidth + 1)
            sub.hidden = true;
        if (!label)
            return false;
        const was = label.classList.contains("yc-lb-wrap");
        label.classList.remove("yc-lb-wrap");
        label.removeAttribute("title");
        delete label.dataset.cut;
        if (!wider(label))
            return false;
        if (fresh)
            fresh.hidden = true;
        if (!wider(label))
            return false;
        label.classList.add("yc-lb-wrap");
        if (!wider(label)) {
            if (label.scrollHeight > label.clientHeight + 1)
                label.title = label.textContent ?? "";
            return !was;
        }
        label.classList.remove("yc-lb-wrap");
        label.title = label.textContent ?? "";
        label.dataset.cut = "word";
        return false;
    };
    header();
    for (const listBox of lists.filter((l) => l.classList.contains("yc-tl"))) {
        const rails = [...listBox.querySelectorAll(":scope > .yc-items > .yc-it > .yc-rail")];
        const words = document.createRange();
        const widest = Math.max(0, ...rails.map((r) => {
            words.selectNodeContents(r);
            return words.getBoundingClientRect().width;
        }));
        if (widest > (rails[0]?.getBoundingClientRect().width ?? 0))
            listBox.style.setProperty("--rail", `${Math.ceil(widest + 2)}px`);
    }
    const unseen = (item, listBox) => {
        if (!item || !listBox || item === listBox.querySelector(":scope > .yc-items > .yc-it"))
            return false;
        const end = Math.min(listBox.getBoundingClientRect().bottom, root.getBoundingClientRect().bottom) + 1;
        return item.getBoundingClientRect().bottom > end;
    };
    const isBig = (c) => c.matches(".yc-r-figure, .yc-r-display") || c.querySelector(".yc-r-figure, .yc-r-display") !== null;
    const makeRoom = (visibleOnly) => {
        let changed = false;
        for (const row of all(".yc-row")) {
            if (!shown(row) || row.classList.contains("yc-row-stack"))
                continue;
            const kids = [...row.children];
            if (!kids.some((c) => shown(c) && c.matches(".yc-r-figure, .yc-r-display")))
                continue;
            const item = row.closest(".yc-it");
            const listBox = item?.closest(".yc-list");
            if (!visibleOnly && unseen(item, listBox))
                continue;
            const tight = kids.some((c) => {
                if (!shown(c) || c.matches(".yc-r-figure, .yc-r-display"))
                    return false;
                const ts = c.matches(".yc-t") ? [c] : [...c.querySelectorAll(".yc-t")];
                return ts.some((t) => {
                    if (!shown(t) || t.matches(".yc-r-figure, .yc-r-display"))
                        return false;
                    if (wordsSqueezed(t, true))
                        return true;
                    const w = t.getBoundingClientRect().width;
                    const em = parseFloat(getComputedStyle(t).fontSize) || 14;
                    return w < WORD_EMS * em && oneLine(t) > w + 1;
                });
            });
            if (tight) {
                row.classList.add("yc-row-stack");
                changed = true;
            }
        }
        for (const t of all(".yc-t")) {
            const lowOnly = !wordsSqueezed(t) && wordsSqueezed(t, true);
            if (!lowOnly && !wordsSqueezed(t))
                continue;
            const squeezed = () => wordsSqueezed(t, lowOnly);
            const item = t.closest(".yc-it");
            const listBox = item?.closest(".yc-list");
            if (!visibleOnly && unseen(item, listBox))
                continue;
            if (!lowOnly && listBox?.classList.contains("yc-tl") && !listBox.style.getPropertyValue("--rail")) {
                const words = document.createRange();
                const widest = Math.max(0, ...[...listBox.querySelectorAll(":scope > .yc-items > .yc-it > .yc-rail")].map((r) => {
                    words.selectNodeContents(r);
                    return words.getBoundingClientRect().width;
                }));
                const now = listBox.querySelector(".yc-rail")?.getBoundingClientRect().width ?? 0;
                const next = Math.min(now, Math.ceil(widest + 2));
                if (next < now) {
                    listBox.style.setProperty("--rail", `${next}px`);
                    changed = true;
                }
            }
            if (!lowOnly && listBox?.classList.contains("yc-tl") && !listBox.classList.contains("yc-tl-stack") && squeezed()) {
                listBox.classList.add("yc-tl-stack");
                changed = true;
            }
            for (let g = lowOnly ? null : t.closest(".yc-cols, .yc-grid"); g && root.contains(g) && squeezed(); g = g.parentElement?.closest(".yc-cols, .yc-grid") ?? null) {
                let tracks = getComputedStyle(g).gridTemplateColumns.split(" ").length;
                while (tracks > 1 && squeezed()) {
                    g.style.setProperty("--cols", String(--tracks));
                    changed = true;
                }
            }
            const drawn = (row) => [...row.children].filter((c) => shown(c));
            const blocks = [];
            for (let row = t.parentElement?.closest(".yc-row"); row && root.contains(row); row = row.parentElement?.closest(".yc-row")) {
                blocks.push(...[...row.children].filter((c) => c.dataset.b && c.dataset.b !== "ask" && c.dataset.priority !== "high" && (c === t ? !lowOnly : !c.contains(t) && !isBig(c)) && !c.querySelector(".yc-ask") && shown(c)).reverse());
            }
            const low = (c) => c.dataset.priority === "low";
            const others = blocks.filter((c) => c !== t);
            const self = blocks.filter((c) => c === t);
            for (const c of [...others.filter(low), ...self.filter(low), ...(lowOnly ? [] : [...others.filter((c) => !low(c)), ...self.filter((c) => !low(c))])]) {
                if (!t.isConnected || !shown(t) || !squeezed())
                    break;
                if (drawn(c.parentElement).length <= 1)
                    continue;
                const twins = item && listBox && item.contains(c) ? [...listBox.querySelectorAll(":scope > .yc-items > .yc-it")].map((other) => byPath(other, pathIn(c, item))) : [c];
                for (const twin of twins)
                    if (twin && kindOf(twin) === kindOf(c) && !twin.querySelector(".yc-ask") && drawn(twin.parentElement).length > 1) {
                        twin.setAttribute("hidden", "");
                        changed = true;
                    }
            }
            if (t.isConnected && shown(t) && wordsSqueezed(t, true)) {
                const before = t.textContent;
                if (visibleOnly && t.dataset.whole !== undefined) {
                    setWords(t, t.dataset.whole);
                    delete t.dataset.whole;
                    t.removeAttribute("title");
                }
                softHyphens(t);
                if (t.textContent !== before)
                    changed = true;
            }
        }
        return changed;
    };
    makeRoom(false);
    for (const row of all(".yc-row")) {
        const kids = [...row.children];
        const grow = kids.find((c) => c.classList.contains("yc-grow"));
        const width = grow ? Math.min(...[grow, ...grow.querySelectorAll(".yc-grow")].filter(shown).map((g) => g.getBoundingClientRect().width)) : Infinity;
        const words = grow || !kids.some((c) => c.dataset.b === "image" && shown(c)) ? [] : kids.filter((c) => shown(c) && (c.dataset.b === "text" || c.dataset.b === "col") && c.textContent);
        const room = Math.min(width, ...words.filter((c) => c.getBoundingClientRect().width + 1 < oneLine(c)).map((c) => c.getBoundingClientRect().width));
        const wide = row.scrollWidth > row.clientWidth + 1;
        const goes = (c) => c.dataset.b !== "ask" && !c.querySelector(".yc-ask") && shown(c) && ((c.dataset.priority === "low" && (wide || width < 96)) || (c.dataset.b === "image" && c.dataset.priority !== "high" && (wide || room < 120)));
        if (!kids.some(goes))
            continue;
        const item = row.closest(".yc-it");
        const listBox = item?.closest(".yc-list");
        if (unseen(item, listBox))
            continue;
        const rows = item && listBox ? [...listBox.querySelectorAll(":scope > .yc-items > .yc-it")].map((other) => byPath(other, pathIn(row, item))) : [row];
        const places = kids.filter(goes);
        for (const twin of rows) {
            if (!twin)
                continue;
            const goners = places.map((c) => [c, childAt(twin, placeOf(c))]).filter(([c, g]) => g !== undefined && kindOf(g) === kindOf(c)).map(([, g]) => g);
            const drawn = [...twin.children].filter(shown);
            const keep = drawn.every((c) => goners.includes(c)) ? drawn[0] : undefined;
            for (const c of goners)
                if (c !== keep && !c.querySelector(".yc-ask"))
                    c.setAttribute("hidden", "");
        }
    }
    for (const b of all(".yc-badge"))
        if (b.scrollWidth > b.clientWidth + 1)
            b.title = b.textContent ?? "";
    for (const lb of all(".yc-bars-lb")) {
        const spans = [...lb.children];
        const room = lb.clientWidth;
        if (!spans.length || room === 0)
            continue;
        const slot = room / spans.length;
        const timed = spans.some((s) => s.dataset.day !== undefined);
        const baseW = spans.map((s) => {
            if (timed && s.dataset.hour !== undefined)
                setWords(s, s.dataset.hour);
            return s.scrollWidth;
        });
        const firstDay = spans.find((s) => s.dataset.day !== undefined)?.dataset.day;
        const dayW = spans.map((s, i) => {
            if (!timed || s.dataset.day === undefined || s.dataset.day === firstDay)
                return baseW[i];
            setWords(s, `${s.dataset.dayLabel} ${s.dataset.hour}`);
            return s.scrollWidth;
        });
        const labelFor = (k) => {
            let prev;
            return spans.map((s, i) => {
                if (i % k !== 0 || s.dataset.day === undefined)
                    return false;
                const changed = prev !== undefined && s.dataset.day !== prev;
                prev = s.dataset.day;
                return changed;
            });
        };
        const widthOf = (i, changed) => (changed[i] ? dayW[i] : baseW[i]);
        const place = (i, w) => {
            const left = Math.min(Math.max(0, (i + 0.5) * slot - w / 2), room - w);
            return { left, right: left + w };
        };
        const fitsStep = (k) => {
            const changed = labelFor(k);
            return spans.every((_, i) => i % k !== 0 || i + k >= spans.length || place(i, widthOf(i, changed)).right + 6 <= place(i + k, widthOf(i + k, changed)).left);
        };
        let k = Math.max(1, Math.ceil((Math.min(...baseW) + 6) / slot));
        while (k < spans.length && !fitsStep(k))
            k++;
        const changed = labelFor(k);
        const widest = Math.max(...spans.map((_, i) => (i % k === 0 ? widthOf(i, changed) : 0)));
        spans.forEach((s, i) => {
            if (timed && s.dataset.hour !== undefined)
                setWords(s, changed[i] ? `${s.dataset.dayLabel} ${s.dataset.hour}` : s.dataset.hour);
            const w = widthOf(i, changed);
            s.hidden = i % k !== 0 || widest > room;
            s.style.left = `${((i + 0.5) / spans.length) * 100}%`;
            s.classList.remove("yc-lb-start", "yc-lb-end");
            if ((i + 0.5) * slot < w / 2)
                s.classList.add("yc-lb-start");
            else if ((spans.length - i - 0.5) * slot < w / 2)
                s.classList.add("yc-lb-end");
        });
    }
    for (const t of all(".yc-r-figure, .yc-r-display")) {
        if (!shown(t))
            continue;
        const floor = t.classList.contains("yc-r-figure") ? 6 : 26;
        let size = parseFloat(getComputedStyle(t).fontSize);
        while ((t.scrollWidth > t.clientWidth + 1 || textCut(t)) && size > floor) {
            size = Math.max(floor, Math.floor(size * 0.92));
            t.style.fontSize = `${size}px`;
        }
    }
    for (const t of all(".yc-clamp"))
        clampAtWord(t);
    const box = () => root.getBoundingClientRect();
    const tooHigh = () => {
        const { bottom, right } = box();
        const outside = [...root.querySelectorAll("*")].filter((n) => !n.closest(".yc-items") && n.getClientRects().length > 0);
        return outside.some((n) => {
            const r = n.getBoundingClientRect();
            return r.height > 0 && (r.bottom > bottom + SLACK || (r.right > right + SLACK && !n.closest(".yc-table")));
        }) || lists.some((l) => shown(l) && listOver(l)) || (root.matches(".yc-t") && root.scrollHeight > root.clientHeight + SLACK);
    };
    const lowOutside = all('[data-priority="low"]').filter((n) => n !== root && !n.closest(".yc-it") && !n.matches(".yc-td") && n.dataset.b !== "ask" && !n.querySelector(".yc-ask")).reverse();
    const crowded = () => {
        const cut = lists.flatMap((l) => [...l.querySelectorAll(":scope > .yc-items > .yc-it")].slice(1).filter((i) => !i.hidden));
        for (const i of cut)
            showItem(i, false);
        const too = tooHigh();
        for (const i of cut)
            showItem(i, true);
        return too;
    };
    const headingOf = (l) => {
        const prev = l.parentElement?.classList.contains("yc-col") ? l.previousElementSibling : null;
        if (!(prev instanceof HTMLElement) || prev.dataset.priority === "high" || prev.querySelector('.yc-ask, [data-priority="high"]'))
            return null;
        if (prev.matches(".yc-t.yc-r-kicker"))
            return prev;
        if (prev.matches(".yc-row") && prev.querySelector(":scope > .yc-t.yc-r-kicker") && [...prev.children].every((c) => c.matches(".yc-t.yc-r-kicker, .yc-badge, .yc-t.yc-r-meta, .yc-dot")))
            return prev;
        return null;
    };
    const hideList = (l) => {
        l.hidden = true;
        const h = headingOf(l);
        if (h)
            h.hidden = true;
        for (let box = l.parentElement; box && box !== root && root.contains(box) && [...box.children].every((c) => c.hasAttribute("hidden")); box = box.parentElement) {
            if (box.classList.contains("yc-it")) {
                box.dataset.emptied = "";
                showItem(box, false);
                break;
            }
            box.setAttribute("hidden", "");
        }
    };
    for (const n of lowOutside) {
        if (!crowded())
            break;
        if (n.classList.contains("yc-list"))
            hideList(n);
        else
            n.setAttribute("hidden", "");
    }
    const big = all(".yc-r-display, .yc-r-figure").filter((t) => !t.closest(".yc-it") && shown(t));
    const reach = () => {
        const cut = lists.flatMap((l) => [...l.querySelectorAll(":scope > .yc-items > .yc-it")].slice(1).filter((i) => !i.hidden));
        for (const i of cut)
            showItem(i, false);
        const past = (n, bottom) => Math.max(0, ...[...n.querySelectorAll("*")].filter(shown).map((c) => c.getBoundingClientRect().bottom - bottom));
        const own = root.matches(".yc-t") ? Math.max(0, root.scrollHeight - root.clientHeight) : 0;
        const over = own + past(root, box().bottom) + lists.filter(shown).reduce((n, l) => n + past(l, l.getBoundingClientRect().bottom), 0);
        for (const i of cut)
            showItem(i, true);
        return over;
    };
    const sizeTo = (t, px) => {
        t.style.fontSize = px;
        if (t.classList.contains("yc-clamp"))
            recut(t);
    };
    const floorOf = (t) => (t.classList.contains("yc-r-figure") ? 24 : 26);
    while (crowded()) {
        const step = big.filter((t) => parseFloat(getComputedStyle(t).fontSize) > floorOf(t)).map((t) => ({ t, was: t.style.fontSize, size: parseFloat(getComputedStyle(t).fontSize) }));
        if (!step.length)
            break;
        const before = reach();
        for (const s of step)
            sizeTo(s.t, `${Math.max(floorOf(s.t), Math.floor(s.size * 0.92))}px`);
        let now = reach();
        if (now > before - 0.5) {
            for (const s of step)
                sizeTo(s.t, s.was);
            break;
        }
        let kept = 0;
        for (const s of step) {
            const smaller = s.t.style.fontSize;
            sizeTo(s.t, s.was);
            if (reach() > now + 0.5) {
                sizeTo(s.t, smaller);
                kept++;
            }
            now = reach();
        }
        if (!kept)
            break;
    }
    if (crowded()) {
        for (const t of all(".yc-t")) {
            if (t.dataset.b !== "text" || t.classList.contains("yc-clamp") || t.closest(".yc-it, .yc-ask") || t.matches(".yc-td, .yc-r-figure") || !shown(t))
                continue;
            const lines = linesDrawn(t);
            if (lines < 2)
                continue;
            t.dataset.lines = String(lines);
            t.style.setProperty("--lines", String(lines));
            t.classList.add("yc-clamp");
        }
        const texts = [...all(".yc-clamp")].filter((t) => !t.closest(".yc-it") && shown(t));
        const rank = (t) => ["meta", "body", "kicker", "title", "head", "figure", "display"].findIndex((r) => t.classList.contains(`yc-r-${r}`));
        for (const t of texts.sort((a, b) => rank(a) - rank(b))) {
            for (let lines = Number(t.dataset.lines) - 1; lines >= 1 && crowded(); lines--) {
                t.style.setProperty("--lines", String(lines));
                setWords(t, t.dataset.whole ?? t.textContent);
                clampAtWord(t);
            }
        }
    }
    let count = w.querySelector("[data-count]");
    const showCount = (on) => {
        count.hidden = !on;
        count.parentElement?.classList.toggle("yc-counted", on);
    };
    const headed = w.querySelector(":scope > .yc-w-hd") !== null;
    if (count) {
        const labelState = () => ({
            cut: w.querySelector(":scope > .yc-w-hd > .yc-lb[data-cut]") !== null,
            wrap: w.querySelector(":scope > .yc-w-hd > .yc-lb.yc-lb-wrap") !== null,
        });
        const alone = labelState();
        setWords(count, `+${new Intl.NumberFormat(options.lang).format(lists.reduce((n, l) => n + Number(l.dataset.total), 0))}`);
        showCount(true);
        header();
        const beside = labelState();
        showCount(false);
        if (((beside.cut && !alone.cut) || (beside.wrap && !alone.wrap)) && !w.querySelector(":scope > .yc-w-ft")) {
            count.remove();
            count = null;
        }
        header();
    }
    const cut = (l, fits) => {
        if (l.hidden)
            return;
        const allItems = [...l.querySelectorAll(":scope > .yc-items > .yc-it")];
        const items = allItems.filter((i) => i.dataset.emptied === undefined);
        const total = Number(l.dataset.total);
        let showing = items.filter((i) => !i.hidden).length;
        let saying = true;
        const more = () => l.querySelector(":scope > .yc-more");
        const say = () => {
            const n = total - showing;
            let line = more();
            if (n > 0 && !line && saying) {
                line = el("div", "yc-more");
                l.append(line);
            }
            if (line) {
                if (n > 0 && saying)
                    setWords(line, moreWords(l.dataset.more, n, options));
                else
                    line.remove();
            }
        };
        const hide = () => {
            const it = items[--showing];
            unsqueeze(it);
            showItem(it, false);
            say();
        };
        const show = (i) => {
            const it = items[i];
            showItem(it, true);
            showing++;
            say();
            if (fits())
                return true;
            for (let level = 1; i === 0 && level <= SQUEEZE; level++) {
                if (squeeze(it, level) && !bare(it) && fits()) {
                    giveBack(it, fits);
                    return true;
                }
            }
            hide();
            return false;
        };
        const oneMore = () => {
            if (showing === 0 && items.length > 0)
                show(0);
        };
        while (!fits() && showing > 0)
            hide();
        oneMore();
        if (allItems.length > 0 && items.length === 0)
            say();
        const costs = () => {
            const line = more();
            if (!line)
                return false;
            line.remove();
            saying = false;
            let ok = showing < items.length && show(showing);
            if (ok)
                hide();
            const was = Number(items[showing - 1]?.dataset.compact ?? 0);
            let again = false;
            if (!ok && was > 0) {
                hide();
                again = show(showing);
                ok = again && Number(items[showing - 1].dataset.compact ?? 0) < was;
            }
            saying = true;
            l.append(line);
            if (!ok && was > 0) {
                if (again)
                    hide();
                show(showing);
            }
            return ok;
        };
        if (more() && (showing === 0 || !fits() || (count && costs()))) {
            saying = false;
            say();
            if (items[showing - 1]?.dataset.compact)
                hide();
            while (showing < items.length) {
                showItem(items[showing], true);
                showing++;
                if (!fits()) {
                    showItem(items[--showing], false);
                    break;
                }
            }
            oneMore();
            const corner = `+${new Intl.NumberFormat(options.lang).format(total)}`;
            while (!count && showing > 0 && (headed || cornerHits(w, root, false, corner)) && cornerHits(w, root, true, corner))
                hide();
            if (!count && showing === 0 && !headingOf(l)) {
                saying = true;
                say();
                while (showing < items.length) {
                    showItem(items[showing], true);
                    showing++;
                    say();
                    if (!fits()) {
                        hide();
                        break;
                    }
                }
            }
            if (showing === 0 && !headingOf(l) && fits()) {
                saying = true;
                say();
                if (!fits()) {
                    saying = false;
                    say();
                }
            }
            if (!more() && showing === 0)
                hideList(l);
        }
    };
    const cutAll = () => {
        const filling = lists.filter((x) => x.classList.contains("yc-fill"));
        for (const l of filling)
            cut(l, () => !listOver(l));
        for (const l of [...filling].reverse())
            cut(l, () => !tooHigh());
        const nonFilling = lists.filter((x) => !x.classList.contains("yc-fill"));
        for (const l of [...nonFilling].reverse())
            if (!l.querySelector(".yc-list"))
                cut(l, () => l.getBoundingClientRect().bottom <= box().bottom + SLACK);
        for (const l of [...nonFilling].reverse())
            cut(l, () => !tooHigh());
    };
    const uncounted = () => {
        let n = 0;
        for (const l of lists) {
            if (l.parentElement?.closest(".yc-it[hidden]"))
                continue;
            const items = [...l.querySelectorAll(":scope > .yc-items > .yc-it")];
            const showing = l.hidden ? 0 : items.filter((i) => !i.hidden).length;
            l.dataset.shown = String(showing);
            if (l.hidden || !l.querySelector(":scope > .yc-more"))
                n += Number(l.dataset.total) - showing;
        }
        return n;
    };
    const counted = () => {
        const n = uncounted();
        if (count) {
            setWords(count, `+${new Intl.NumberFormat(options.lang).format(n)}`);
            showCount(n > 0);
        }
    };
    cutAll();
    counted();
    if (count && !count.hidden && header()) {
        cutAll();
        counted();
    }
    if (makeRoom(true)) {
        for (const t of all(".yc-clamp"))
            if (shown(t))
                recut(t);
        cutAll();
        counted();
        if (count && !count.hidden && header()) {
            cutAll();
            counted();
        }
    }
    for (const t of all(".yc-table")) {
        const cols = Number(t.style.getPropertyValue("--cols"));
        const order = [...Array(cols).keys()].reverse().sort((a, b) => rankOf(t, a) - rankOf(t, b));
        let visible = cols;
        for (const c of order) {
            if (visible <= 1 || !tableTooWide(t))
                break;
            for (const cell of t.querySelectorAll(`[data-col="${c}"]`))
                cell.hidden = true;
            visible--;
            t.style.setProperty("--shown", String(visible));
            t.classList.toggle("yc-one", visible === 1);
        }
    }
    for (const a of all(".yc-ask")) {
        const words = a.querySelector(".yc-ask-t");
        if (!words || !tooHigh())
            break;
        const others = all("[data-b]").filter((n) => !n.closest(".yc-it, .yc-ask") && !n.contains(a) && !n.querySelector(".yc-ask") && n.dataset.b !== "ask" && !n.matches(".yc-col, .yc-row, .yc-grid")).reverse();
        const giveWay = (which) => {
            for (const n of which) {
                if (!tooHigh())
                    break;
                if (!shown(n))
                    continue;
                n.setAttribute("hidden", "");
                if (n.classList.contains("yc-list")) {
                    const h = headingOf(n);
                    if (h && !h.contains(a) && !h.querySelector(".yc-ask"))
                        h.setAttribute("hidden", "");
                }
                for (let box = n.parentElement; box && box !== root && root.contains(box) && !box.contains(a) && [...box.children].every((c) => c.hasAttribute("hidden")); box = box.parentElement)
                    box.setAttribute("hidden", "");
            }
        };
        for (const box of all(".yc-col, .yc-row, .yc-grid").reverse())
            if (box !== root && !box.contains(a) && shown(box) && box.children.length && [...box.children].every((c) => c.hasAttribute("hidden")))
                box.setAttribute("hidden", "");
        giveWay(others.filter((n) => n.dataset.priority !== "high"));
        if (!tooHigh())
            break;
        words.classList.add("yc-clamp");
        for (let lines = 3; lines >= 1; lines--) {
            words.style.setProperty("--lines", String(lines));
            setWords(words, words.dataset.whole ?? words.textContent);
            clampAtWord(words);
            if (!tooHigh())
                break;
        }
        if (tooHigh()) {
            a.title = words.dataset.whole ?? words.textContent ?? "";
            a.classList.add("yc-ask-compact");
        }
        giveWay(others);
    }
    if (all(".yc-ask").length)
        counted();
    if (!count) {
        const n = uncounted();
        if (n > 0) {
            const text = `+${new Intl.NumberFormat(options.lang).format(n)}`;
            const corner = el("span", `yc-cnt yc-cnt-corner${headed || (cornerHits(w, root, false, text) && !cornerHits(w, root, true, text)) ? " yc-cnt-low" : ""}`, text);
            corner.dataset.count = "";
            (w.matches(".yc-w") ? w : root).append(corner);
        }
    }
    mark(root);
    return fitFindings(w);
}
/** What a fitted widget still shows wrong, in plain sentences, empty when nothing. */
export function fitFindings(w) {
    const found = [];
    const quote = (t) => JSON.stringify((t.dataset.whole ?? t.textContent ?? "").slice(0, 30));
    for (const t of [...(w.matches(".yc-t") ? [w] : []), ...w.querySelectorAll(".yc-t")]) {
        if (wordsSqueezed(t))
            found.push(`a text has less room than a word: ${quote(t)}`);
        else if (shown(t) && t.classList.contains("yc-clamp") && textCut(t))
            found.push(`a text is cut through a line: ${quote(t)}`);
    }
    const lists = [...(w.matches(".yc-list") ? [w] : []), ...w.querySelectorAll(".yc-list")];
    for (const l of lists) {
        if (l.parentElement?.closest(".yc-it[hidden]"))
            continue;
        const items = [...l.querySelectorAll(":scope > .yc-items > .yc-it")];
        const showing = shown(l) ? items.filter(shown).length : 0;
        if (items.length > 0 && showing === 0)
            found.push(`a list with ${l.dataset.total} items draws none`);
        else if (l.classList.contains("yc-fill") && showing > 0 && showing < items.length) {
            const gap = roomLeft(l);
            if (gap > Math.max(40, rowHeight(l)))
                found.push(`a gap of ${Math.round(gap)}px below the last row`);
        }
    }
    return found;
}
const rankOf = (t, c) => ({ low: 0, high: 2 })[t.querySelector(`.yc-th [data-col="${c}"]`)?.dataset.priority ?? ""] ?? 1;
const tableTooWide = (t) => {
    if (t.scrollWidth > t.clientWidth + 1)
        return true;
    const first = [...t.querySelectorAll(".yc-th > .yc-td")].find(shown)?.dataset.col;
    return [...t.querySelectorAll(".yc-td")].some((c) => shown(c) && (c.dataset.col !== first || c.clientWidth < 96) && wider(c));
};
const listOver = (l) => {
    const bottom = l.getBoundingClientRect().bottom;
    return l.scrollHeight > l.clientHeight + 1 || [...l.children].some((c) => shown(c) && c.getBoundingClientRect().bottom > bottom + 0.5);
};
const roomLeft = (l) => l.clientHeight - [...l.children].reduce((h, c) => h + (shown(c) ? c.offsetHeight : 0), 0);
const rowHeight = (l) => {
    const rows = [...l.querySelectorAll(":scope > .yc-items > .yc-it")].filter(shown);
    return rows.length ? (l.querySelector(":scope > .yc-items").offsetHeight / rows.length) : 0;
};
const SLACK = 2;
const SQUEEZE = 6;
const MAIN = ".yc-r-title, .yc-r-head";
function squeeze(it, level) {
    const shownIn = (selector) => [...it.querySelectorAll(selector)].filter((n) => shown(n) && n.dataset.priority !== "high" && !n.closest(".yc-ask"));
    const texts = () => shownIn(".yc-t").filter((t) => !t.matches(".yc-td, .yc-r-figure, .yc-r-display"));
    let took = false;
    const away = (n, why = "compact") => {
        n.setAttribute("hidden", "");
        n.dataset.fit = why;
        took = true;
    };
    if (level === 1)
        for (const n of shownIn('[data-priority="low"]'))
            if (!n.querySelector(".yc-ask"))
                away(n);
    if (level === 2)
        for (const t of texts())
            took = clampTo(t, Math.max(2, twinLines(t, it))) || took;
    if (level === 3)
        for (const n of shownIn(".yc-img, .yc-av, .yc-spark-box, .yc-bars-box, .yc-meter, .yc-ring"))
            away(n);
    if (level === 4)
        for (const t of texts())
            if (!t.matches(MAIN))
                took = clampTo(t, Math.max(1, twinLines(t, it))) || took;
    if (level === 5) {
        const quiet = texts().filter((t) => t.matches(".yc-r-meta, .yc-r-kicker"));
        if (texts().length > quiet.length)
            for (const t of quiet)
                away(t);
    }
    if (level === 6 && texts().some((t) => t.matches(MAIN)))
        for (const t of texts())
            if (t.matches(".yc-r-body"))
                away(t);
    for (const box of [...it.querySelectorAll(".yc-row, .yc-col")].reverse()) {
        if (shown(box) && box.children.length && [...box.children].every((c) => c.hasAttribute("hidden")))
            away(box, "empty");
    }
    if (took) {
        it.dataset.compact = String(level);
        for (const t of it.querySelectorAll(".yc-clamp"))
            if (shown(t))
                recut(t);
    }
    return took;
}
function linesDrawn(t) {
    const words = document.createRange();
    words.selectNodeContents(t);
    const half = (parseFloat(getComputedStyle(t).lineHeight) || 17) / 2;
    let lines = 0;
    let last = -Infinity;
    for (const r of [...words.getClientRects()].filter((r) => r.width > 0).sort((a, b) => a.top - b.top)) {
        if (r.top <= last + half)
            continue;
        lines++;
        last = r.top;
    }
    return lines;
}
function twinLines(t, it) {
    const path = pathIn(t, it);
    let most = 0;
    for (const other of it.parentElement?.children ?? []) {
        if (other === it || !(other instanceof HTMLElement) || other.dataset.compact !== undefined || !shown(other))
            continue;
        const twin = byPath(other, path);
        if (!(twin instanceof HTMLElement) || kindOf(twin) !== kindOf(t) || !shown(twin))
            continue;
        most = Math.max(most, linesDrawn(twin));
    }
    return most;
}
function cornerHits(w, root, low, text) {
    const probe = el("span", `yc-cnt yc-cnt-corner${low ? " yc-cnt-low" : ""}`, text);
    (w.matches(".yc-w") ? w : root).append(probe);
    const c = probe.getBoundingClientRect();
    probe.remove();
    return [...root.querySelectorAll(".yc-it .yc-t, .yc-it .yc-badge, .yc-it .yc-av, .yc-it .yc-img, .yc-it .yc-icon")].some((n) => {
        if (!shown(n))
            return false;
        const words = document.createRange();
        words.selectNodeContents(n);
        const r = n.matches(".yc-t") ? words.getBoundingClientRect() : n.getBoundingClientRect();
        return r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top;
    });
}
const bare = (it) => ![...it.querySelectorAll("*")].some((n) => shown(n) && n.getBoundingClientRect().height > 0 && !n.matches(".yc-row, .yc-col"));
function giveBack(it, fits) {
    const boxes = (n) => {
        const up = [];
        for (let at = n.parentElement; at && at !== it; at = at.parentElement)
            if (at.dataset.fit)
                up.push(at);
        return up;
    };
    for (const n of [...it.querySelectorAll('[data-fit="compact"]')].reverse()) {
        if (n.dataset.fit !== "compact" || (n.matches(".yc-row, .yc-col") && [...n.children].every((c) => c.hasAttribute("hidden"))))
            continue;
        const around = boxes(n);
        for (const x of [n, ...around])
            x.removeAttribute("hidden");
        if (fits() && ![...it.querySelectorAll(".yc-clamp")].some((t) => shown(t) && textCut(t)))
            for (const x of [n, ...around])
                delete x.dataset.fit;
        else
            for (const x of [n, ...around])
                x.setAttribute("hidden", "");
    }
}
function clampTo(t, lines) {
    const now = t.classList.contains("yc-clamp") ? parseInt(getComputedStyle(t).getPropertyValue("-webkit-line-clamp"), 10) || Infinity : Infinity;
    if (now <= lines)
        return false;
    if (t.dataset.fitLines === undefined)
        t.dataset.fitLines = t.classList.contains("yc-clamp") ? "clamp" : "";
    t.classList.add("yc-clamp");
    t.style.setProperty("--lines", String(lines));
    t.style.setProperty("-webkit-line-clamp", String(lines));
    recut(t);
    return true;
}
function recut(t) {
    if (t.dataset.whole !== undefined) {
        setWords(t, t.dataset.whole);
        delete t.dataset.whole;
        t.removeAttribute("title");
    }
    if (t.classList.contains("yc-clamp"))
        clampAtWord(t);
}
function unsqueeze(it) {
    if (!it.dataset.compact)
        return;
    delete it.dataset.compact;
    for (const n of it.querySelectorAll("[data-fit]")) {
        n.removeAttribute("hidden");
        delete n.dataset.fit;
    }
    for (const t of it.querySelectorAll("[data-fit-lines]")) {
        if (t.dataset.fitLines === "") {
            t.classList.remove("yc-clamp");
            t.style.removeProperty("--lines");
        }
        else
            t.style.setProperty("--lines", t.dataset.lines ?? "1");
        t.style.removeProperty("-webkit-line-clamp");
        delete t.dataset.fitLines;
        recut(t);
    }
    for (const t of it.querySelectorAll(".yc-clamp"))
        if (shown(t))
            recut(t);
}
const placeOf = (n) => (n.dataset?.at !== undefined ? Number(n.dataset.at) : [...n.parentElement.children].indexOf(n));
const childAt = (parent, i) => (parent ? [...parent.children].find((c) => placeOf(c) === i) : undefined);
const pathIn = (n, top) => {
    const path = [];
    for (let at = n; at && at !== top; at = at.parentElement)
        path.unshift(placeOf(at));
    return path;
};
const byPath = (top, path) => path.reduce(childAt, top);
