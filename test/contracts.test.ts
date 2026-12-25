import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { generated } from "../tools/types.ts";

const root = path.resolve(import.meta.dirname, "..");
const types = generated();

test("the types in src/contracts/ are current with the contracts", async () => {
  for (const [file, text] of await types) {
    assert.equal(readFileSync(path.join(root, "src", "contracts", file), "utf8"), text, `src/contracts/${file} is not current: run pnpm types`);
  }
});

test("the generated types declare each definition once: no numbered copy, and another contract's type is imported, not written out again", async () => {
  const files = await types;
  for (const [file, text] of files) {
    const names = new Set([...text.matchAll(/^export (?:interface|type) (\w+)/gm)].map((m) => m[1]!));
    const copies = [...names].filter((name) => /\d$/.test(name) && names.has(name.replace(/\d+$/, "")));
    // Outcome1 is the interface's own definition `outcome` (null or an outcome), beside the codes' Outcome it imports.
    assert.deepEqual(copies.filter((name) => name !== "Outcome1"), [], `src/contracts/${file}`);
  }
  for (const [file, shared] of [["assistant-engine.ts", ["ATask", "Coded", "Outcome"]], ["connection-engine.ts", ["Coded"]]] as const) {
    const text = files.get(file)!;
    for (const name of shared) {
      assert.doesNotMatch(text, new RegExp(`^export (?:interface|type) ${name}\\b`, "m"), `${file} declares ${name} again`);
      assert.match(text, new RegExp(`^export type \\{[^}]*\\b${name}\\b[^}]*\\} from "\\./`, "m"), `${file} passes ${name} on`);
    }
  }
});

test("each contract is JSON, and the package exports it", () => {
  const { exports } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { exports: Record<string, unknown> };
  for (const file of ["openapi.json", "interface.json", "task.schema.json", "widget.schema.json", "canvas.schema.json", "codes.json"]) {
    JSON.parse(readFileSync(path.join(root, "contracts", file), "utf8"));
    assert.equal(exports[`./contracts/${file}`], `./contracts/${file}`);
  }
});

test("the connection engine's contract is its main's after the sign-in names the account: an account is added by its first sign-in", () => {
  const { paths } = JSON.parse(readFileSync(path.join(root, "contracts", "openapi.json"), "utf8")) as { paths: Record<string, Record<string, unknown>> };
  assert.ok(paths["/sign-ins"]?.post, "POST /sign-ins");
  assert.ok(paths["/sign-ins/{id}/view"]?.post, "POST /sign-ins/{id}/view");
  assert.equal(paths["/accounts/{id}/view"], undefined);
});

test("the connection engine's contract has no devices of its own: the host gives it the key list, and only an engine issues tokens", () => {
  const openapi = JSON.parse(readFileSync(path.join(root, "contracts", "openapi.json"), "utf8")) as {
    paths: Record<string, Record<string, Record<string, unknown>>>; "x-events": Record<string, unknown>; components: { schemas: Record<string, unknown> };
  };
  for (const route of ["/pair", "/devices", "/pairing-codes", "/engine-codes", "/devices/{id}/approve", "/devices/{id}"]) assert.equal(openapi.paths[route], undefined, route);
  assert.equal(openapi["x-events"]["device asked"], undefined);
  for (const schema of ["Device", "PairRequest", "PairingCode", "EngineCode"]) assert.equal(openapi.components.schemas[schema], undefined, schema);
  const keyList = openapi.paths["/host/devices"]?.put;
  assert.equal(keyList?.["x-host"], true);
  assert.equal(keyList?.["x-engine"], undefined);
  const hostRoutes = Object.entries(openapi.paths).flatMap(([route, ops]) => Object.entries(ops).filter(([, op]) => op["x-host"]).map(([method]) => `${method} ${route}`));
  assert.deepEqual(hostRoutes, ["put /host/devices"]);
  assert.equal(openapi.paths["/tokens"]?.post?.["x-engine-only"], true);
  const engineOnly = Object.entries(openapi.paths).flatMap(([route, ops]) => Object.entries(ops).filter(([, op]) => op["x-engine-only"]).map(([method]) => `${method} ${route}`));
  assert.deepEqual(engineOnly, ["post /accounts/{id}/operations/{operation}/warm", "post /test-reads", "post /tokens", "post /render"]);
});

test("the assistant engine's interface gives its key and its protocol number to the host and no longer pairs", () => {
  const face = JSON.parse(readFileSync(path.join(root, "contracts", "interface.json"), "utf8")) as { commands: Record<string, { output: { required: string[]; properties: Record<string, { const?: string }> } }> };
  assert.equal(face.commands["pair"], undefined);
  assert.equal(face.commands["pairing.status"], undefined);
  const key = face.commands["key.get"];
  assert.deepEqual(key?.output.required, ["id", "publicKey", "protocol"], "and the protocol number it speaks");
  assert.equal(key?.output.properties.id?.const, "assistant-engine");
});

test("the assistant engine's interface marks the host's own commands, so a consumer derives what a device may send", () => {
  const face = JSON.parse(readFileSync(path.join(root, "contracts", "interface.json"), "utf8")) as { commands: Record<string, { "x-host"?: unknown }> };
  const host = Object.entries(face.commands).filter(([, c]) => c["x-host"] !== undefined);
  assert.deepEqual(host.map(([name]) => name).sort(), ["gallery.take", "key.get", "runs.hold"], "advanced settings are a device's too (owner, 7 December 2026); the gallery's list comes from the host only (V21); only the host holds new runs before a restart");
  assert.ok(host.every(([, c]) => c["x-host"] === true), "x-host is true or absent");
});

test("the assistant engine's interface keeps what the person wants to be called: name.get, name.set and name changed", async () => {
  const { Ajv } = await import("ajv");
  const face = JSON.parse(readFileSync(path.join(root, "contracts", "interface.json"), "utf8"));
  const ajv = new Ajv({ strict: false });
  ajv.addSchema(face);
  const check = (at: string) => ajv.compile({ $ref: `${face.$id}#${at}` });
  const answer = check("/commands/name.get/output");
  assert.ok(answer({ name: "Robin" }) && answer({ name: null }));
  for (const wrong of ["", " Robin", "Robin ", "Ro\nbin", "x".repeat(41)]) assert.equal(answer({ name: wrong }), false, JSON.stringify(wrong));
  assert.ok(check("/commands/name.set/input")({ name: "  Robin " }) && check("/commands/name.set/input")({ name: null }));
  assert.equal(check("/commands/name.set/input")({}), false);
  assert.ok(check("/commands/name.set/output")({ name: "Robin" }));
  assert.ok(face.event.properties.type.enum.includes("name changed"));
  assert.ok(check("/events/name changed/data")({ name: null }));
});

test("the connection engine's contract has no debug screen", () => {
  const { paths } = JSON.parse(readFileSync(path.join(root, "contracts", "openapi.json"), "utf8")) as { paths: Record<string, unknown> };
  assert.equal(paths["/"], undefined);
  assert.equal(paths["/screen/{file}"], undefined);
});

test("the codes are one list: each code and each kind once, with what it means and who gives it, and the package exports them", async () => {
  const codes = JSON.parse(readFileSync(path.join(root, "contracts", "codes.json"), "utf8"));
  const { CODES, OUTCOMES } = await import("../src/contracts/codes.ts");
  for (const [key, def, list] of [["code", codes.$defs.coded, CODES], ["kind", codes.$defs.outcome, OUTCOMES]] as const) {
    const names = def.oneOf.map((e: { properties: Record<string, { const: string }> }) => e.properties[key]!.const);
    assert.deepEqual(names, [...list]);
    assert.equal(new Set(names).size, names.length, `a ${key} twice`);
    for (const e of def.oneOf) {
      assert.ok(e.description && e["x-by"].length, e.properties[key].const);
      assert.deepEqual(e.required.slice(0, 1), [key]);
    }
  }
  const { exports } = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { exports: Record<string, { default?: string }> };
  assert.equal(exports["./codes"]?.default, "./dist/contracts/codes.js");
});

test("why a read failed or an action was not done is a closed list of codes, which the client words; the English detail is for the log and the assistant", async () => {
  const { Ajv } = await import("ajv");
  const codes = JSON.parse(readFileSync(path.join(root, "contracts", "codes.json"), "utf8"));
  const { REASONS } = await import("../src/contracts/codes.ts");
  const names = codes.$defs.reason.oneOf.map((e: { const: string }) => e.const);
  assert.deepEqual(names, [...REASONS]);
  assert.equal(new Set(names).size, names.length, "a reason twice");
  for (const e of codes.$defs.reason.oneOf) assert.ok(e.description && e["x-by"].length && ["transient", "the site changed", "the person's step"].includes(e["x-class"]), e.const);
  const { REASON_CLASSES } = await import("../src/contracts/codes.ts");
  assert.deepEqual(Object.keys(REASON_CLASSES), names, "each reason has its class");
  assert.deepEqual([REASON_CLASSES.unreachable, REASON_CLASSES["rate-limited"], REASON_CLASSES["missing-value"], REASON_CLASSES["mcp needs sign-in"]], ["transient", "transient", "the site changed", "the person's step"]);
  for (const reason of ["signed-out", "read-back", "action off", "grant ended", "engine-restarted", "tool-error", "mcp needs sign-in", "too-slow"] as const) assert.ok(names.includes(reason), reason);
  const openapi = JSON.parse(readFileSync(path.join(root, "contracts", "openapi.json"), "utf8"));
  const { Action, ReadResult, Test } = openapi.components.schemas;
  assert.equal(ReadResult.properties.reason.$ref, "codes.json#/$defs/reason");
  assert.equal(Test.properties.reason.$ref, "codes.json#/$defs/reason");
  assert.deepEqual(Action.properties.reason.anyOf, [{ $ref: "codes.json#/$defs/reason" }, { type: "null" }]);
  assert.ok(Action.required.includes("reasonInput"));
  const engine = new Ajv({ strict: false });
  engine.addSchema({ ...codes, $id: "codes.json" });
  const action = engine.compile({ ...Action, $id: "action.json" });
  const failed = { id: "a1", status: "failed", account: "acc", source: "webmail", operation: "mail.send", digest: "d", askedBy: "token:t", askedAt: "2026-12-08T10:00:00Z", expiresAt: "2026-12-08T10:15:00Z", fields: "{}", input: "{}", approvedBy: "dev", deniedBy: null, detail: "Step 2: the page has another body in #body than was approved.", receipt: null, after: null, settledBy: null, askedAgain: null };
  assert.ok(action({ ...failed, reason: "read-back", reasonInput: "body" }));
  assert.ok(action({ ...failed, status: "done", reason: null, reasonInput: null, detail: null }));
  assert.equal(action({ ...failed, reason: "The page changed.", reasonInput: null }), false, "a sentence is no reason");
  assert.equal(action({ ...failed, reason: "read-back" }), false, "reasonInput is always there");
});

test("a refusal's kind beside its code is one definition of the codes, which every code refers to", () => {
  const codes = JSON.parse(readFileSync(path.join(root, "contracts", "codes.json"), "utf8"));
  assert.deepEqual(codes.$defs.kind.enum, ["bad request", "invalid", "not found", "refused", "unavailable", "internal"]);
  for (const e of codes.$defs.coded.oneOf) assert.deepEqual(e.properties.kind, { $ref: "#/$defs/kind" }, e.properties.code.const);
  assert.equal(JSON.stringify(codes).split('"enum":["bad request"').length - 1, 1, "the kinds written out once");
});

test("an engine's refusal and a run's outcome carry a code or a kind: the contracts check them against the codes", async () => {
  const { Ajv } = await import("ajv");
  const contract = (file: string) => JSON.parse(readFileSync(path.join(root, "contracts", file), "utf8"));
  const face = contract("interface.json");
  const ajv = new Ajv({ strict: false });
  ajv.addSchema(contract("task.schema.json"));
  ajv.addSchema({ ...contract("codes.json"), $id: new URL("codes.json", face.$id).href });
  ajv.addSchema(face);
  const check = (at: string) => ajv.compile({ $ref: `${face.$id}#${at}` });
  const error = check("/$defs/error");
  assert.ok(error({ kind: "refused", code: "task exists", task: "Morning" }));
  assert.ok(error({ kind: "bad request", message: "The request is not JSON." }));
  assert.equal(error({ kind: "refused", code: "task exists" }), false, "a code without its values");
  assert.equal(error({ kind: "refused", code: "no such code" }), false);
  assert.equal(error({ kind: "refused", message: "There is already a task named \"Morning\"." , code: "task exists", task: "Morning" }), false, "both");
  const ended = check("/events/run finished/data");
  assert.ok(ended({ run: 4, task: "morning", outcome: { kind: "done" } }));
  assert.ok(ended({ run: 4, task: "morning", outcome: { kind: "waiting for limit", until: 1795334400000 } }));
  assert.equal(ended({ run: 4, task: "morning", outcome: "done" }), false, "an outcome in words");
  const tasks = check("/commands/task.list/output");
  assert.ok(tasks({ tasks: [{ name: "morning", kind: "agent run", when: "by hand", on: false, pin: null, next: null,
    last: { run: 3, at: 1795334400000, outcome: { kind: "first look", count: 12 }, ok: true }, running: 4, waiting: { for: "approval", run: 4, action: "a1" }, paused: "by hand" }] }));
  const openapi = contract("openapi.json");
  const engine = new Ajv({ strict: false });
  engine.addSchema({ ...contract("codes.json"), $id: "codes.json" });
  const refusal = engine.compile({ ...openapi.components.schemas.Error, $id: "error.json" });
  assert.ok(refusal({ code: "home locked" }) && refusal({ error: "The request body is not valid JSON." }));
  assert.equal(refusal({ code: "other account" }), false, "a code without its values");
});

test("a picture comes from the connection engine by its id, as one of four image types or a clip (MP4, WebM) the front door passes on, to a person's device only", () => {
  const { paths } = JSON.parse(readFileSync(path.join(root, "contracts", "openapi.json"), "utf8")) as { paths: Record<string, Record<string, any>> };
  const route = paths["/pictures/{id}"]!.get;
  assert.deepEqual(Object.keys(route.responses["200"].content), ["image/png", "image/jpeg", "image/webp", "image/gif", "video/mp4", "video/webm"]);
  assert.equal(route.parameters[0].schema.pattern, "^[0-9a-f]{64}$");
  assert.equal(route["x-engine"], undefined, "the assistant engine never fetches a picture");
});

test("OpenCode signs in itself too: sign-in.start takes it, for its OpenCode account with OpenCode Go (OC-B, 2 December 2026)", () => {
  const { $defs, commands } = JSON.parse(readFileSync(path.join(root, "contracts", "interface.json"), "utf8")) as {
    $defs: Record<string, { enum?: string[] }>; commands: Record<string, { input: { properties: Record<string, { $ref?: string }> } }>;
  };
  assert.deepEqual($defs.signsIn?.enum, ["claude code", "codex", "opencode"]);
  for (const command of ["sign-in.start", "sign-in.answer", "sign-in.cancel"]) assert.equal(commands[command]?.input.properties.harness?.$ref, "#/$defs/signsIn", command);
});

test("a message sent while the conversation answers waits for its turn, one at a time, and can be taken back; a task reads another account of its source with task.reconnect", async () => {
  const { Ajv } = await import("ajv");
  const contract = (file: string) => JSON.parse(readFileSync(path.join(root, "contracts", file), "utf8"));
  const face = contract("interface.json");
  const ajv = new Ajv({ strict: false });
  ajv.addSchema(contract("task.schema.json"));
  ajv.addSchema({ ...contract("codes.json"), $id: new URL("codes.json", face.$id).href });
  ajv.addSchema(face);
  const check = (at: string) => ajv.compile({ $ref: `${face.$id}#${at}` });
  const conversation = check("/$defs/conversation");
  const base = { id: 3, harness: "claude code", title: "Mail", startedAt: 1, lastAt: 2, messages: 2, running: 9 };
  assert.ok(conversation(base), "an answer of before: none waits");
  assert.ok(conversation({ ...base, waiting: { text: "And tomorrow?", sentAt: 2, widgets: [4] } }));
  assert.equal(conversation({ ...base, waiting: null }), false, "left out when none waits");
  const sent = check("/commands/conversation.send/output");
  assert.ok(sent({ conversation: 3, message: 7, run: 10 }), "the answer as it was, when it starts at once");
  assert.ok(sent({ conversation: 3, waiting: true }));
  assert.equal(sent({ conversation: 3, message: 7, run: 10, waiting: false }), false);
  assert.equal(sent({ conversation: 3, message: null, run: null }), false);
  assert.ok(check("/commands/conversation.take-back/output")({ conversation: 3, text: "And tomorrow?", widgets: [] }));
  const event = check("/events/message waiting/data");
  assert.ok(event({ conversation: 3, state: "waiting", message: null, run: null }));
  assert.ok(event({ conversation: 3, state: "started", message: 8, run: 11 }));
  assert.ok(event({ conversation: 3, state: "taken back", message: null, run: null }));
  assert.ok(face.event.properties.type.enum.includes("message waiting"));
  assert.ok(check("/commands/task.reconnect/input")({ name: "Inbox", from: "acc-old", to: "acc-new" }));
  assert.ok(check("/commands/task.reconnect/input")({ name: "Inbox", from: "acc-old", to: "acc-new", flows: [] }), "flows accepted as task.edit takes them");
  assert.equal(check("/commands/task.reconnect/input")({ name: "Inbox", to: "acc-new" }), false);
  const error = check("/$defs/error");
  assert.ok(error({ kind: "refused", code: "message waiting" }));
  assert.ok(error({ kind: "refused", code: "nothing waiting" }));
  assert.ok(error({ kind: "refused", code: "account lacks operations", operations: ["inbox.list"] }));
  assert.ok(error({ kind: "not found", code: "no such account" }));
  assert.ok(error({ kind: "refused", code: "other source" }));
  assert.ok(error({ kind: "refused", code: "source unknown" }));
});

test("what a harness reads says itself in ASCII: the task and widget schemas' words, and the words of a condition; a harness turns \"…\" into \"...\" and the schema it was given no longer matches (V21)", async () => {
  const words = (value: unknown, at: string, out: Array<[string, string]>) => {
    if (Array.isArray(value)) value.forEach((v, i) => words(v, `${at}/${i}`, out));
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) {
      if (typeof v === "string" && ["description", "title", "$comment"].includes(k)) out.push([`${at}/${k}`, v]);
      else words(v, `${at}/${k}`, out);
    }
    return out;
  };
  const found = ["task.schema.json", "widget.schema.json"].flatMap((file) =>
    words(JSON.parse(readFileSync(path.join(root, "contracts", file), "utf8")), file, []));
  const { conditionWords } = await import("@yourcanvas/protocol/widget/values");
  found.push(["conditionWords(true)", conditionWords(true)], ["conditionWords(false)", conditionWords(false)]);
  const wrong = found.filter(([, text]) => /[^\x20-\x7e\n]/.test(text)).map(([at, text]) => `${at}: ${[...new Set(text.match(/[^\x20-\x7e\n]/g))].join(" ")}`);
  assert.deepEqual(wrong, []);
});

test("CatalogueEntry carries the source's optional site address in openapi.json", async () => {
  const { Ajv } = await import("ajv");
  const openapi = JSON.parse(readFileSync(path.join(root, "contracts", "openapi.json"), "utf8"));
  const schema = openapi.components.schemas.CatalogueEntry;
  assert.equal(schema.properties.site?.type, "string");
  assert.equal(schema.required.includes("site"), false, "site is optional");
  const ajv = new Ajv({ strict: false });
  ajv.addSchema({ ...openapi, $id: "openapi.json" });
  const check = ajv.compile({ $ref: "openapi.json#/components/schemas/CatalogueEntry" });
  const base = { id: "gmail", name: "Gmail", kind: "signed-in", category: "mail", operations: [], added: false };
  assert.ok(check(base), "without site");
  assert.ok(check({ ...base, site: "https://mail.google.com" }), "with site");
  assert.equal(check({ ...base, site: 123 }), false, "site must be a string");
});

test("TestAll carries optional stopping: true while a stop is in progress in openapi.json", async () => {
  const { Ajv } = await import("ajv");
  const openapi = JSON.parse(readFileSync(path.join(root, "contracts", "openapi.json"), "utf8"));
  const schema = openapi.components.schemas.TestAll;
  assert.equal(schema.properties.stopping?.const, true);
  assert.equal(schema.required.includes("stopping"), false, "stopping is optional");
  const ajv = new Ajv({ strict: false });
  ajv.addSchema({ ...openapi, $id: "openapi.json" });
  const check = ajv.compile({ $ref: "openapi.json#/components/schemas/TestAll" });
  const base = { account: "acc-1", state: "running", reads: [{ operation: "inbox.list", state: "running" }] };
  assert.ok(check(base), "without stopping");
  assert.ok(check({ ...base, stopping: true }), "with stopping: true");
  assert.equal(check({ ...base, stopping: false }), false, "stopping is omitted when not stopping");
});

test("conversation.list says when each conversation's newest message was sent; removals answer a dry run; task.run answers at its start and can be quiet", async () => {
  const { Ajv } = await import("ajv");
  const contract = (file: string) => JSON.parse(readFileSync(path.join(root, "contracts", file), "utf8"));
  const face = contract("interface.json");
  const ajv = new Ajv({ strict: false });
  ajv.addSchema(contract("task.schema.json"));
  ajv.addSchema({ ...contract("codes.json"), $id: new URL("codes.json", face.$id).href });
  ajv.addSchema(face);
  const check = (at: string) => ajv.compile({ $ref: `${face.$id}#${at}` });
  const conversation = check("/$defs/conversation");
  const base = { id: 3, harness: "claude code", title: null, startedAt: 1, messages: 0, running: null };
  assert.ok(conversation({ ...base, lastAt: null }), "none sent yet");
  assert.ok(conversation({ ...base, messages: 1, lastAt: 5 }));
  assert.equal(conversation(base), false, "always said");
  for (const command of ["canvas.remove", "canvas.clear", "placement.remove"]) {
    assert.ok(check(`/commands/${command}/input`)({ id: 2, dryRun: true }), command);
    assert.ok(check(`/commands/${command}/input`)({ id: 2 }), command);
  }
  const input = check("/commands/task.run/input");
  assert.ok(input({ name: "Inbox", started: true, quiet: true }));
  const output = check("/commands/task.run/output");
  assert.ok(output({ run: 12 }), "at its start: its id only");
  assert.ok(output({ run: 12, task: "Inbox", outcome: { kind: "done" }, ok: true, resultSet: true }), "at its end, as before");
  const finished = check("/events/run finished/data");
  assert.ok(finished({ run: 12, task: "Inbox", outcome: { kind: "done" } }));
  assert.ok(finished({ run: 12, task: "Inbox", outcome: { kind: "done" }, quiet: true }));
  assert.equal(finished({ run: 12, task: "Inbox", outcome: { kind: "done" }, quiet: false }), false, "left out when not quiet");
});

test("a paired device can read direct routes and a local user can change one host at a time", async () => {
  const { Ajv } = await import("ajv");
  const door = JSON.parse(readFileSync(path.join(root, "contracts/openapi.json"), "utf8"))["x-supervisor"];
  const route = door.paths["/supervisor/addresses"];
  assert.equal(route.get.security, undefined);
  assert.equal(route.post.security, undefined);
  assert.equal(door.paths["/supervisor/state"].security, undefined);
  const schema = (name: string) => new Ajv({ strict: false, validateFormats: false }).compile({
    "x-supervisor": door, $ref: "#/x-supervisor/x-addresses/" + name,
  });
  const result = schema(route.get["x-result"]);
  const change = schema(route.post["x-body"]);
  const address = "https://100.64.5.8:7443";
  const sample = { network: true, canEdit: false, port: 7443, extra: ["100.64.5.8"], suggestions: [] };
  assert.ok(result({ ...sample, addresses: [address] }));
  assert.ok(result({ ...sample, addresses: [] }));
  for (const addresses of [[address, address], ["http://home.local"], [address + "/path"], Array.from({ length: 17 }, (_, i) => address + i)]) {
    assert.equal(result({ ...sample, addresses }), false);
  }
  assert.ok(change({ action: "add", host: "100.64.5.8" }));
  assert.ok(change({ action: "remove", host: "home.local" }));
  assert.equal(change({ action: "set", host: "home.local" }), false);
  assert.equal(change({ action: "add", host: "home.local", certificate: "different" }), false);
});
