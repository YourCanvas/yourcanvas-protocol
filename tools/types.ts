import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { compile, type JSONSchema } from "json-schema-to-typescript";

const root = path.resolve(import.meta.dirname, "..");
const contract = (file: string) => JSON.parse(readFileSync(path.join(root, "contracts", file), "utf8"));

type Schema = Record<string, any>;
const object = (properties: Record<string, Schema>, description?: string): Schema => ({
  type: "object", additionalProperties: false, required: Object.keys(properties), properties, ...(description ? { description } : {}),
});

function connectionEngine(): Schema {
  const openapi = contract("openapi.json");
  const json = (content: Schema | undefined) => content?.["application/json"]?.schema;
  const routes: Record<string, Schema> = {};
  for (const [route, operations] of Object.entries(openapi.paths as Record<string, Schema>)) {
    for (const [method, operation] of Object.entries(operations)) {
      if (method === "parameters") continue;
      const ok = Object.entries(operation.responses ?? {}).find(([code]) => /^2\d\d$/.test(code)) as [string, Schema] | undefined;
      const parts: Record<string, Schema> = {};
      const body = json(operation.requestBody?.content);
      if (body) parts.request = body;
      const answer = ok && json(ok[1].content);
      if (answer) parts.response = answer;
      routes[`${method.toUpperCase()} ${route}`] = object(parts, operation.summary ?? operation.description);
    }
  }
  const events = Object.fromEntries(Object.entries(openapi["x-events"] as Record<string, Schema>).map(([type, e]) => [type, { ...e.schema, description: e.description }]));
  return {
    title: "ConnectionEngine",
    description: "The connection engine's client protocol (contracts/openapi.json): its schemas, per route (method and path) the JSON of its request body and of its answer, and the data of each event of GET /events by its type.",
    ...object({ schemas: object(Object.fromEntries(Object.keys(openapi.components.schemas).map((name) => [name, { $ref: `#/components/schemas/${name}` }]))), routes: object(routes), events: object(events) }),
    components: { schemas: openapi.components.schemas },
  };
}

function assistantEngine(): Schema {
  const face = contract("interface.json");
  const commands = Object.fromEntries(Object.entries(face.commands as Record<string, Schema>).map(([name, c]) => [name, object({ input: c.input, output: c.output }, c.description)]));
  const events = Object.fromEntries(Object.entries(face.events as Record<string, Schema>).map(([type, e]) => [type, { ...e.data, description: e.description }]));
  return {
    title: "AssistantEngine",
    description: face.description,
    ...object({ commands: object(commands), event: face.event, events: object(events) }),
    $defs: face.$defs,
  };
}

const TYPES: Array<{ file: string; from: string; schema: () => Schema }> = [
  { file: "connection-engine.ts", from: "openapi.json", schema: connectionEngine },
  { file: "assistant-engine.ts", from: "interface.json", schema: assistantEngine },
  { file: "task.ts", from: "task.schema.json", schema: () => contract("task.schema.json") },
  { file: "widget.ts", from: "widget.schema.json", schema: () => contract("widget.schema.json") },
  { file: "canvas.ts", from: "canvas.schema.json", schema: () => contract("canvas.schema.json") },
  { file: "codes.ts", from: "codes.json", schema: () => contract("codes.json") },
];

function codeLists(): string {
  const { $defs } = contract("codes.json");
  const names = (key: string, def: { oneOf: Schema[] }) => JSON.stringify(def.oneOf.map((e) => e.properties[key].const), null, 2);
  return [
    "",
    "/** Every code of a refusal or a reason, in the order of contracts/codes.json. */",
    `export const CODES = ${names("code", $defs.coded)} as const satisfies readonly Coded["code"][];`,
    "",
    "/** Every kind of a run's outcome, in the order of contracts/codes.json. */",
    `export const OUTCOMES = ${names("kind", $defs.outcome)} as const satisfies readonly Outcome["kind"][];`,
    "",
    "/** Every reason a read failed or an action was not done, in the order of contracts/codes.json. */",
    `export const REASONS = ${JSON.stringify($defs.reason.oneOf.map((e: Schema) => e.const), null, 2)} as const satisfies readonly Reason[];`,
    "",
    "/** What each reason means for the person (`x-class` in contracts/codes.json). */",
    `export const REASON_CLASSES = ${JSON.stringify(Object.fromEntries($defs.reason.oneOf.map((e: Schema) => [e.const, e["x-class"]])), null, 2)} as const satisfies Record<Reason, "transient" | "the site changed" | "the person's step">;`,
    "",
  ].join("\n");
}

const SHARED: Record<string, { name: string; file: string }> = {
  "codes.json#/$defs/coded": { name: "Coded", file: "codes.ts" },
  "codes.json#/$defs/outcome": { name: "Outcome", file: "codes.ts" },
  "codes.json#/$defs/reason": { name: "Reason", file: "codes.ts" },
  "task.schema.json": { name: "ATask", file: "task.ts" },
  "widget.schema.json": { name: "AWidgetFileFormat7", file: "widget.ts" },
};

// json-schema-to-typescript resolves a `$ref` beside other keywords into a copy of what it points at, declared again
// under a numbered name (`ATask1`), so `{ "$ref", "description" }` is given as `{ "description", "allOf": [{ "$ref" }] }`.
function prepared(schema: Schema, imported: Set<string>): Schema {
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== "object") return node;
    const { $ref, ...rest } = node as Schema;
    const out = Object.fromEntries(Object.entries(rest).map(([key, value]) => [key, walk(value)]));
    if (typeof $ref !== "string") return out;
    if (!$ref.startsWith("#")) {
      const shared = SHARED[$ref];
      if (!shared) throw new Error(`tools/types.ts: add the $ref ${$ref} to SHARED`);
      imported.add(shared.name);
      return { ...out, tsType: shared.name };
    }
    return Object.keys(out).length === 0 ? { $ref } : { ...out, allOf: [{ $ref }] };
  };
  return walk(schema) as Schema;
}

/** The name json-schema-to-typescript gives a definition by its key: `canRun` is `CanRun`. */
const typeName = (key: string) => key.replace(/(?:^|[^A-Za-z0-9]+)([A-Za-z0-9])/g, (_, c: string) => c.toUpperCase());

export async function generated(): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const { file, from, schema } of TYPES) {
    const imported = new Set<string>();
    const given = prepared(schema(), imported);
    const text = await compile(given as JSONSchema, path.basename(file, ".ts"), {
      bannerComment: `// The types of contracts/${from}, generated by tools/types.ts: do not edit, run \`pnpm types\`.`,
      cwd: path.join(root, "contracts"),
      declareExternallyReferenced: true,
      unreachableDefinitions: true,
      customName: (_, key) => (key && imported.has(typeName(key)) ? `${typeName(key)}1` : undefined),
      $refOptions: { resolve: { http: false } },
    });
    const files = new Map<string, string[]>();
    for (const name of imported) {
      const from = Object.values(SHARED).find((s) => s.name === name)!.file;
      files.set(from, [...(files.get(from) ?? []), name].sort());
    }
    const imports = [...files].sort().flatMap(([from, names]) => [
      `import type { ${names.join(", ")} } from "./${from}";`,
      `export type { ${names.join(", ")} } from "./${from}";`,
    ]);
    const body = imports.length ? text.replace(/^(\/\/[^\n]*\n)/, `$1\n${imports.join("\n")}\n`) : text;
    out.set(file, file === "codes.ts" ? body + codeLists() : body);
  }
  return out;
}

if (import.meta.main) {
  for (const [file, text] of await generated()) writeFileSync(path.join(root, "src", "contracts", file), text);
}
