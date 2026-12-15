#!/usr/bin/env node
// Fails a repo whose code comments hold what belongs in history, a plan or a type. Run anywhere in the repo:
//   yourcanvas-comments [--warnings] [--write-baseline]
// A repo with a LICENSE is public: its Markdown is read too, for package codes, internal repos and a noncanonical project URL.
// Proven exceptions are the ids in comments-baseline.json; a stale id fails too.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
export const BASELINE_FILE = "comments-baseline.json";
const JS = [".ts", ".mts", ".cts", ".js", ".mjs", ".cjs"];
const JSX = [".tsx", ".jsx"];
const SHELL = [".sh", ".bash", ".zsh"];
const HASH = [".yml", ".yaml", ".toml", ".py", ".rb", ".service", ".timer", ".conf"];
const CLIKE = [".swift", ".kt", ".kts", ".java", ".gradle", ".go", ".rs", ".c", ".h", ".cc", ".cpp", ".m", ".cs", ".dart"];
const XML = [".xml", ".plist", ".entitlements", ".svg"];
const SKIP = /(^|\/)(node_modules|dist|build|out|coverage|vendor|fixtures|generated|\.git)\/|\.min\.\w+$|\.d\.ts$/;
const GENERATED = /\b(auto(matically)?[- ]generated|@generated|do not (edit|modify))\b/i;
export function lexerFor(file, text = "") {
    const ext = path.extname(file).toLowerCase();
    const base = path.basename(file);
    if (JS.includes(ext))
        return (text) => jsComments(text, false);
    if (JSX.includes(ext))
        return (text) => jsComments(text, true);
    if (SHELL.includes(ext) || base === "Dockerfile" || base.endsWith(".Dockerfile") || (!ext && /^#!.*\b(ba|z)?sh\b/.test(text))) {
        return (text) => hashComments(text, "shell");
    }
    if (HASH.includes(ext))
        return (text) => hashComments(text, ext === ".py" ? "python" : "config");
    if (CLIKE.includes(ext))
        return (text) => cComments(text, true);
    if (ext === ".css")
        return (text) => cComments(text, false);
    if (ext === ".html" || ext === ".htm")
        return htmlComments;
    if (XML.includes(ext))
        return (text) => markupComments(text, 0, text.length);
    return undefined;
}
const KEYWORDS_BEFORE_EXPRESSION = new Set([
    "return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else", "yield", "await",
]);
export function jsComments(text, jsx) {
    const out = [];
    let i = text.startsWith("#!") ? lineEnd(text, 0) : 0;
    const string = (quote) => {
        i++;
        while (i < text.length && text[i] !== quote && text[i] !== "\n")
            i += text[i] === "\\" ? 2 : 1;
        i++;
    };
    const comment = () => {
        if (text.startsWith("//", i)) {
            const end = lineEnd(text, i);
            out.push({ start: i, end });
            i = end;
            return true;
        }
        if (text.startsWith("/*", i)) {
            const close = text.indexOf("*/", i + 2);
            const end = close < 0 ? text.length : close + 2;
            out.push({ start: i, end });
            i = end;
            return true;
        }
        return false;
    };
    const regex = () => {
        let j = i + 1;
        let inClass = false;
        while (j < text.length && text[j] !== "\n") {
            if (text[j] === "\\")
                j += 2;
            else if (text[j] === "[") {
                inClass = true;
                j++;
            }
            else if (text[j] === "]") {
                inClass = false;
                j++;
            }
            else if (text[j] === "/" && !inClass)
                break;
            else
                j++;
        }
        if (text[j] !== "/")
            return false;
        i = j + 1;
        while (/[a-z]/i.test(text[i] ?? ""))
            i++;
        return true;
    };
    const template = () => {
        i++;
        while (i < text.length && text[i] !== "`") {
            if (text[i] === "\\")
                i += 2;
            else if (text.startsWith("${", i)) {
                i += 2;
                code(true);
            }
            else
                i++;
        }
        i++;
    };
    const jsxTag = () => {
        const name = /^<([A-Za-z_$][\w$.:-]*)?/.exec(text.slice(i, i + 200));
        if (!name)
            return false;
        if (name[1] && /^(\s*(,|extends\b)|>\s*\()/.test(text.slice(i + name[0].length, i + name[0].length + 20)))
            return false;
        if (!name[1] && text[i + 1] !== ">")
            return false;
        i += name[0].length;
        while (i < text.length) {
            if (comment())
                continue;
            const c = text[i];
            if (c === "/" && text[i + 1] === ">") {
                i += 2;
                return true;
            }
            if (c === ">") {
                i++;
                break;
            }
            if (c === "{") {
                i++;
                code(true);
            }
            else if (c === '"' || c === "'")
                string(c);
            else
                i++;
        }
        while (i < text.length) {
            const c = text[i];
            if (c === "<" && text[i + 1] === "/") {
                i = text.indexOf(">", i);
                i = i < 0 ? text.length : i + 1;
                return true;
            }
            if (c === "<") {
                if (!jsxTag())
                    i++;
            }
            else if (c === "{") {
                i++;
                code(true);
            }
            else
                i++;
        }
        return true;
    };
    function code(nested) {
        let depth = 0;
        let expression = true;
        let afterDot = false;
        let newLine = false;
        while (i < text.length) {
            const c = text[i];
            if (/\s/.test(c)) {
                newLine ||= c === "\n";
                i++;
                continue;
            }
            const at = i;
            if (comment()) {
                newLine ||= text.slice(at, i).includes("\n");
                continue;
            }
            const postfix = !expression && !newLine;
            newLine = false;
            if (c === '"' || c === "'") {
                string(c);
                expression = false;
                afterDot = false;
                continue;
            }
            if (c === "`") {
                template();
                expression = false;
                afterDot = false;
                continue;
            }
            if (c === "/") {
                if (expression && regex())
                    expression = false;
                else {
                    i++;
                    expression = true;
                }
                afterDot = false;
                continue;
            }
            if (c === "<" && jsx && expression && jsxTag()) {
                expression = false;
                afterDot = false;
                continue;
            }
            if (/[\w$]/.test(c) || c.charCodeAt(0) > 127) {
                const start = i;
                while (i < text.length && (/[\w$]/.test(text[i]) || text.charCodeAt(i) > 127))
                    i++;
                expression = !afterDot && KEYWORDS_BEFORE_EXPRESSION.has(text.slice(start, i));
                afterDot = false;
                continue;
            }
            if ((c === "+" || c === "-") && text[i + 1] === c) {
                i += 2;
                afterDot = false;
                expression ||= !postfix;
                continue;
            }
            if (c === "!" && postfix && text[i + 1] !== "=") {
                i++;
                afterDot = false;
                continue;
            }
            i++;
            afterDot = c === "." && text[i] !== ".";
            if (c === "{") {
                depth++;
                expression = true;
            }
            else if (c === "}") {
                if (depth === 0 && nested)
                    return;
                depth--;
                expression = true;
            }
            else
                expression = !(c === ")" || c === "]" || c === ".");
        }
    }
    code(false);
    return out;
}
export function hashComments(text, kind) {
    const python = kind === "python";
    const out = [];
    let i = text.startsWith("#!") ? lineEnd(text, 0) : 0;
    const quotes = python ? ['"""', "'''", '"', "'"] : ['"', "'"];
    while (i < text.length) {
        if (text[i] === "\\" && !python) {
            i += 2;
            continue;
        }
        const heredoc = kind === "shell" && text.startsWith("<<", i) ? /^<<(-?)\s*(['"]?)(\w+)\2/.exec(text.slice(i, i + 80)) : null;
        if (heredoc) {
            const close = new RegExp(`\\n${heredoc[1] ? "\\t*" : ""}${heredoc[3]}(\\n|$)`).exec(text.slice(lineEnd(text, i)));
            i = close ? lineEnd(text, i) + close.index + close[0].length : text.length;
            continue;
        }
        const quote = quotes.find((q) => text.startsWith(q, i));
        if (quote && !(quote === "'" && kind === "config" && /\w/.test(text[i - 1] ?? ""))) {
            let j = i + quote.length;
            while (j < text.length && !text.startsWith(quote, j)) {
                if (text[j] === "\\" && (python || quote === '"'))
                    j++;
                if (python && quote.length === 1 && text[j] === "\n")
                    break;
                j++;
            }
            i = j + quote.length;
            continue;
        }
        if (text[i] === "#" && (i === 0 || /[\s;|&(]/.test(text[i - 1]))) {
            const end = lineEnd(text, i);
            out.push({ start: i, end });
            i = end;
            continue;
        }
        i++;
    }
    return out;
}
export function cComments(text, lineComments, from = 0, to = text.length) {
    const out = [];
    let i = from;
    while (i < to) {
        const quote = ['"""', '"', "'"].find((q) => text.startsWith(q, i));
        if (quote) {
            let j = i + quote.length;
            while (j < to && !text.startsWith(quote, j) && (quote.length > 1 || text[j] !== "\n"))
                j += text[j] === "\\" ? 2 : 1;
            i = j + quote.length;
            continue;
        }
        if (lineComments && text.startsWith("//", i)) {
            const end = Math.min(lineEnd(text, i), to);
            out.push({ start: i, end });
            i = end;
            continue;
        }
        if (text.startsWith("/*", i)) {
            const close = text.indexOf("*/", i + 2);
            const end = close < 0 || close + 2 > to ? to : close + 2;
            out.push({ start: i, end });
            i = end;
            continue;
        }
        i++;
    }
    return out;
}
function markupComments(text, from, to) {
    const out = [];
    for (let i = text.indexOf("<!--", from); i >= 0 && i < to; i = text.indexOf("<!--", i)) {
        const close = text.indexOf("-->", i + 4);
        const end = close < 0 ? to : close + 3;
        out.push({ start: i, end });
        i = end;
    }
    return out;
}
function htmlComments(text) {
    const out = [];
    let at = 0;
    for (const m of text.matchAll(/<(script|style)\b([^>]*)>([\s\S]*?)<\/\1>/gi)) {
        const start = m.index + m[0].indexOf(">") + 1;
        out.push(...markupComments(text, at, m.index));
        const body = m[3];
        if (m[1].toLowerCase() === "style")
            out.push(...cComments(text, false, start, start + body.length));
        else if (!/type\s*=\s*["']?(?!module|text\/javascript)[\w/+-]+/i.test(m[2])) {
            out.push(...jsComments(body, false).map((c) => ({ start: c.start + start, end: c.end + start })));
        }
        at = start + body.length;
    }
    out.push(...markupComments(text, at, text.length));
    return out;
}
function lineEnd(text, from) {
    const end = text.indexOf("\n", from);
    return end < 0 ? text.length : end;
}
export function bodyOf(raw) {
    return raw
        .replace(/^(\/\*+|<!--)|(\*+\/|-->)$/g, "")
        .split("\n")
        .map((l) => l.replace(/^\s*(\/\/+!?|\*|#+)\s?/, "").trimEnd())
        .join("\n")
        .trim();
}
const MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december|januari|februari|maart|mei|juni|juli|augustus|oktober";
const CONTENT = [
    ["todo", /\b(TODO|FIXME|XXX|HACK)\b/],
    ["excuse", /\b(for now|work-?around|work around|stopgap)\b|\btemporary\b(?! (folders?|homes?|files?|director(y|ies)|dirs?|tags?|copy|copies|names?|keys?|tables?|one|interruptions))/i],
    ["date", new RegExp(`\\b(\\d{4}-\\d{2}-\\d{2}|\\d{1,2} (${MONTHS}) \\d{4}|(${MONTHS}) \\d{1,2},? \\d{4})\\b`, "i")],
    ["process", new RegExp(`\\b(coordinator|council|Neon|Gemini|review round|vote[sd]?|voting|tester round)\\b|\\bowner(?:'s)? (choices?|decisions?|direction|remark|request|asked|said|chose|decided|wants|confirmed|agreed|\\d{1,2} (${MONTHS})\\b)|\\(the owner\\b|\\bthe owner,`, "i")],
    ["id", /\b([A-Z]{1,2}\d{1,2}[a-e]?|(?<!-)[A-Z]{1,3}-[A-Z]{2,}|(client|protocol|gallery|cloud|landing|supervisor|hq|owner|docs|assistant-engine|connection-engine)-\d+|docs:[a-z-]+-\d+|([Bb]ug|[Ii]ssue|PR|[Pp]ull request|[Tt]icket)s? #\d+|([Ff]ix(e[sd])?|[Cc]lose[sd]?|[Rr]esolve[sd]?)( by)?( PR)? #\d+|GH-\d+)\b/],
    ["version", /(?<![\w.])v?0\.\d{1,2}\.\d+(?![.\d])|\b(release|protocol) v?\d+\.\d+\.\d+\b/i],
    ["hq", /\byourcanvas-(hq|alpha-run)\b|\bhq\b|\bmockups(-beta)?\/|\b(voorstel|plan|besluit|ontwerp|onderzoek)-[a-z-]+\.md\b|\bpakketten\.md\b/i],
    ["banner", /([-=*#~_])\1{3,}|[─━═]{2,}/],
];
const CONTENT_ID = CONTENT.find(([rule]) => rule === "id")[1];
const CONTENT_HQ = CONTENT.find(([rule]) => rule === "hq")[1];
const LICENCE = /^(SPDX-License-Identifier:|Copyright\b.*\d{4}|\(c\) \d{4}|© ?\d{4}|Licensed under\b)/i;
const ID_NOT_A_PACKAGE = new Set(["MD5", "H1", "H2", "H3", "H4", "H5", "H6", "A4", "P256", "X11", "F1", "F2", "F12", "L1", "L2", "U2", "ES6", "YC1", "RC2", "RC4", "RE2", "T3", "M4", "A72", "CC0", "X-WR", "CC-BY", "BY-SA", "BY-ND", "BY-NC", "ML-KEM", "ML-DSA"]);
const DIRECTIVES = [
    [/\beslint-(disable|enable)|\beslint-env\b/, ["eslint"]],
    [/\bbiome-ignore/, ["@biomejs/biome", "biome"]],
    [/\bprettier-ignore\b/, ["prettier"]],
    [/\boxlint-disable/, ["oxlint"]],
    [/\b(c8|v8|istanbul) ignore\b/, ["c8", "nyc", "@vitest/coverage-v8", "@vitest/coverage-istanbul"]],
    [/\bshellcheck (disable|source|shell)=/, ["shellcheck"]],
    [/\bswiftlint:(disable|enable)/, ["swiftlint"]],
    [/\b(noqa|pylint:|type:\s*ignore)\b/, ["ruff", "flake8", "pylint", "mypy"]],
    [/\bdeno-lint-ignore/, ["deno"]],
];
const STOP = new Set("a an the of to for and or in on at by with from is are be this that it its as our we one all each any get gets set sets return returns make makes create creates new helper function method value values given current".split(" "));
const DECLARATION = /^\s*(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:async\s+)?(?:abstract\s+)?(?:function\*?|const|let|var|class|interface|type|enum|func|fun|def)\s+([A-Za-z_$][\w$]*)|^\s*(?:(?:public|private|protected|static|readonly|async|get|set|override|declare)\s+)*#?([A-Za-z_$][\w$]*)\s*[?!]?\s*[(:=<]/;
const stem = (w) => w.toLowerCase().replace(/(ies)$/, "y").replace(/(es|s)$/, "");
const wordsOf = (s) => s.match(/[A-Za-z]+/g) ?? [];
const nameWords = (name) => new Set(name.replace(/([a-z0-9])([A-Z])/g, "$1 $2").split(/[\s_$-]+/).filter(Boolean).map(stem));
export function restatesName(body, next) {
    const words = wordsOf(body);
    if (words.length === 0 || words.length > 10 || body.includes("\n"))
        return false;
    const m = DECLARATION.exec(next);
    const name = m?.[1] ?? m?.[2];
    if (!name)
        return false;
    const named = nameWords(name);
    const content = words.map(stem).filter((w) => !STOP.has(w));
    return content.length > 0 && content.every((w) => named.has(w));
}
const COMPANY = /\bgithub\.com\/(?!YourCanvas\/)[\w.-]+\/yourcanvas(?:-[\w-]+)?(?=[/.#\s]|$)/i;
const CODE = /^ {0,3}(`{3,}|~{3,})/;
export function checkMarkdown(file, text) {
    const findings = [];
    let fence = "";
    text.split("\n").forEach((l, i) => {
        const open = CODE.exec(l)?.[1];
        if (open && (!fence || (open[0] === fence[0] && open.length >= fence.length && !l.slice(l.indexOf(open) + open.length).trim()))) {
            fence = fence ? "" : open;
            return;
        }
        const prose = fence ? "" : l.replace(/(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g, "");
        const rules = [];
        if ([...prose.matchAll(new RegExp(CONTENT_ID, "g"))].some((m) => !ID_NOT_A_PACKAGE.has(m[1])))
            rules.push("id");
        if (CONTENT_HQ.test(l))
            rules.push("hq");
        if (COMPANY.test(l))
            rules.push("company");
        for (const rule of rules) {
            const digest = createHash("sha1").update(`${rule}\n${l.trim()}`).digest("hex").slice(0, 12);
            findings.push({ file, line: i + 1, lines: 1, rule, error: true, text: l.trim().slice(0, 120), id: `${file}#${digest}` });
        }
    });
    return findings;
}
const isTest = (file) => /(^|\/)(test|tests|__tests__)\/|\.(test|spec|heavy|browser)\.\w+$/.test(file);
export function check(file, text, repo) {
    const lexer = lexerFor(file, text);
    if (!lexer || GENERATED.test(text.slice(0, 600)))
        return [];
    const starts = [0];
    for (let i = 0; i < text.length; i++)
        if (text[i] === "\n")
            starts.push(i + 1);
    const lineOf = (pos) => {
        let lo = 0;
        let hi = starts.length - 1;
        while (lo < hi) {
            const mid = (lo + hi + 1) >> 1;
            if (starts[mid] <= pos)
                lo = mid;
            else
                hi = mid - 1;
        }
        return lo + 1;
    };
    const ownLine = (x) => /^[ \t]*$/.test(text.slice(starts[lineOf(x) - 1], x));
    const lineComment = (x) => /^(\/\/|#)/.test(text.slice(x, x + 2));
    const blocks = [];
    for (const c of lexer(text, file)) {
        const prev = blocks.at(-1);
        const joins = prev && lineComment(prev.last) && lineComment(c.start) && ownLine(prev.last) && ownLine(c.start)
            && /^[ \t]*\n[ \t]*$/.test(text.slice(prev.end, c.start));
        if (joins) {
            prev.last = c.start;
            prev.end = c.end;
            prev.raw.push(text.slice(c.start, c.end));
        }
        else
            blocks.push({ start: c.start, last: c.start, end: c.end, raw: [text.slice(c.start, c.end)] });
    }
    const tools = repo.tools;
    const findings = [];
    const from = text.startsWith("#!") ? lineEnd(text, 0) : 0;
    const firstCode = from + text.slice(from).search(/\S/);
    for (const block of blocks) {
        const all = block.raw.map(bodyOf).join("\n").split("\n");
        const body = all.filter((l) => !LICENCE.test(l)).join("\n").trim();
        if (!body || /^\/\/\/\s*<reference\b/.test(block.raw[0]))
            continue;
        const line = lineOf(block.start);
        const lines = lineOf(Math.max(block.start, block.end - 1)) - line + 1 - (all.length - all.filter((l) => !LICENCE.test(l)).length);
        const after = text.slice(block.end).replace(/^[ \t]*\n/, "");
        const apiDoc = repo.library && /^src\//.test(file) && block.raw[0].startsWith("/**") && /^\s*export\b/.test(after);
        const header = block.start === firstCode;
        const add = (rule, error) => {
            const digest = createHash("sha1").update(`${rule}\n${body}`).digest("hex").slice(0, 12);
            findings.push({ file, line, lines, rule, error, text: body.split("\n")[0].slice(0, 120), id: `${file}#${digest}` });
        };
        const sourceLine = text.slice(starts[line - 1], lineEnd(text, block.start));
        for (const [rule, pattern] of CONTENT) {
            const hit = body.split("\n").find((l) => {
                if (rule === "excuse")
                    return pattern.test(l.replace(/"[^"]*"|“[^”]*”/g, ""));
                if (rule === "date" && isTest(file))
                    return pattern.test(l.replace(/\b\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?\b/g, ""));
                if (rule === "version" && /@[0-9a-f]{40}\s+#/.test(sourceLine))
                    return false;
                if (rule === "id")
                    return [...l.matchAll(new RegExp(pattern, "g"))].some((m) => !ID_NOT_A_PACKAGE.has(m[1]));
                return pattern.test(l);
            });
            if (hit !== undefined)
                add(rule, true);
        }
        for (const [pattern, names] of DIRECTIVES) {
            if (pattern.test(body) && !names.some((n) => tools.has(n)))
                add("directive", true);
        }
        if (/@ts-ignore\b|@ts-expect-error\s*$/m.test(body))
            add("suppression", false);
        if (apiDoc)
            continue;
        if (lines > 10)
            add("block", true);
        else if (lines > (header ? 6 : 4))
            add("long", false);
        else if (lines === 1 && restatesName(body, after.split("\n")[0]))
            add("restates", false);
    }
    return findings;
}
export function toolsOf(root, files) {
    const tools = new Set();
    for (const file of files) {
        const base = path.basename(file);
        if (base === "package.json") {
            const pkg = JSON.parse(readFileSync(path.join(root, file), "utf8"));
            for (const field of ["dependencies", "devDependencies", "optionalDependencies"]) {
                for (const name of Object.keys(pkg[field] ?? {}))
                    tools.add(name);
            }
            for (const script of Object.values(pkg.scripts ?? {}))
                for (const w of wordsOf(script))
                    tools.add(w);
        }
        else if (/^\.github\/workflows\/.*\.ya?ml$/.test(file)) {
            for (const w of readFileSync(path.join(root, file), "utf8").match(/[\w@/.-]+/g) ?? [])
                tools.add(w);
        }
        else if (/^(\.?eslint(rc)?|eslint\.config)\b/.test(base))
            tools.add("eslint");
        else if (/^biome\.jsonc?$/.test(base))
            tools.add("biome");
        else if (/^\.prettierrc/.test(base))
            tools.add("prettier");
        else if (base === ".swiftlint.yml")
            tools.add("swiftlint");
        else if (base === "ruff.toml")
            tools.add("ruff");
    }
    return tools;
}
export function checkRepo(root) {
    const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 28 })
        .split("\0")
        .filter((f) => f && existsSync(path.join(root, f)) && statSync(path.join(root, f)).isFile());
    const prose = existsSync(path.join(root, "LICENSE"));
    const pkgPath = path.join(root, "package.json");
    const library = existsSync(pkgPath) && "exports" in JSON.parse(readFileSync(pkgPath, "utf8"));
    const repo = { tools: toolsOf(root, files), library };
    const baselinePath = path.join(root, BASELINE_FILE);
    const baseline = new Set(existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, "utf8")) : []);
    const findings = [];
    let comments = 0;
    let commentLines = 0;
    let scanned = 0;
    for (const file of files) {
        if (SKIP.test(file))
            continue;
        if (/\.md$/i.test(file)) {
            if (prose && file !== "docs/BUGLOG.md")
                findings.push(...checkMarkdown(file, readFileSync(path.join(root, file), "utf8")));
            continue;
        }
        if (!lexerFor(file) && path.extname(file))
            continue;
        const text = readFileSync(path.join(root, file), "utf8");
        const lexer = lexerFor(file, text);
        if (!lexer)
            continue;
        if (GENERATED.test(text.slice(0, 600)))
            continue;
        scanned++;
        const found = lexer(text, file);
        comments += found.length;
        const lines = new Set();
        let line = 1;
        let at = 0;
        for (const c of found) {
            for (; at < c.start; at++)
                if (text[at] === "\n")
                    line++;
            let end = line;
            for (let k = c.start; k < c.end - 1; k++)
                if (text[k] === "\n")
                    end++;
            for (let l = line; l <= end; l++)
                lines.add(l);
        }
        commentLines += lines.size;
        findings.push(...check(file, text, repo));
    }
    const ids = new Set(findings.filter((f) => f.error).map((f) => f.id));
    return {
        findings,
        failing: findings.filter((f) => f.error && !baseline.has(f.id)),
        stale: [...baseline].filter((id) => !ids.has(id)),
        comments,
        commentLines,
        files: scanned,
    };
}
const MESSAGES = {
    date: "a written date",
    process: "a person or a word of the process",
    id: "a package or bug id",
    version: "a release version",
    excuse: "an excuse (for now, temporary, workaround, stopgap)",
    todo: "TODO, FIXME, XXX or HACK",
    hq: "a reference to the hq repo or its docs",
    directive: "a directive for a tool this repo does not run",
    banner: "a divider banner",
    block: "a block of more than 10 lines",
    long: "a long block (over 4 lines, a file's header over 6)",
    restates: "repeats the name below it",
    suppression: "@ts-ignore, or @ts-expect-error without its reason",
    company: "a noncanonical project URL, which a public repo never mentions",
};
function main() {
    const { values } = parseArgs({ options: { warnings: { type: "boolean" }, "write-baseline": { type: "boolean" } } });
    const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
    const result = checkRepo(root);
    const show = (f) => `${f.file}:${f.line} ${f.error ? "error" : "warning"} ${MESSAGES[f.rule]} [${f.id}]\n    ${f.text}`;
    if (values["write-baseline"]) {
        const ids = [...new Set(result.findings.filter((f) => f.error).map((f) => f.id))].sort();
        writeFileSync(path.join(root, BASELINE_FILE), `${JSON.stringify(ids, null, 2)}\n`);
        console.log(`${BASELINE_FILE}: ${ids.length} ids`);
        return;
    }
    for (const f of result.failing)
        console.log(show(f));
    for (const id of result.stale)
        console.log(`${BASELINE_FILE}: ${id} no longer fails; remove it`);
    const warnings = result.findings.filter((f) => !f.error);
    if (values.warnings)
        for (const f of warnings)
            console.log(show(f));
    console.log(`${result.comments} comments, ${result.commentLines} comment lines in ${result.files} files; ${result.failing.length} errors, ${warnings.length} warnings.`);
    if (result.failing.length || result.stale.length)
        process.exitCode = 1;
}
if (import.meta.main)
    main();
