// RFC 8785 (JSON Canonicalization Scheme).
/** The canonical JSON text of `value`. Throws on anything JSON cannot carry (NaN, Infinity, undefined, a lone surrogate). */
export function canonical(value) {
    if (value === null || typeof value === "boolean")
        return JSON.stringify(value);
    if (typeof value === "number") {
        if (!Number.isFinite(value))
            throw new TypeError("JSON has no number for " + value);
        return JSON.stringify(value); // ECMAScript number serialisation, as RFC 8785 prescribes.
    }
    if (typeof value === "string") {
        if (!value.isWellFormed())
            throw new TypeError("A string holds a lone surrogate.");
        return JSON.stringify(value);
    }
    if (Array.isArray(value))
        return `[${value.map(canonical).join(",")}]`;
    if (typeof value === "object") {
        // The default sort compares UTF-16 code units, which is the order RFC 8785 asks for.
        const record = value;
        const keys = Object.keys(record).sort();
        return `{${keys.map((k) => `${canonical(k)}:${canonical(record[k])}`).join(",")}}`;
    }
    throw new TypeError(`JSON has no ${typeof value}.`);
}
