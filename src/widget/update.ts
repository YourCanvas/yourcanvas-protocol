import type { WidgetDerived } from "../contracts/assistant-engine.ts";
import { settingValueWrong, type SettingValue, type TaskSetting } from "./settings.ts";
import type { Tile } from "./tiles.ts";
import type { Answer, ReadStep, WidgetFile } from "./widgets.ts";

/** An account as the connection engine lists it (`GET /accounts`), as far as a newer version reads it. */
export interface ListedAccount {
  id: string;
  source: string;
  entry?: string;
  settings?: Record<string, unknown>;
}

/** Why a newer version waits for the person: it reads a source, asks an answer, needs a setting or acts in a way the tile did not. */
export type ByHand = "source" | "answer" | "setting" | "action";

/**
 * What a newer version of a gallery widget takes from the tile it replaces: the settings whose values still fit, the
 * accounts it read each source with, and the answers its connections were made with. With `byHand` the newer version
 * needs the person; without it, it takes nothing new and the engine may put it in the tile's place by itself.
 */
export interface CarriedOver {
  settings: Record<string, SettingValue>;
  /** Per source the newer version's steps read, the account the tile read it with. */
  accounts: Record<string, string>;
  answers: Record<string, Answer>;
  byHand?: ByHand;
}

/** The parts of a newer widget file the rule reads. */
export interface NewerFile {
  asks?: Record<string, unknown>;
  settings?: WidgetFile["settings"];
  steps: WidgetFile["steps"];
  /** As in the file: the read that opens an item and the set-aside name a source. */
  tile: { detail?: object; aside?: object };
}

const isRead = (step: WidgetFile["steps"][number]): step is ReadStep => !Object.hasOwn(step, "list");

/**
 * The one rule for a newer version of a tile's gallery widget: it is safe when it reads only
 * sources the tile reads, on the same accounts, asks nothing the tile's connections do not answer, keeps every setting
 * the tile has with its value and has a default for each new one, and sets items aside only as the tile did. `file` is checked
 * (`derived` its check), so the home reads its format.
 */
export function carriedOver(
  file: NewerFile,
  derived: Pick<WidgetDerived, "sources">,
  was: { task: { accounts: string[]; settings?: Record<string, TaskSetting> }; tile: Pick<Tile, "aside"> },
  listed: ListedAccount[],
): CarriedOver {
  let byHand: ByHand | undefined;
  const needs = (why: ByHand) => void (byHand ??= why);
  const had = was.task.settings ?? {};
  const settings: Record<string, SettingValue> = {};
  for (const [id, s] of Object.entries(file.settings ?? {})) {
    const before = Object.hasOwn(had, id) ? had[id]! : undefined;
    if (before && (before.kind === s.kind || s.from) && !settingValueWrong(s, before.value)) settings[id] = before.value;
    else if (before || s.default === undefined) needs("setting");
  }
  if (Object.keys(had).some((id) => !Object.hasOwn(file.settings ?? {}, id))) needs("setting");
  const reads = file.steps.filter(isRead);
  const accounts: Record<string, string> = {};
  for (const id of was.task.accounts) {
    const a = listed.find((x) => x.id === id);
    if (!a) continue;
    const src = a.entry ?? a.source;
    const slot = derived.sources.find((s) => reads.some((r) => r.source === s.id) && (s.id === src || s.matching?.includes(src)));
    if (slot && !Object.hasOwn(accounts, slot.id)) accounts[slot.id] = a.id;
  }
  const opened = (file.tile.detail as { open?: { read: { source?: string } } } | undefined)?.open?.read;
  const aside = (file.tile.aside as { act: { source?: string; operation: string } } | undefined)?.act;
  const used = [...reads.map((r) => r.source), ...Object.values(file.settings ?? {}).flatMap((s) => (s.from ? [s.from.source] : [])), ...(opened?.source ? [opened.source] : []), ...(aside?.source ? [aside.source] : [])];
  if (used.some((source) => !Object.hasOwn(accounts, source))) needs("source");
  const answers: Record<string, Answer> = {};
  for (const step of reads) {
    const shown = listed.find((a) => a.id === accounts[step.source])?.settings ?? {};
    for (const [key, ref] of Object.entries(step.settings ?? {})) {
      const v = shown[key];
      if (ref.field !== "host" && typeof v === "string" && v) answers[ref.$ask] = v;
    }
  }
  if (Object.keys(file.asks ?? {}).some((id) => !Object.hasOwn(answers, id))) needs("answer");
  const before = was.tile.aside?.act as { account?: string; operation?: string } | undefined;
  if (aside && !(before?.operation === aside.operation && before.account === accounts[aside.source ?? ""])) needs("action");
  return { settings, accounts, answers, ...(byHand ? { byHand } : {}) };
}
