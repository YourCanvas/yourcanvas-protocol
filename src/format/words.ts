import type { JsonSchema, Words } from "./types.ts";

/** A words file's tag: a language, maybe a script, maybe a region (`nl`, `pt-BR`, `zh-Hant-TW`). English is the package itself. */
export const WORDS_TAG = /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$/;

/** A language a client may ask for: a tag in any case, as a browser gives it (`nl-NL`, `en-us`). */
export const ASKED_LANGUAGE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,4}$/;

/** A package's words in the order to try them for `language`, most specific first; none without a language. */
export function wordsChain<W = Words>(words: Record<string, W>, language: string | undefined): Array<{ tag: string; words: W }> {
  if (!language) return [];
  const byLower = new Map(Object.entries(words).map(([tag, w]) => [tag.toLowerCase(), { tag, words: w }]));
  const parts = language.toLowerCase().split("-");
  return parts.map((_, i) => byLower.get(parts.slice(0, parts.length - i).join("-"))).filter((w) => w !== undefined);
}

/** The source's name in the chain's first language that has one, else its own. */
export const nameIn = (chain: Array<{ words: { name?: string } }>, name: string): string => chain.find((c) => c.words.name)?.words.name ?? name;

/** The source's about or via in the chain's first language that has it, else its own; undefined when it has none. */
export const sourceTextIn = (chain: Array<{ words: Pick<Words, "about" | "via"> }>, key: "about" | "via", own: string | undefined): string | undefined =>
  own === undefined ? undefined : chain.find((c) => c.words[key])?.words[key] ?? own;

/** The settings' JSON Schema with each setting's title and description in the chain's first language that has it. */
export function settingsIn(chain: Array<{ words: Words }>, settings: JsonSchema): JsonSchema {
  const properties = settings.properties as Record<string, Record<string, unknown>> | undefined;
  if (!properties || chain.length === 0) return settings;
  const out = structuredClone(settings);
  for (const [name, property] of Object.entries(out.properties as Record<string, Record<string, unknown>>)) {
    for (const key of ["title", "description"] as const) {
      const said = chain.find((c) => c.words.settings?.[name]?.[key] !== undefined)?.words.settings![name]![key];
      if (said !== undefined) property[key] = said;
    }
  }
  return out;
}

/** An operation's title and sends in the chain's first language that has it, and that language; else undefined. */
export function operationIn(chain: Array<{ tag: string; words: Words }>, id: string): { tag: string; title: string; sends?: string } | undefined {
  const found = chain.find((c) => c.words.operations?.[id]);
  return found && { tag: found.tag, ...(found.words.operations![id] as { title: string; sends?: string }) };
}
