/** The named source interfaces a source may declare in `implements` and a widget may stand on with `any`. */
export const INTERFACE_NAMES = ["mail"];
const STRING_NONEMPTY = { type: "string", minLength: 1 };
const LIMIT_INPUT = { type: "integer", minimum: 1, maximum: 200, default: 50 };
const MAIL_OPERATIONS = [
    {
        id: "inbox.list",
        title: "List inbox",
        effect: "read",
        optionalInputs: ["limit"],
        requiredOutputFields: ["items"],
        itemRequiredFields: ["id", "from", "fromAddress", "subject", "snippet", "receivedAt", "unread", "messages", "lastFromMe", "picture"],
        input: { type: "object", properties: { limit: LIMIT_INPUT }, additionalProperties: false },
        output: {
            type: "object",
            required: ["items"],
            additionalProperties: false,
            properties: {
                items: {
                    type: "array",
                    items: {
                        type: "object",
                        required: ["id", "from", "fromAddress", "subject", "snippet", "receivedAt", "unread", "messages", "lastFromMe", "picture"],
                        additionalProperties: false,
                        properties: {
                            id: STRING_NONEMPTY,
                            from: { type: "string" },
                            fromAddress: { type: "string" },
                            subject: { type: "string" },
                            snippet: { type: "string" },
                            receivedAt: { type: "string", format: "date-time", minLength: 1 },
                            unread: { type: "boolean" },
                            messages: { type: "integer", minimum: 1 },
                            lastFromMe: { type: "boolean" },
                            picture: { type: ["string", "null"] },
                        },
                    },
                },
            },
        },
    },
    {
        id: "sent.list",
        title: "List sent mail",
        effect: "read",
        optionalInputs: ["limit"],
        requiredOutputFields: ["items"],
        itemRequiredFields: ["id", "to", "toAddress", "subject", "snippet", "sentAt", "messages"],
        input: { type: "object", properties: { limit: LIMIT_INPUT }, additionalProperties: false },
        output: {
            type: "object",
            required: ["items"],
            additionalProperties: false,
            properties: {
                items: {
                    type: "array",
                    items: {
                        type: "object",
                        required: ["id", "to", "toAddress", "subject", "snippet", "sentAt", "messages"],
                        additionalProperties: false,
                        properties: {
                            id: STRING_NONEMPTY,
                            to: { type: "string" },
                            toAddress: { type: "string" },
                            subject: { type: "string" },
                            snippet: { type: "string" },
                            sentAt: { type: ["string", "null"], format: "date-time", minLength: 1 },
                            messages: { type: ["integer", "null"], minimum: 1 },
                        },
                    },
                },
            },
        },
    },
    {
        id: "drafts.list",
        title: "List drafts",
        effect: "read",
        optionalInputs: ["limit"],
        requiredOutputFields: ["items"],
        itemRequiredFields: ["id", "subject", "snippet", "savedAt"],
        input: { type: "object", properties: { limit: LIMIT_INPUT }, additionalProperties: false },
        output: {
            type: "object",
            required: ["items"],
            additionalProperties: false,
            properties: {
                items: {
                    type: "array",
                    items: {
                        type: "object",
                        required: ["id", "subject", "snippet", "savedAt"],
                        additionalProperties: false,
                        properties: {
                            id: STRING_NONEMPTY,
                            subject: { type: "string" },
                            snippet: { type: "string" },
                            savedAt: { type: "string", format: "date-time", minLength: 1 },
                        },
                    },
                },
            },
        },
    },
    {
        id: "search.list",
        title: "Search mail",
        effect: "read",
        requiredInputs: ["query"],
        optionalInputs: ["limit"],
        requiredOutputFields: ["items"],
        itemRequiredFields: ["id", "from", "fromAddress", "subject", "snippet", "receivedAt", "unread", "starred", "messages", "labels"],
        input: {
            type: "object",
            required: ["query"],
            additionalProperties: false,
            properties: {
                query: { type: "string", minLength: 1, maxLength: 1500 },
                limit: LIMIT_INPUT,
            },
        },
        output: {
            type: "object",
            required: ["items"],
            additionalProperties: false,
            properties: {
                items: {
                    type: "array",
                    items: {
                        type: "object",
                        required: ["id", "from", "fromAddress", "subject", "snippet", "receivedAt", "unread", "starred", "messages", "labels"],
                        additionalProperties: false,
                        properties: {
                            id: STRING_NONEMPTY,
                            from: { type: "string" },
                            fromAddress: { type: "string" },
                            subject: { type: "string" },
                            snippet: { type: "string" },
                            receivedAt: { type: "string", format: "date-time", minLength: 1 },
                            unread: { type: "boolean" },
                            starred: { type: "boolean" },
                            messages: { type: "integer", minimum: 1 },
                            labels: {
                                type: ["array", "null"],
                                items: { type: "object", required: ["name"], additionalProperties: false, properties: { name: { type: "string" } } },
                            },
                        },
                    },
                },
            },
        },
    },
    {
        id: "mail.open",
        title: "Open a mail",
        effect: "read",
        requiredInputs: ["id"],
        opaqueInputs: ["id"],
        requiredOutputFields: ["id", "from", "fromAddress", "subject", "sentAt", "text"],
        input: { type: "object", required: ["id"], additionalProperties: false, properties: { id: { type: "string", minLength: 1, maxLength: 400 } } },
        output: {
            type: "object",
            required: ["id", "from", "fromAddress", "subject", "sentAt", "text"],
            additionalProperties: false,
            properties: {
                id: STRING_NONEMPTY,
                from: { type: "string" },
                fromAddress: STRING_NONEMPTY,
                subject: { type: "string" },
                sentAt: { type: "string", format: "date-time", minLength: 1 },
                text: { type: "string" },
            },
        },
    },
    {
        id: "mail.archive",
        title: "Archive a mail",
        effect: "action",
        requiredInputs: ["id", "subject", "fromAddress"],
        opaqueInputs: ["id"],
        input: {
            type: "object",
            required: ["id", "subject", "fromAddress"],
            additionalProperties: false,
            properties: {
                id: { type: "string", minLength: 1, maxLength: 400 },
                subject: { type: "string", minLength: 1, maxLength: 1000 },
                fromAddress: { type: "string", minLength: 3, maxLength: 320 },
            },
        },
        output: {
            type: "object",
            properties: {
                id: { type: ["string", "null"] },
                notice: { type: ["string", "null"] },
            },
        },
    },
];
export const INTERFACES = {
    mail: { operations: MAIL_OPERATIONS },
};
export const isInterfaceName = (value) => typeof value === "string" && INTERFACE_NAMES.includes(value);
const isSchemaObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
function typesOf(schema) {
    if (typeof schema.type === "string")
        return [schema.type];
    if (Array.isArray(schema.type))
        return schema.type.filter((t) => typeof t === "string");
    return [];
}
function acceptsType(allowed, candidate) {
    if (allowed.includes(candidate))
        return true;
    if (candidate === "integer" && allowed.includes("number"))
        return true;
    return false;
}
function valueListOf(schema) {
    if (Object.hasOwn(schema, "const"))
        return [schema.const];
    if (Array.isArray(schema.enum))
        return schema.enum;
    return undefined;
}
function sameValue(a, b) {
    return Object.is(a, b) || (typeof a === "object" && a !== null && typeof b === "object" && b !== null && JSON.stringify(a) === JSON.stringify(b));
}
const SAFE_SCHEMA_KEYWORDS = new Set([
    "$schema", "$comment", "title", "description", "default", "examples", "readOnly", "writeOnly", "deprecated",
    "type", "properties", "required", "additionalProperties", "items",
    "minimum", "maximum", "minLength", "maxLength", "minItems", "maxItems",
    "format", "enum", "const",
]);
function unsupportedKeyword(schema, allowPattern) {
    for (const key of Object.keys(schema)) {
        if (key === "pattern" && allowPattern)
            continue;
        if (!SAFE_SCHEMA_KEYWORDS.has(key))
            return key;
    }
    return undefined;
}
function schemaProblem(actual, expected, at, direction, opaque = false) {
    if (!isSchemaObj(actual))
        return `${at} must be a schema object`;
    const badKey = unsupportedKeyword(actual, direction === "output" || opaque || (typeof expected.pattern === "string" && actual.pattern === expected.pattern));
    if (badKey)
        return `${at} uses unsupported schema keyword ${JSON.stringify(badKey)}`;
    const actTypes = typesOf(actual);
    const expTypes = typesOf(expected);
    if (expTypes.length) {
        if (!actTypes.length)
            return `${at} must declare type ${expTypes.join(" | ")}`;
        if (direction === "input") {
            for (const t of expTypes) {
                if (!acceptsType(actTypes, t))
                    return `${at} must accept type ${t}`;
            }
            if (typeof actual.minimum === "number" && (typeof expected.minimum !== "number" || actual.minimum > expected.minimum)) {
                return `${at} minimum ${actual.minimum} is stricter than interface`;
            }
            if (typeof actual.maximum === "number" && (typeof expected.maximum !== "number" || actual.maximum < expected.maximum)) {
                return `${at} maximum ${actual.maximum} is stricter than interface`;
            }
            if (typeof actual.minLength === "number" && actual.minLength > 0 && (typeof expected.minLength !== "number" || actual.minLength > expected.minLength)) {
                return `${at} minLength ${actual.minLength} is stricter than interface`;
            }
            if (typeof actual.maxLength === "number" && (typeof expected.maxLength !== "number" || actual.maxLength < expected.maxLength)) {
                return `${at} maxLength ${actual.maxLength} is stricter than interface`;
            }
            if (typeof actual.minItems === "number" && actual.minItems > 0 && (typeof expected.minItems !== "number" || actual.minItems > expected.minItems)) {
                return `${at} minItems ${actual.minItems} is stricter than interface`;
            }
            if (typeof actual.maxItems === "number" && (typeof expected.maxItems !== "number" || actual.maxItems < expected.maxItems)) {
                return `${at} maxItems ${actual.maxItems} is stricter than interface`;
            }
            if (typeof actual.format === "string" && actual.format !== expected.format) {
                return `${at} requires format ${JSON.stringify(actual.format)} not guaranteed by interface`;
            }
            const actVals = valueListOf(actual);
            if (actVals !== undefined) {
                const expVals = valueListOf(expected);
                if (expVals === undefined || !expVals.every((v) => actVals.some((a) => sameValue(a, v)))) {
                    return `${at} restricts values with enum/const beyond interface`;
                }
            }
        }
        else {
            for (const t of actTypes) {
                if (!acceptsType(expTypes, t))
                    return `${at} emits type ${t}, which is not compatible with ${expTypes.join(" | ")}`;
            }
            if (typeof expected.format === "string" && actTypes.includes("string") && actual.format !== expected.format) {
                return `${at} must have format ${JSON.stringify(expected.format)}`;
            }
            if (typeof expected.minimum === "number" && (actTypes.includes("integer") || actTypes.includes("number"))) {
                if (typeof actual.minimum !== "number" || actual.minimum < expected.minimum) {
                    return `${at} must guarantee minimum >= ${expected.minimum}`;
                }
            }
            if (typeof expected.maximum === "number" && (actTypes.includes("integer") || actTypes.includes("number"))) {
                if (typeof actual.maximum !== "number" || actual.maximum > expected.maximum) {
                    return `${at} must guarantee maximum <= ${expected.maximum}`;
                }
            }
            if (typeof expected.minLength === "number" && expected.minLength > 0 && actTypes.includes("string")) {
                if (typeof actual.minLength !== "number" || actual.minLength < expected.minLength) {
                    return `${at} must guarantee minLength >= ${expected.minLength}`;
                }
            }
            if (typeof expected.maxLength === "number" && actTypes.includes("string")) {
                if (typeof actual.maxLength !== "number" || actual.maxLength > expected.maxLength) {
                    return `${at} must guarantee maxLength <= ${expected.maxLength}`;
                }
            }
            if (typeof expected.minItems === "number" && expected.minItems > 0 && actTypes.includes("array")) {
                if (typeof actual.minItems !== "number" || actual.minItems < expected.minItems) {
                    return `${at} must guarantee minItems >= ${expected.minItems}`;
                }
            }
            if (typeof expected.maxItems === "number" && actTypes.includes("array")) {
                if (typeof actual.maxItems !== "number" || actual.maxItems > expected.maxItems) {
                    return `${at} must guarantee maxItems <= ${expected.maxItems}`;
                }
            }
            const expVals = valueListOf(expected);
            if (expVals !== undefined) {
                if (typeof actual.format === "string" && actual.format !== expected.format) {
                    return `${at} requires format ${JSON.stringify(actual.format)} not guaranteed by interface`;
                }
                const actVals = valueListOf(actual);
                if (actVals === undefined || !actVals.every((a) => expVals.some((v) => sameValue(a, v)))) {
                    return `${at} must restrict output values to interface enum/const`;
                }
            }
        }
    }
    if (actTypes.includes("array") && expTypes.includes("array") && isSchemaObj(expected.items)) {
        const actItems = actual.items;
        if (!isSchemaObj(actItems))
            return `${at} items must be a schema object`;
        const itemErr = schemaProblem(actItems, expected.items, `${at}[]`, direction);
        if (itemErr)
            return itemErr;
    }
    if (actTypes.includes("object") && expTypes.includes("object")) {
        const expProps = isSchemaObj(expected.properties) ? expected.properties : undefined;
        const actProps = isSchemaObj(actual.properties) ? actual.properties : undefined;
        const expReq = new Set(Array.isArray(expected.required) ? expected.required : []);
        const actReq = new Set(Array.isArray(actual.required) ? actual.required : []);
        if (direction === "input") {
            for (const reqKey of actReq) {
                if (!expReq.has(reqKey))
                    return `${at}.${reqKey} cannot be required when interface does not require it`;
            }
            if (expProps) {
                for (const [key, expSchema] of Object.entries(expProps)) {
                    if (actProps && Object.hasOwn(actProps, key)) {
                        const err = schemaProblem(actProps[key], expSchema, `${at}.${key}`, "input");
                        if (err)
                            return err;
                    }
                    else if (actual.additionalProperties === false) {
                        return `${at}.${key} must be accepted`;
                    }
                }
            }
            if (expected.additionalProperties !== false && actual.additionalProperties === false) {
                return `${at} cannot forbid additionalProperties when interface allows them`;
            }
        }
        else {
            if (expProps) {
                for (const [key, expSchema] of Object.entries(expProps)) {
                    if (expReq.has(key)) {
                        if (!actProps || !Object.hasOwn(actProps, key) || !actReq.has(key)) {
                            return `${at}.${key} is required`;
                        }
                        const err = schemaProblem(actProps[key], expSchema, `${at}.${key}`, "output");
                        if (err)
                            return err;
                    }
                    else if (actProps && Object.hasOwn(actProps, key)) {
                        const err = schemaProblem(actProps[key], expSchema, `${at}.${key}`, "output");
                        if (err)
                            return err;
                    }
                }
            }
        }
    }
    return undefined;
}
/** Why a source's operations do not satisfy a declared interface, or undefined when they do. */
export function interfaceProblem(iface, ops) {
    if (!isInterfaceName(iface))
        return `unknown interface ${JSON.stringify(iface)}`;
    const byId = new Map(ops.map((o) => [o.id, o]));
    for (const need of INTERFACES[iface].operations) {
        const op = byId.get(need.id);
        if (!op)
            return `interface ${iface} requires operation ${need.id}`;
        if (op.effect !== need.effect)
            return `interface ${iface} requires ${need.id} to be a ${need.effect}, not ${op.effect}`;
        if (op.input.type !== "object")
            return `interface ${iface} requires ${need.id} input to be an object`;
        const badRootIn = unsupportedKeyword(op.input, false);
        if (badRootIn)
            return `interface ${iface} ${need.id} input uses unsupported schema keyword ${JSON.stringify(badRootIn)}`;
        if (op.output.type !== "object")
            return `interface ${iface} requires ${need.id} output to be an object`;
        const badRootOut = unsupportedKeyword(op.output, true);
        if (badRootOut)
            return `interface ${iface} ${need.id} output uses unsupported schema keyword ${JSON.stringify(badRootOut)}`;
        const inProps = (op.input.properties ?? {});
        const expInProps = (need.input.properties ?? {});
        const inReq = Array.isArray(op.input.required) ? op.input.required : [];
        const requiredIn = new Set(need.requiredInputs ?? []);
        const opaqueIn = new Set(need.opaqueInputs ?? []);
        const allowedIn = new Set([...(need.requiredInputs ?? []), ...(need.optionalInputs ?? [])]);
        for (const key of allowedIn) {
            if (!Object.hasOwn(inProps, key))
                return `interface ${iface} requires ${need.id} input.${key}`;
            if (Object.hasOwn(expInProps, key)) {
                const err = schemaProblem(inProps[key], expInProps[key], `interface ${iface} ${need.id} input.${key}`, "input", opaqueIn.has(key));
                if (err)
                    return err;
            }
        }
        const extraReq = inReq.filter((k) => !requiredIn.has(k));
        if (extraReq.length)
            return `interface ${iface} does not guarantee required input ${extraReq.join(", ")} to ${need.id}`;
        const outProps = (op.output.properties ?? {});
        const expOutProps = (need.output.properties ?? {});
        const outReq = new Set(Array.isArray(op.output.required) ? op.output.required : []);
        for (const field of need.requiredOutputFields ?? []) {
            if (!Object.hasOwn(outProps, field) || !outReq.has(field))
                return `interface ${iface} requires ${need.id} output.${field}`;
            if (Object.hasOwn(expOutProps, field)) {
                const err = schemaProblem(outProps[field], expOutProps[field], `interface ${iface} ${need.id} output.${field}`, "output");
                if (err)
                    return err;
            }
        }
        for (const [field, expSchema] of Object.entries(expOutProps)) {
            if (Object.hasOwn(outProps, field) && !(need.requiredOutputFields ?? []).includes(field)) {
                const err = schemaProblem(outProps[field], expSchema, `interface ${iface} ${need.id} output.${field}`, "output");
                if (err)
                    return err;
            }
        }
        if (need.itemRequiredFields?.length) {
            const items = outProps.items?.items;
            const expItems = (expOutProps.items?.items ?? undefined);
            const itemProps = (items?.properties ?? {});
            const expItemProps = (expItems?.properties ?? {});
            const itemReq = new Set(Array.isArray(items?.required) ? items.required : []);
            for (const field of need.itemRequiredFields) {
                if (!Object.hasOwn(itemProps, field) || !itemReq.has(field))
                    return `interface ${iface} requires ${need.id} output.items[].${field}`;
                if (Object.hasOwn(expItemProps, field)) {
                    const err = schemaProblem(itemProps[field], expItemProps[field], `interface ${iface} ${need.id} output.items[].${field}`, "output");
                    if (err)
                        return err;
                }
            }
        }
    }
    return undefined;
}
