import type { JsonSchema, Words } from "./types.ts";
/** A words file's tag: a language, maybe a script, maybe a region (`nl`, `pt-BR`, `zh-Hant-TW`). English is the package itself. */
export declare const WORDS_TAG: RegExp;
/** A language a client may ask for: a tag in any case, as a browser gives it (`nl-NL`, `en-us`). */
export declare const ASKED_LANGUAGE: RegExp;
/** A package's words in the order to try them for `language`, most specific first; none without a language. */
export declare function wordsChain<W = Words>(words: Record<string, W>, language: string | undefined): Array<{
    tag: string;
    words: W;
}>;
/** The source's name in the chain's first language that has one, else its own. */
export declare const nameIn: (chain: Array<{
    words: {
        name?: string;
    };
}>, name: string) => string;
/** The source's about or via in the chain's first language that has it, else its own; undefined when it has none. */
export declare const sourceTextIn: (chain: Array<{
    words: Pick<Words, "about" | "via">;
}>, key: "about" | "via", own: string | undefined) => string | undefined;
/** The settings' JSON Schema with each setting's title and description in the chain's first language that has it. */
export declare function settingsIn(chain: Array<{
    words: Words;
}>, settings: JsonSchema): JsonSchema;
/** An operation's title and sends in the chain's first language that has it, and that language; else undefined. */
export declare function operationIn(chain: Array<{
    tag: string;
    words: Words;
}>, id: string): {
    tag: string;
    title: string;
    sends?: string;
} | undefined;
