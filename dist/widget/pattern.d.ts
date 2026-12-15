export declare const MAX_PATTERN = 200;
export declare const MAX_TEXT = 2000;
export interface Pattern {
    test(text: string): boolean;
}
export declare function makePattern(source: string, flags?: string): Pattern | string;
