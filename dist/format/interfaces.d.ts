import type { JsonSchema } from "./types.ts";
/** The named source interfaces a source may declare in `implements` and a widget may stand on with `any`. */
export declare const INTERFACE_NAMES: readonly ["mail"];
export type InterfaceName = (typeof INTERFACE_NAMES)[number];
export interface InterfaceOperation {
    id: string;
    title: string;
    effect: "read" | "action";
    requiredInputs?: readonly string[];
    optionalInputs?: readonly string[];
    /** Inputs whose values are opaque IDs produced by the same source's list reads (may carry a source-specific `pattern`). */
    opaqueInputs?: readonly string[];
    requiredOutputFields?: readonly string[];
    itemRequiredFields?: readonly string[];
    /** Baseline schema used when checking an `any` widget before an implementing source is added. */
    input: JsonSchema;
    output: JsonSchema;
}
export declare const INTERFACES: Record<InterfaceName, {
    readonly operations: readonly InterfaceOperation[];
}>;
export declare const isInterfaceName: (value: unknown) => value is InterfaceName;
/** Why a source's operations do not satisfy a declared interface, or undefined when they do. */
export declare function interfaceProblem(iface: string, ops: ReadonlyArray<{
    id: string;
    effect: "read" | "action";
    input: JsonSchema;
    output: JsonSchema;
}>): string | undefined;
