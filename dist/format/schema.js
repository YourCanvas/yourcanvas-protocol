import { Ajv2020 } from "ajv/dist/2020.js";
const meta = new Ajv2020({ strict: false, logger: false });
/**
 * A validator for a schema a package wrote (input, output, settings, a test's input): a fresh Ajv each, so `$id`s may
 * repeat.
 */
export function compileSchema(of) {
    if (!meta.validateSchema(of))
        throw new Error(`schema is invalid: ${meta.errorsText(meta.errors)}`);
    return new Ajv2020({ strict: false, validateFormats: false, logger: false, validateSchema: false }).compile(of);
}
