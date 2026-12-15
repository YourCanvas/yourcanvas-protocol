import assert from "node:assert/strict";
import { test } from "node:test";
import path from "node:path";
import { MCP_BEFORE_FORMAT, MCP_OPERATIONS_FORMAT, mcpFormatOf } from "../src/bundle.ts";
import { FormatError, loadMcpFiles, packageFiles, type PackageFiles } from "../src/format/load.ts";
import { entryCall, mcpArgs, readBackWrong } from "../src/format/mcp-call.ts";

const root = path.resolve(import.meta.dirname, "..");
const ENTRY = path.join(root, "test/fixtures/mcp/standin-mcp");
const rule = (name: string) => (error: unknown) => error instanceof FormatError && error.rule === name;
const object = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const json = (v: unknown) => Buffer.from(JSON.stringify(v));
const TOOLS = { get_task: "read", list_tasks: "read", complete_task: "write", list_workspaces: "read" };

const COMPLETE = {
  id: "task.complete", title: "Mark a task done", description: "Marks a task done.", effect: "action", tool: "complete_task",
  args: { taskId: "{input.taskId}" },
  before: { tool: "get_task", args: { taskId: "{input.taskId}" }, extract: "structured", map: { id: { path: "id" }, title: { path: "title", type: "text" } } },
  readBack: [{ before: "id", input: "taskId" }, { before: "title", input: "title" }],
  input: object({ title: { type: "string", minLength: 1 }, taskId: { type: "string", minLength: 1 } }),
  output: { type: "object" }, extract: "structured",
};

const withOps = (ops: Array<Record<string, unknown>>, context?: Record<string, unknown>): PackageFiles => {
  const files = new Map(packageFiles(ENTRY));
  const source = JSON.parse(files.get("source.json")!.toString("utf8"));
  source.mcp.tools = TOOLS;
  if (context) source.mcp.context = context;
  files.set("source.json", json(source));
  for (const op of ops) files.set(`operations/${op.id}.json`, json(op));
  return files;
};

test("an MCP action may take args, look its item up first and check the input against it: source format 26", () => {
  const server = loadMcpFiles(withOps([COMPLETE]));
  assert.equal(mcpFormatOf(server), MCP_BEFORE_FORMAT);
  assert.equal(MCP_BEFORE_FORMAT, 26);
  const call = entryCall(server.operations[0]!.manifest);
  const input = { taskId: "t1", title: "Buy milk" };
  assert.deepEqual(mcpArgs(call.args, { input }), { taskId: "t1" }, "the title is shown and checked, never sent");
  assert.deepEqual(call.before, [{ tool: "get_task", args: { taskId: "{input.taskId}" }, extract: "structured", map: { id: { path: "id" }, title: { path: "title", type: "text" } } }]);
  assert.deepEqual(call.readBack, [{ before: "id", input: "taskId" }, { before: "title", input: "title" }]);
  const plain = loadMcpFiles(withOps([{ ...COMPLETE, args: undefined, before: undefined, readBack: undefined, input: object({ taskId: { type: "string" } }) }]));
  assert.equal(mcpFormatOf(plain), MCP_OPERATIONS_FORMAT, "an action without them keeps its older format");
});

test("an entry's own lookups run after its workspace's, and may name what that found", () => {
  const context = { tool: "list_workspaces", extract: "structured", list: "items", take: ["workspace"] };
  const op = { ...COMPLETE, before: { ...COMPLETE.before, args: { taskId: "{input.taskId}", workspace: "{before.workspace}" } } };
  const server = loadMcpFiles(withOps([op], context));
  const call = entryCall(server.operations[0]!.manifest, server.source.mcp.context, { workspace: "w2" });
  assert.deepEqual(call.before!.map((b) => b.tool), ["list_workspaces", "get_task"]);
  assert.deepEqual(call.before![0]!.choose, { workspace: "w2" });
  assert.deepEqual(call.args, { taskId: "{input.taskId}", workspace: "{before.workspace}" }, "the workspace is added to the args as before");
  assert.throws(() => loadMcpFiles(withOps([{ ...COMPLETE, before: { ...COMPLETE.before, tool: "list_workspaces" } }], context)), rule("mcp-context"), "no lookup calls the context's tool");
  assert.throws(() => loadMcpFiles(withOps([{ ...COMPLETE, before: { ...COMPLETE.before, map: { workspace: { path: "w" } } } }], context)), rule("mcp-operation"), "a lookup never finds the workspace's field again");
});

test("a lookup's value checks the approved input exactly; missing or other, nothing may be sent", () => {
  const checks = [{ before: "title", input: "title" }];
  assert.equal(readBackWrong(checks, { title: "Buy milk" }, { taskId: "t1", title: "Buy milk" }), undefined);
  assert.equal(readBackWrong(undefined, {}, {}), undefined);
  const other = readBackWrong(checks, { title: "Pay rent" }, { taskId: "t1", title: "Buy milk" });
  assert.equal(other?.input, "title");
  assert.match(other!.why, /another title .* nothing was sent/);
  assert.ok(readBackWrong(checks, { title: "Buy milk " }, { title: "Buy milk" }), "a text matches only exactly");
  assert.ok(readBackWrong(checks, {}, { title: "Buy milk" }), "nothing found never passes");
  assert.ok(readBackWrong(checks, { title: null }, { title: null }), "a null found never passes");
  assert.ok(readBackWrong(checks, { title: "Buy milk" }, {}), "an input without the field never passes");
  assert.ok(readBackWrong([{ before: "n", input: "n" }], { n: 1 }, { n: "1" }), "a number is not its text");
});

test("an action's args, lookups and readBack are refused where the approval would not show what is sent or checked", () => {
  const refused = (op: Record<string, unknown>, name = "mcp-operation") => assert.throws(() => loadMcpFiles(withOps([op])), rule(name));
  refused({ ...COMPLETE, args: { taskId: "{before.title}" } }, "mcp-operation");
  refused({ ...COMPLETE, args: { taskId: "{input.taskId}", day: "{days.0.date}" } });
  refused({ ...COMPLETE, args: { taskId: "{input.nope}" } });
  refused({ ...COMPLETE, readBack: undefined }, "mcp-operation");
  refused({ ...COMPLETE, readBack: [{ before: "nope", input: "title" }] });
  refused({ ...COMPLETE, readBack: [{ before: "title", input: "title" }] }, "mcp-operation");
  refused({ ...COMPLETE, args: { taskId: "evil-{input.taskId}" } });
  refused({ ...COMPLETE, args: { taskId: { $if: "{input.taskId}", then: "{input.taskId}", else: "x" } } });
  refused({ ...COMPLETE, args: { taskId: { $split: "{input.taskId}" } } });
  refused({ ...COMPLETE, before: { ...COMPLETE.before, args: { taskId: "{input.taskId}", q: "{input.title}" } }, readBack: [{ before: "id", input: "taskId" }] });
  refused({ ...COMPLETE, before: { ...COMPLETE.before, map: { id: { path: "id" }, title: { path: "title", default: "Buy milk" } } } });
  refused({ ...COMPLETE, before: { ...COMPLETE.before, map: { id: { path: "id" }, title: [{ path: "title" }, { path: "name" }] } } });
  refused({ ...COMPLETE, before: { ...COMPLETE.before, map: { id: { path: "id" }, title: { path: "tasks", find: { id: "{input.taskId}" }, get: "title" } } } });
  const other = { tool: "get_task", args: { taskId: "t1" }, extract: "structured", map: { other: { path: "title", type: "text" } } };
  refused({ ...COMPLETE, before: [COMPLETE.before, other], readBack: [{ before: "id", input: "taskId" }, { before: "other", input: "title" }] });
  refused({ ...COMPLETE, before: { ...COMPLETE.before, map: { id: { path: "id", type: "number", divide: 100 }, title: { path: "title" } } } });
  refused({ ...COMPLETE, before: { ...COMPLETE.before, map: { id: { path: "id", type: "date" }, title: { path: "title" } } } });
  assert.equal(loadMcpFiles(withOps([{ ...COMPLETE, args: { taskId: "{input.taskId}", fixed: "yes", ids: ["{input.taskId}"] } }])).operations.length, 1, "a fixed value and a whole field in a list are as shown");
  refused({ ...COMPLETE, readBack: [{ before: "title", input: "nope" }] });
  refused({ ...COMPLETE, input: object({ title: { type: "string" }, taskId: { type: "string" } }, ["taskId"]) }, "mcp-operation");
  refused({ ...COMPLETE, before: { ...COMPLETE.before, tool: "complete_task" } });
  refused({ ...COMPLETE, before: { ...COMPLETE.before, args: { taskId: "{input.nope}" } } });
  refused({ ...COMPLETE, before: [COMPLETE.before, COMPLETE.before] }, "mcp-operation");
  refused({ ...COMPLETE, before: { ...COMPLETE.before, map: { title: { path: "p", type: "picture", default: null } } } }, "mcp-version");
  const read = { id: "task.get", title: "A task", description: "A task.", effect: "read", tool: "get_task", input: object({ taskId: { type: "string" } }), output: { type: "object" }, extract: "structured" };
  refused({ ...read, before: COMPLETE.before, readBack: [{ before: "id", input: "taskId" }] });
  assert.equal(loadMcpFiles(withOps([{ ...read, args: { id: "{before.title}" }, before: COMPLETE.before }])).operations.length, 1, "a read may send what a lookup found");
  assert.throws(() => loadMcpFiles(withOps([{ ...COMPLETE, readBack: [] }])), /schema/);
  assert.throws(() => loadMcpFiles(withOps([{ ...COMPLETE, call: { a: 1 } }])), /schema/, "args stand without call");
});
