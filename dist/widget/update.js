import { settingValueWrong } from "./settings.js";
const isRead = (step) => !Object.hasOwn(step, "list");
/**
 * The one rule for a newer version of a tile's gallery widget: it is safe when it reads only
 * sources the tile reads, on the same accounts, asks nothing the tile's connections do not answer, keeps every setting
 * the tile has with its value and has a default for each new one, and sets items aside only as the tile did. `file` is checked
 * (`derived` its check), so the home reads its format.
 */
export function carriedOver(file, derived, was, listed) {
    let byHand;
    const needs = (why) => void (byHand ??= why);
    const had = was.task.settings ?? {};
    const settings = {};
    for (const [id, s] of Object.entries(file.settings ?? {})) {
        const before = Object.hasOwn(had, id) ? had[id] : undefined;
        if (before && (before.kind === s.kind || s.from) && !settingValueWrong(s, before.value))
            settings[id] = before.value;
        else if (before || s.default === undefined)
            needs("setting");
    }
    if (Object.keys(had).some((id) => !Object.hasOwn(file.settings ?? {}, id)))
        needs("setting");
    const reads = file.steps.filter(isRead);
    const accounts = {};
    for (const id of was.task.accounts) {
        const a = listed.find((x) => x.id === id);
        if (!a)
            continue;
        const src = a.entry ?? a.source;
        const slot = derived.sources.find((s) => reads.some((r) => r.source === s.id) && (s.id === src || s.matching?.includes(src)));
        if (slot && !Object.hasOwn(accounts, slot.id))
            accounts[slot.id] = a.id;
    }
    const opened = file.tile.detail?.open?.read;
    const aside = file.tile.aside?.act;
    const used = [...reads.map((r) => r.source), ...Object.values(file.settings ?? {}).flatMap((s) => (s.from ? [s.from.source] : [])), ...(opened?.source ? [opened.source] : []), ...(aside?.source ? [aside.source] : [])];
    if (used.some((source) => !Object.hasOwn(accounts, source)))
        needs("source");
    const answers = {};
    for (const step of reads) {
        const shown = listed.find((a) => a.id === accounts[step.source])?.settings ?? {};
        for (const [key, ref] of Object.entries(step.settings ?? {})) {
            const v = shown[key];
            if (ref.field !== "host" && typeof v === "string" && v)
                answers[ref.$ask] = v;
        }
    }
    if (Object.keys(file.asks ?? {}).some((id) => !Object.hasOwn(answers, id)))
        needs("answer");
    const before = was.tile.aside?.act;
    if (aside && !(before?.operation === aside.operation && before.account === accounts[aside.source ?? ""]))
        needs("action");
    return { settings, accounts, answers, ...(byHand ? { byHand } : {}) };
}
