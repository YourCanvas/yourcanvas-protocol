/**
 * One canvas as a file the person saves and imports on any home (canvas.export, canvas.import): its name, what it is for, its wall, its text's colour, its widgets with their places and looks, and the tasks behind them. The sources a task reads are slots, never an account: an importing home reads each with an account of its own. Never an account's id or name, a sign-in, a key, a secret setting, a result, notes or what a check kept. At most 950,000 bytes.
 */
export interface ACanvasFileFormat1 {
    /**
     * What the file is: a canvas.
     */
    yourcanvas: "canvas";
    /**
     * The format of this file: 1. An engine refuses a later format it does not know.
     */
    version: number;
    canvas: {
        name: string;
        purpose: "personal" | "business" | "both" | null;
        /**
         * One of the app's photos by its id, a colour as #rrggbb, or an own photo: a JPEG, base64, which the importing home decodes and encodes again.
         */
        wall: {
            photo: string;
        } | {
            colour: string;
        } | {
            own: string;
        };
        text: string;
    };
    /**
     * The slots the tasks read, by a name of the file's own (a1, a2, ...): each its source only, never an account or its settings. A source of an MCP server (mcp:) stays on its home.
     */
    accounts: {
        [k: string]: {
            source: string;
        };
    };
    /**
     * The tasks behind the widgets, each once, as task.schema.json describes a task, its accounts and every step's account a slot; `on` is not carried: the importing home decides.
     *
     * @maxItems 40
     */
    tasks: {
        [k: string]: unknown;
    }[];
    /**
     * @maxItems 40
     */
    widgets: {
        /**
         * Its number in this file, unique: a text widget's value from another widget names it.
         */
        id: number;
        look: string;
        places: {
            wide: Place;
            medium: Place;
            narrow: Place;
        };
        /**
         * Its tile as tile.add takes it (widget format 5 and later), `task` the index of its task in `tasks`, or null for a text widget with no task; a read that opens an item and the action that sets one aside name a slot.
         */
        tile: {
            task?: number | null;
            [k: string]: unknown;
        };
    }[];
}
/**
 * This interface was referenced by `ACanvasFileFormat1`'s JSON-Schema
 * via the `definition` "place".
 */
export interface Place {
    x: number;
    y: number;
    w: number;
    h: number;
}
