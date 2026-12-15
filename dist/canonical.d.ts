/** The canonical JSON text of `value`. Throws on anything JSON cannot carry (NaN, Infinity, undefined, a lone surrogate). */
export declare function canonical(value: unknown): string;
