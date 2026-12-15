/**
 * How many labels of `host` (lower case, ASCII) are its public suffix, by the Public Suffix List's algorithm: an
 * exception rule first, else the longest matching rule, a `*` label matching any one label; else the last label alone.
 */
export declare function publicSuffixLabels(host: string): number;
export declare function narrowSuffix(suffix: string): boolean;
