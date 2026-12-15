/** A widget's named sizes, smallest first (contracts/interface.json, `$defs.grid`). */
export type SizeName = "small" | "wide" | "tall" | "square" | "large";
/** The designer's recipes, each with what it is for, its smallest size and its example (examples/recipes/<name>.json). */
export declare const RECIPES: Record<string, {
    line: string;
    smallest: SizeName;
}>;
