// A small regular expression run in linear time: every way through its automaton is followed at once,
// so no text and no pattern can make it backtrack.
export const MAX_PATTERN = 200;
export const MAX_TEXT = 2000;
const MAX_STATES = 4000;
const MAX_REPEAT = 100;
const isWord = (c) => c !== undefined && /^[A-Za-z0-9_]$/.test(c);
const isDigit = (c) => c >= "0" && c <= "9";
const isSpace = (c) => /^\s$/u.test(c);
const CLASSES = {
    d: isDigit, D: (c) => !isDigit(c), w: (c) => isWord(c), W: (c) => !isWord(c), s: isSpace, S: (c) => !isSpace(c),
};
const ESCAPABLE = "\\^$.|?*+()[]{}/-";
class Refused extends Error {
}
function parse(source, ignoreCase) {
    const chars = Array.from(source);
    let i = 0;
    const no = (why) => {
        throw new Refused(why);
    };
    const same = (a) => (ignoreCase ? (c) => c.toLowerCase() === a.toLowerCase() : (c) => c === a);
    const caseless = (test) => (ignoreCase ? (c) => test(c) || test(c.toLowerCase()) || test(c.toUpperCase()) : test);
    function escape(inClass) {
        const c = chars[i++];
        if (c === undefined)
            return no("it ends in a backslash");
        if (CLASSES[c])
            return CLASSES[c];
        if (!inClass && (c === "b" || c === "B"))
            return { assert: c };
        if (c === "t")
            return same("\t");
        if (c === "n")
            return same("\n");
        if (ESCAPABLE.includes(c))
            return same(c);
        if (/[0-9]/.test(c))
            return no("a backreference such as \\1: a pattern only tests, it refers back to nothing");
        if (c === "k" || c === "p" || c === "P")
            return no(`\\${c}: no named groups or Unicode properties`);
        return no(`\\${c}, which a pattern has not: \\d \\D \\w \\W \\s \\S \\b \\B \\t \\n, or a backslash before a sign`);
    }
    function klass() {
        const negated = chars[i] === "^";
        if (negated)
            i++;
        const tests = [];
        let first = true;
        while (chars[i] !== "]" || first) {
            first = false;
            const c = chars[i++];
            if (c === undefined)
                return no("a [ without its ]");
            let low;
            if (c === "\\") {
                const got = escape(true);
                if (typeof got !== "function")
                    return no("\\b in a class");
                if (Object.values(CLASSES).includes(got)) {
                    tests.push(got);
                    continue;
                }
                low = ESCAPABLE.includes(chars[i - 1]) ? chars[i - 1] : chars[i - 1] === "t" ? "\t" : "\n";
            }
            else
                low = c;
            if (chars[i] === "-" && chars[i + 1] !== undefined && chars[i + 1] !== "]") {
                i++;
                let high = chars[i++];
                if (high === "\\") {
                    high = chars[i++] ?? "";
                    if (!ESCAPABLE.includes(high))
                        return no("a range that ends in a class such as \\d");
                }
                if (high < low)
                    return no(`the range ${low}-${high}, which runs backwards`);
                const [a, b] = [low, high];
                tests.push((x) => x >= a && x <= b);
            }
            else {
                const a = low;
                tests.push((x) => x === a);
            }
        }
        i++;
        const inside = caseless((c) => tests.some((t) => t(c)));
        return negated ? (c) => !inside(c) : inside;
    }
    function atom() {
        const c = chars[i++];
        if (c === "(") {
            if (chars[i] === "?") {
                if (chars[i + 1] === ":")
                    i += 2;
                else
                    return no(chars[i + 1] === "=" || chars[i + 1] === "!" || chars[i + 1] === "<" ? "lookaround or a named group, such as (?= or (?<" : "(? other than (?:");
            }
            const inner = alternation();
            if (chars[i++] !== ")")
                return no("a ( without its )");
            return inner;
        }
        if (c === ")")
            return no("a ) without its (");
        if (c === "[")
            return { kind: "char", test: klass() };
        if (c === ".")
            return { kind: "char", test: (x) => x !== "\n" };
        if (c === "^" || c === "$")
            return { kind: "assert", at: c };
        if (c === "\\") {
            const got = escape(false);
            return typeof got === "function" ? { kind: "char", test: got } : { kind: "assert", at: got.assert };
        }
        if ("*+?{".includes(c))
            return no(`${c} with nothing before it to repeat`);
        return { kind: "char", test: same(c) };
    }
    function quantified() {
        let node = atom();
        for (;;) {
            const c = chars[i];
            let min;
            let max;
            if (c === "*")
                [min, max] = [0, null];
            else if (c === "+")
                [min, max] = [1, null];
            else if (c === "?")
                [min, max] = [0, 1];
            else if (c === "{") {
                const m = /^\{(\d{1,3})(,(\d{0,3}))?\}/.exec(chars.slice(i).join(""));
                if (!m)
                    return no("a { that is not {n}, {n,} or {n,m}");
                min = Number(m[1]);
                max = m[2] === undefined ? min : m[3] === "" ? null : Number(m[3]);
                if (min > MAX_REPEAT || (max !== null && (max > MAX_REPEAT || max < min)))
                    return no(`{${m[1]}${m[2] ?? ""}}: n and m at most ${MAX_REPEAT}, m not below n`);
                i += m[0].length - 1;
            }
            else
                return node;
            i++;
            if (chars[i] === "?")
                i++;
            if (node.kind === "assert")
                return no("a repeated ^, $ or \\b");
            node = { kind: "repeat", node, min, max };
        }
    }
    function sequence() {
        const parts = [];
        while (i < chars.length && chars[i] !== "|" && chars[i] !== ")")
            parts.push(quantified());
        return { kind: "seq", parts };
    }
    function alternation() {
        const options = [sequence()];
        while (chars[i] === "|") {
            i++;
            options.push(sequence());
        }
        return options.length === 1 ? options[0] : { kind: "alt", options };
    }
    const tree = alternation();
    if (i < chars.length)
        return no("a ) without its (");
    return tree;
}
function compile(tree) {
    const states = [{ op: "match" }];
    let work = 0;
    const add = (s) => {
        if (states.length >= MAX_STATES)
            throw new Refused("so many repeats that it grows too large: repeat less, or fewer times");
        states.push(s);
        return states.length - 1;
    };
    const build = (node, next) => {
        if (++work > MAX_STATES * 4)
            throw new Refused("so many repeats that it grows too large: repeat less, or fewer times");
        switch (node.kind) {
            case "char": return add({ op: "char", test: node.test, next });
            case "assert": return add({ op: "assert", at: node.at, next });
            case "seq": return node.parts.reduceRight((to, part) => build(part, to), next);
            case "alt": {
                const firsts = node.options.map((o) => build(o, next));
                return firsts.slice(0, -1).reduceRight((rest, first) => add({ op: "split", a: first, b: rest }), firsts.at(-1));
            }
            case "repeat": {
                let to = next;
                if (node.max === null) {
                    const loop = add({ op: "split", a: -1, b: next });
                    states[loop].a = build(node.node, loop);
                    to = loop;
                }
                else {
                    for (let k = node.min; k < node.max; k++)
                        to = add({ op: "split", a: build(node.node, to), b: next });
                }
                for (let k = 0; k < node.min; k++)
                    to = build(node.node, to);
                return to;
            }
        }
    };
    const start = build(tree, 0);
    states.push({ op: "split", a: start, b: start });
    return states;
}
const made = new Map();
export function makePattern(source, flags = "") {
    const key = `${flags}/${source}`;
    const known = made.get(key);
    if (known !== undefined)
        return known;
    let got;
    if (Array.from(source).length > MAX_PATTERN)
        got = `more than ${MAX_PATTERN} characters`;
    else if (flags !== "" && flags !== "i")
        got = `the flags ${JSON.stringify(flags)}: only "i", to ignore case`;
    else {
        try {
            const states = compile(parse(source, flags === "i"));
            got = { test: (text) => run(states, Array.from(text).slice(0, MAX_TEXT)) };
        }
        catch (error) {
            if (!(error instanceof Refused))
                throw error;
            got = error.message;
        }
    }
    if (made.size > 500)
        made.clear();
    made.set(key, got);
    return got;
}
function run(states, text) {
    const start = states.length - 1;
    const seen = new Int32Array(states.length).fill(-1);
    let generation = 0;
    const close = (from, at, into) => {
        const stack = [from];
        while (stack.length) {
            const n = stack.pop();
            if (seen[n] === generation)
                continue;
            seen[n] = generation;
            const s = states[n];
            if (s.op === "match")
                return true;
            if (s.op === "char")
                into.push(n);
            else if (s.op === "split")
                stack.push(s.b, s.a);
            else {
                const before = text[at - 1];
                const after = text[at];
                const holds = s.at === "^" ? at === 0 : s.at === "$" ? at === text.length : (isWord(before) !== isWord(after)) === (s.at === "b");
                if (holds)
                    stack.push(s.next);
            }
        }
        return false;
    };
    let current = [];
    for (let at = 0;; at++) {
        generation++;
        const reached = [];
        for (const n of current)
            if (close(n, at, reached))
                return true;
        if (close(start, at, reached))
            return true;
        if (at === text.length)
            return false;
        const c = text[at];
        current = [];
        for (const n of reached) {
            const s = states[n];
            if (s.test(c))
                current.push(s.next);
        }
    }
}
