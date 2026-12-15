/** The designer's recipes, each its file in examples/recipes/ without its sample, with its line and its smallest size. */
export declare const RECIPE_EXAMPLES: Array<{
    name: string;
    line: string;
    smallest: string;
    text: string;
}>;
/** The guide's examples beside the recipes, each a tile as its file in examples/tiles/ has it, with the line before it: what no recipe shows. */
export declare const TILE_EXAMPLES: Array<{
    file: string;
    line: string;
    text: string;
}>;
/** Three options on one read, as `options` of propose_task takes them, with the fixed run they stand on (examples/options/). */
export declare const OPTION_EXAMPLE: string;
/** The guide's examples of a fixed run with a list step, each its steps and its tile as its file in examples/steps/ has them. */
export declare const STEP_EXAMPLES: Array<{
    file: string;
    line: string;
    text: string;
}>;
/** The guide, as an assistant reads it in its instructions: taste first, then the language of values, then examples. */
export declare const TILE_GUIDE: string;
