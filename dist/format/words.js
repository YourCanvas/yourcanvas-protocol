/** A words file's tag: a language, maybe a script, maybe a region (`nl`, `pt-BR`, `zh-Hant-TW`). English is the package itself. */
export const WORDS_TAG = /^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$/;
/** A language a client may ask for: a tag in any case, as a browser gives it (`nl-NL`, `en-us`). */
export const ASKED_LANGUAGE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8}){0,4}$/;
/** A package's words in the order to try them for `language`, most specific first; none without a language. */
export function wordsChain(words, language) {
    if (!language)
        return [];
    const byLower = new Map(Object.entries(words).map(([tag, w]) => [tag.toLowerCase(), { tag, words: w }]));
    const parts = language.toLowerCase().split("-");
    return parts.map((_, i) => byLower.get(parts.slice(0, parts.length - i).join("-"))).filter((w) => w !== undefined);
}
/** The source's name in the chain's first language that has one, else its own. */
export const nameIn = (chain, name) => chain.find((c) => c.words.name)?.words.name ?? name;
/** The source's about or via in the chain's first language that has it, else its own; undefined when it has none. */
export const sourceTextIn = (chain, key, own) => own === undefined ? undefined : chain.find((c) => c.words[key])?.words[key] ?? own;
/** The settings' JSON Schema with each setting's title and description in the chain's first language that has it. */
export function settingsIn(chain, settings) {
    const properties = settings.properties;
    if (!properties || chain.length === 0)
        return settings;
    const out = structuredClone(settings);
    for (const [name, property] of Object.entries(out.properties)) {
        for (const key of ["title", "description"]) {
            const said = chain.find((c) => c.words.settings?.[name]?.[key] !== undefined)?.words.settings[name][key];
            if (said !== undefined)
                property[key] = said;
        }
    }
    return out;
}
/** An operation's title and sends in the chain's first language that has it, and that language; else undefined. */
export function operationIn(chain, id) {
    const found = chain.find((c) => c.words.operations?.[id]);
    return found && { tag: found.tag, ...found.words.operations[id] };
}
