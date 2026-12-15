import { type ValidateFunction } from "ajv/dist/2020.js";
import type { JsonSchema } from "./types.ts";
/**
 * A validator for a schema a package wrote (input, output, settings, a test's input): a fresh Ajv each, so `$id`s may
 * repeat.
 */
export declare function compileSchema(of: JsonSchema): ValidateFunction;
