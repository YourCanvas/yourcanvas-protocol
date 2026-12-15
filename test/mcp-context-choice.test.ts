import assert from "node:assert/strict";
import { test } from "node:test";
import { beforeOf, contextChoices, entryCall, mcpArgs } from "../src/format/load.ts";
import type { McpContext, McpOperation } from "../src/format/types.ts";

const CONTEXT: McpContext = { tool: "accounts", extract: "structured", list: "accounts", take: ["stripe_context", "livemode"] };
const OP: McpOperation = {
  id: "invoices", title: "Invoices", description: "Your invoices.", effect: "read", tool: "apiRead", inputAt: "parameters",
  call: { stripe_api_operation_id: "GetInvoices" },
  input: { type: "object", properties: { limit: { type: "integer" } }, additionalProperties: false },
  output: { type: "object" }, extract: "structured",
};

const answer = (accounts: unknown) => ({ structuredContent: { accounts }, content: [{ type: "text", text: "{}" }] });

test("contextChoices lists selectable workspaces with stable ids, labels, and disambiguated details", () => {
  const got = contextChoices(CONTEXT, answer([
    { stripe_context: "acct_sandbox", livemode: false, name: "Plant Shop sandbox" },
    { stripe_context: "acct_live", livemode: true, name: "Plant Shop" },
  ]));
  assert.equal(got.ok, true);
  if (!got.ok) return;
  assert.equal(got.choices.length, 2);
  assert.deepEqual(got.choices[0], {
    id: '{"livemode":false,"stripe_context":"acct_sandbox"}',
    name: "Plant Shop sandbox",
    detail: "acct_sandbox",
    values: { stripe_context: "acct_sandbox", livemode: false },
  });
  assert.deepEqual(got.choices[1], {
    id: '{"livemode":true,"stripe_context":"acct_live"}',
    name: "Plant Shop",
    detail: "acct_live",
    values: { stripe_context: "acct_live", livemode: true },
  });
});

test("contextChoices disambiguates colliding names and details, falls back to take values, and skips invalid or duplicate entries", () => {
  const colliding = contextChoices(CONTEXT, answer([
    { stripe_context: "acct_1", livemode: false, name: "Plant Shop" },
    { stripe_context: "acct_1", livemode: true, name: "Plant Shop" },
    { stripe_context: "acct_bad" },
    { stripe_context: "acct_dup", livemode: true, name: "Dup" },
    { stripe_context: "acct_dup", livemode: true, name: "Dup" },
  ]));
  assert.equal(colliding.ok, true);
  if (!colliding.ok) return;
  assert.deepEqual(colliding.choices.map((c) => ({ name: c.name, detail: c.detail })), [
    { name: "Plant Shop", detail: "stripe_context acct_1 · livemode false" },
    { name: "Plant Shop", detail: "stripe_context acct_1 · livemode true" },
  ]);

  const workspaceCtx: McpContext = { tool: "workspaces", extract: "text-json", list: "workspaces", take: ["workspace_id"] };
  const noName = contextChoices(workspaceCtx, { content: [{ type: "text", text: JSON.stringify({ workspaces: [{ workspace_id: "9012" }, { workspace_id: "9034", title: "Design" }] }) }] });
  assert.equal(noName.ok, true);
  if (!noName.ok) return;
  assert.deepEqual(noName.choices.map(({ name, detail }) => ({ name, detail })), [
    { name: "9012", detail: undefined },
    { name: "Design", detail: "9034" },
  ]);
});

test("entryCall with a chosen workspace picks that entry from a multi-workspace sign-in, and fails unclear when it is gone or ambiguous", () => {
  const chosen = { stripe_context: "acct_live", livemode: true };
  const call = entryCall(OP, CONTEXT, chosen);
  const before = call.before![0]!;
  assert.deepEqual(before.choose, chosen);

  const list = [
    { stripe_context: "acct_sandbox", livemode: false, name: "Plant Shop sandbox" },
    { stripe_context: "acct_live", livemode: true, name: "Plant Shop" },
  ];
  const rawAnswer = answer(list);
  const found = beforeOf(before, rawAnswer, { base: "about:blank", input: { limit: 5 } });
  assert.deepEqual(found, { ok: true, values: chosen });
  assert.equal(list.length, 2, "does not mutate the server's answer");
  assert.deepEqual(mcpArgs(call.args, { input: { limit: 5 }, before: found.values }), {
    parameters: { limit: 5 }, stripe_api_operation_id: "GetInvoices", stripe_context: "acct_live", livemode: true,
  });

  const gone = beforeOf(before, answer([{ stripe_context: "acct_sandbox", livemode: false, name: "Plant Shop sandbox" }]), { base: "about:blank", input: {} });
  assert.equal(gone.ok, false);
  if (!gone.ok) {
    assert.equal(gone.unclear, true);
    assert.match(gone.why, /no longer in this sign-in/);
  }

  const dup = beforeOf(before, answer([chosen, chosen]), { base: "about:blank", input: {} });
  assert.equal(dup.ok, false);
  if (!dup.ok) assert.equal(dup.unclear, true);
});
