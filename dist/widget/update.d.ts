import type { WidgetDerived } from "../contracts/assistant-engine.ts";
import { type SettingValue, type TaskSetting } from "./settings.ts";
import type { Tile } from "./tiles.ts";
import type { Answer, WidgetFile } from "./widgets.ts";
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
    tile: {
        detail?: object;
        aside?: object;
    };
}
/**
 * The one rule for a newer version of a tile's gallery widget: it is safe when it reads only
 * sources the tile reads, on the same accounts, asks nothing the tile's connections do not answer, keeps every setting
 * the tile has with its value and has a default for each new one, and sets items aside only as the tile did. `file` is checked
 * (`derived` its check), so the home reads its format.
 */
export declare function carriedOver(file: NewerFile, derived: Pick<WidgetDerived, "sources">, was: {
    task: {
        accounts: string[];
        settings?: Record<string, TaskSetting>;
    };
    tile: Pick<Tile, "aside">;
}, listed: ListedAccount[]): CarriedOver;
