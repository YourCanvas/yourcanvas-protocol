import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { breaks, numbersOf, verdict, type Contracts } from "../tools/compatible.ts";

const root = path.resolve(import.meta.dirname, "..");
const git = (...args: string[]) => execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26 });
const byVersion = (a: string, b: string) => {
  const [x, y] = [a, b].map((t) => t.slice(1).split(".").map(Number));
  for (let i = 0; i < 3; i++) if (x![i] !== y![i]) return x![i]! - y![i]!;
  return 0;
};

function contractsAt(tag?: string): Contracts {
  const read = (file: string) => (tag ? git("show", `${tag}:${file}`) : readFileSync(path.join(root, file), "utf8"));
  return { openapi: JSON.parse(read("contracts/openapi.json")), assistantInterface: JSON.parse(read("contracts/interface.json")), ...numbersOf(read("src/signing.ts")) };
}

test("the contracts against the previous tag's: nothing gone or changed without its number raised", (t) => {
  let shallow: string;
  try {
    shallow = git("rev-parse", "--is-shallow-repository").trim();
  } catch {
    return t.skip("no git here: an installed copy has nothing to compare");
  }
  assert.equal(shallow, "false", "a shallow clone has no earlier tags: fetch the whole history and the tags");
  const previous = git("tag", "--merged", "HEAD", "--no-contains", "HEAD", "--list", "v*").split("\n").filter((tag) => /^v\d+\.\d+\.\d+$/.test(tag)).sort(byVersion).at(-1);
  if (!previous) return t.skip("no earlier tag: this one is the base");
  assert.deepEqual(verdict(contractsAt(previous), contractsAt()), [], `against ${previous}`);
});

type Json = any;
function pair(edit: (c: Json) => void): [Contracts, Contracts] {
  const make = (): Contracts => ({
    protocol: 2, oldest: 2,
    assistantInterface: {
      commands: {
        "task.get": {
          input: { type: "object", additionalProperties: false, required: ["name"], properties: { name: { type: "string", maxLength: 80 }, at: { type: "integer" } } },
          output: {
            type: "object", required: ["name", "on"],
            properties: {
              name: { type: "string" }, on: { type: "boolean" }, look: { enum: ["glass", "paper"] },
              until: { oneOf: [{ type: "null" }, { type: "integer" }] },
              outcome: { oneOf: [{ type: "null" }, { $ref: "codes.json#/$defs/outcome" }] },
              last: { oneOf: [{ type: "object", required: ["kind"], properties: { kind: { const: "done" } } }] },
            },
          },
        },
      },
      events: { "run finished": { data: { type: "object", required: ["id"], properties: { id: { type: "integer" } } } } },
    },
    openapi: {
      security: [{ deviceSignature: [] }],
      paths: {
        "/health": { get: { security: [], responses: { "200": { content: { "application/json": { schema: { type: "object" } } } } } } },
        "/accounts": {
          parameters: [{ in: "query", name: "limit", required: true, schema: { type: "integer" } }],
          get: { parameters: [{ in: "query", name: "language", schema: { type: "string" } }, { in: "query", name: "limit", required: false, schema: { type: "integer" } }], responses: { "200": { content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Account" } } } } } } },
          post: { requestBody: { content: { "application/json": { schema: { $ref: "#/components/schemas/AccountRequest" } } } }, responses: { "201": { content: { "application/json": { schema: { $ref: "#/components/schemas/Account" } } } } } },
        },
      },
      components: {
        schemas: {
          Account: { type: "object", required: ["id", "kind"], properties: { id: { type: "string" }, kind: { enum: ["open", "signed in"] }, problem: { $ref: "codes.json#/$defs/coded" } } },
          AccountRequest: { type: "object", additionalProperties: false, required: ["source"], properties: { source: { type: "string" }, settings: { type: "object" } } },
        },
      },
      "x-events": { "account removed": { schema: { type: "object", required: ["id"], properties: { id: { type: "string" } } } } },
      "x-supervisor": {
        paths: {
          "/supervisor/state": { get: { "x-core": true } },
          "/supervisor/pair": { post: { security: [], "x-core": true } },
          "/supervisor/devices": { get: {} },
          "/supervisor/gallery/icon/{source}": { get: { security: [] } },
        },
      },
    },
  });
  const now = make();
  edit(now);
  return [make(), now];
}

test("additions raise nothing: a command, a route, a supervisor route, an event, an optional input field, an answer's field, enum value and code", () => {
  const [was, now] = pair((c) => {
    c.assistantInterface.commands["task.pin"] = { input: { type: "object" }, output: { type: "object" } };
    c.assistantInterface.commands["task.get"].input.properties.why = { type: "string" };
    c.assistantInterface.commands["task.get"].output.properties.extra = { type: "string" };
    c.assistantInterface.commands["task.get"].output.required.push("extra");
    c.assistantInterface.commands["task.get"].output.properties.look.enum.push("night");
    c.assistantInterface.events["run queued"] = { data: { type: "object" } };
    c.openapi.paths["/mcp-servers"] = { get: { responses: {} } };
    c.openapi.components.schemas.Account.properties.kind.enum.push("mcp");
    c.openapi["x-events"]["catalogue changed"] = { schema: { type: "object" } };
    c.openapi["x-supervisor"].paths["/supervisor/connect"] = { get: {} };
    c.assistantInterface.commands["task.get"].input.properties.name.maxLength = 120;
    c.assistantInterface.commands["task.get"].output.properties.last.oneOf.push({ type: "object", required: ["kind"], properties: { kind: { const: "failed" } } });
    c.openapi.paths["/accounts"].get.parameters[0].schema = { type: ["string", "null"] };
  });
  assert.deepEqual(breaks(was, now), []);
  assert.deepEqual(verdict(was, now), []);
});

test("something gone raises OLDEST_PROTOCOL past the previous PROTOCOL: a command, a route, an event, and a supervisor route (C3)", () => {
  const edits: Array<[string, (c: Json) => void]> = [
    ["command task.get", (c) => delete c.assistantInterface.commands["task.get"]],
    ["assistant event run finished", (c) => delete c.assistantInterface.events["run finished"]],
    ["route POST /accounts", (c) => delete c.openapi.paths["/accounts"].post],
    ["connection event account removed", (c) => delete c.openapi["x-events"]["account removed"]],
    ["supervisor GET /supervisor/devices", (c) => delete c.openapi["x-supervisor"].paths["/supervisor/devices"]],
  ];
  for (const [what, edit] of edits) {
    const [was, now] = pair(edit);
    assert.deepEqual(breaks(was, now), [{ what, how: "gone", core: false }], what);
    assert.deepEqual(verdict(was, now), [`${what} is gone: raise OLDEST_PROTOCOL above 2.`], what);
    assert.deepEqual(verdict(was, { ...now, protocol: 3 }), [`${what} is gone: raise OLDEST_PROTOCOL above 2.`], `${what}: PROTOCOL alone is not enough`);
    assert.deepEqual(verdict(was, { ...now, protocol: 3, oldest: 3 }), [], `${what}: both raised`);
  }
});

test("something changed raises PROTOCOL: an input that takes less, an answer that says less or another type, a route signed now", () => {
  const edits: Array<[string, string, (c: Json) => void]> = [
    ["command task.get", "input: .at is required", (c) => c.assistantInterface.commands["task.get"].input.required.push("at")],
    ["command task.get", "input: .at is no longer taken", (c) => delete c.assistantInterface.commands["task.get"].input.properties.at],
    ["command task.get", "input: .name is integer, was string", (c) => (c.assistantInterface.commands["task.get"].input.properties.name = { type: "integer" })],
    ["command task.get", "input: .name has maxLength 40, was 80", (c) => (c.assistantInterface.commands["task.get"].input.properties.name.maxLength = 40)],
    ["command task.get", "answer: .on is no longer always said", (c) => c.assistantInterface.commands["task.get"].output.required.pop()],
    ["command task.get", "answer: .on is boolean or null, was boolean", (c) => (c.assistantInterface.commands["task.get"].output.properties.on.type = ["boolean", "null"])],
    ["assistant event run finished", "answer: .id is string, was integer", (c) => (c.assistantInterface.events["run finished"].data.properties.id = { type: "string" })],
    ["route POST /accounts", "input: .settings is required", (c) => c.openapi.components.schemas.AccountRequest.required.push("settings")],
    ["route GET /accounts", "answer: [].kind is no longer always said", (c) => c.openapi.components.schemas.Account.required.pop()],
    ["route GET /accounts", "answer: [].problem is another schema (codes.json#/$defs/coded → codes.json#/$defs/reason)", (c) => (c.openapi.components.schemas.Account.properties.problem.$ref = "codes.json#/$defs/reason")],
    ["route GET /health", "it is signed now", (c) => delete c.openapi.paths["/health"].get.security],
    ["supervisor GET /supervisor/gallery/icon/{source}", "it is signed now", (c) => delete c.openapi["x-supervisor"].paths["/supervisor/gallery/icon/{source}"].get.security],
    ["command task.get", "answer: .until may be string now, was null or integer", (c) => (c.assistantInterface.commands["task.get"].output.properties.until.oneOf[1] = { type: "string" })],
    ["command task.get", "answer: .outcome may be string now, was null or codes.json#/$defs/outcome", (c) => (c.assistantInterface.commands["task.get"].output.properties.outcome.oneOf[1] = { type: "string" })],
    ["command task.get", "answer: .outcome may be codes.json#/$defs/coded now, was null or codes.json#/$defs/outcome", (c) => (c.assistantInterface.commands["task.get"].output.properties.outcome.oneOf[1] = { $ref: "codes.json#/$defs/coded" })],
    ["route GET /accounts", "query limit is required", (c) => (c.openapi.paths["/accounts"].get.parameters[1].required = true)],
    ["route POST /accounts", "input: .settings takes no other fields now", (c) => (c.openapi.components.schemas.AccountRequest.properties.settings.additionalProperties = false)],
    ["route GET /accounts", "query language: it is integer, was string", (c) => (c.openapi.paths["/accounts"].get.parameters[0].schema = { type: "integer" })],
  ];
  for (const [what, why, edit] of edits) {
    const [was, now] = pair(edit);
    const found = breaks(was, now).filter((b) => b.what === what);
    assert.deepEqual(found.map((b) => [b.how, b.why]), [["changed", why]], `${what}: ${why}`);
    assert.deepEqual(verdict(was, now), breaks(was, now).map((b) => `${b.what} is changed (${b.why}): raise PROTOCOL above 2.`), why);
    assert.deepEqual(verdict(was, { ...now, protocol: 3 }), [], `${why}: PROTOCOL raised`);
  }
});

test("the core never goes or changes, whatever the numbers", () => {
  for (const [what, edit] of [
    ["supervisor GET /supervisor/state is gone", (c: Json) => delete c.openapi["x-supervisor"].paths["/supervisor/state"]],
    ["supervisor POST /supervisor/pair is changed (it is no longer core; it is signed now)", (c: Json) => (c.openapi["x-supervisor"].paths["/supervisor/pair"].post = {})],
  ] as const) {
    const [was, now] = pair(edit);
    assert.deepEqual(verdict(was, { ...now, protocol: 4, oldest: 4 }), [`${what}: the core never goes or changes, at any number.`]);
  }
});

test("the numbers never go down, and the oldest is never above the newest", () => {
  const [was, now] = pair(() => {});
  assert.deepEqual(verdict({ ...was, protocol: 3, oldest: 2 }, now), ["The numbers went down: 2–3 before, 2–2 now."]);
  assert.deepEqual(verdict(was, { ...now, oldest: 3 }), ["OLDEST_PROTOCOL 3 is above PROTOCOL 2."]);
});

test("the numbers as src/signing.ts says them, both of them", () => {
  assert.throws(() => numbersOf("export const PROTOCOL = 2;\nexport const PROTOCOL_HEADER = \"yce-protocol\";"), /says no OLDEST_PROTOCOL/);
  assert.deepEqual(numbersOf("export const PROTOCOL = 5;\nexport const OLDEST_PROTOCOL = 3;"), { protocol: 5, oldest: 3 });
  assert.deepEqual(numbersOf(readFileSync(path.join(root, "src", "signing.ts"), "utf8")), { protocol: 2, oldest: 2 });
});
