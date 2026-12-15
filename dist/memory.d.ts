/** The instructions, in characters (code points). */
export declare const INSTRUCTIONS_CHARS = 4000;
/** One fact, in characters, on one line. */
export declare const FACT_CHARS = 300;
/** The facts a home keeps. */
export declare const FACTS_MOST = 2000;
/** The changes one memory proposal holds. */
export declare const CHANGES_MOST = 3;
/** The facts one message may remember at once. */
export declare const REMEMBER_MOST = 3;
/** The facts one search gives. */
export declare const SEARCH_MOST = 20;
/** A count of characters left shows from this many on. */
export declare const COUNT_FROM = 200;
/** What of the memory a run is given, in UTF-8 bytes; the rest an agent run finds with search_memory. */
export declare const MEMORY_SLICE: {
    readonly agentRun: 4096;
    readonly oneQuestion: 1024;
};
/** The format of memory.export's file. */
export declare const MEMORY_EXPORT_FORMAT = 1;
/** Which runs read the instructions and the memory; a conversation always reads both, an AI list step neither. */
export interface MemoryUses {
    instructions: {
        oneQuestion: boolean;
        agentRun: boolean;
    };
    memory: {
        oneQuestion: boolean;
        agentRun: boolean;
    };
}
export declare const MEMORY_USES: MemoryUses;
/** A task's own choice, over the default (the task schema's `personal`). */
export interface Personal {
    instructions?: boolean;
    memory?: boolean;
}
/**
 * What a run reads, in one place: a conversation both; a one question or an agent run its task's own choice, else the
 * person's default for its kind of run. An AI list step reads neither and never asks.
 */
export declare function reads(uses: MemoryUses, kind: "conversation" | "one question" | "agent run", personal?: Personal): {
    instructions: boolean;
    memory: boolean;
};
/** Characters as a person counts them. */
export declare const chars: (text: string) => number;
/**
 * Whether a text holds what looks like a key, a password or a code: a credential word with its value ("my password is
 * hunter2", "PIN: 4821"), a key with a known prefix, a JWT, a private key, or a long run of letters and digits that is
 * not part of a link. Prose with a plain "code" passes ("Postal code 3511", "Currency code EUR").
 */
export declare function looksSecret(text: string): boolean;
