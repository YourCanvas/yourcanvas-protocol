import { readFileSync } from "node:fs";
import path from "node:path";
import { domainToASCII } from "node:url";
const rules = new Set();
const exceptions = new Set();
for (const line of readFileSync(path.join(import.meta.dirname, "..", "..", "data", "public-suffix.txt"), "utf8").split("\n")) {
    if (!line || line.startsWith("//"))
        continue;
    const exception = line.startsWith("!");
    const rule = (exception ? line.slice(1) : line).split(".").map((l) => (l === "*" ? l : domainToASCII(l))).join(".");
    (exception ? exceptions : rules).add(rule);
}
/**
 * How many labels of `host` (lower case, ASCII) are its public suffix, by the Public Suffix List's algorithm: an
 * exception rule first, else the longest matching rule, a `*` label matching any one label; else the last label alone.
 */
export function publicSuffixLabels(host) {
    const labels = host.split(".");
    let longest = 1;
    for (let n = labels.length; n >= 1; n--) {
        const tail = labels.slice(-n);
        if (exceptions.has(tail.join(".")))
            return n - 1;
        if (n > longest && (rules.has(tail.join(".")) || rules.has(["*", ...tail.slice(1)].join("."))))
            longest = n;
    }
    return longest;
}
export function narrowSuffix(suffix) {
    const labels = suffix.split(".");
    if (/^\d+$/.test(labels.at(-1)))
        return false;
    return labels.length - publicSuffixLabels(suffix) >= 2;
}
