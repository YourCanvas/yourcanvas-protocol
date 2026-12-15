import assert from "node:assert/strict";
import { test } from "node:test";
import { chars, looksSecret, MEMORY_SLICE, MEMORY_USES } from "../src/memory.ts";

test("a key, a password or a code with its value looks secret", () => {
  for (const text of [
    "My password is hunter2",
    "wachtwoord: zomer2026",
    "Gmail password = Tr0ub4dor&3",
    "The PIN is 4821",
    "pincode 4821",
    "The verification code is 482913",
    "API key: abc123def456",
    "Use sk-proj-AbCdEf0123456789abcdef for OpenAI",
    "ghp_0123456789abcdefABCDEF0123",
    "AKIAIOSFODNN7EXAMPLE",
    "token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U",
    "-----BEGIN OPENSSH PRIVATE KEY-----",
    "The router's key is 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
  ]) assert.equal(looksSecret(text), true, text);
});

test("prose, ids and links pass", () => {
  for (const text of [
    "Postal code 3511 AB",
    "Currency code EUR",
    "My team is Anna, Bram and Roy.",
    "Pin the weather widget first.",
    "Draft replies, never send them.",
    "The quarterly report lives at https://docs.google.com/document/d/1A2b3C4d5E6f7G8h9I0jK1lM2nO3pQ4rS5tU6vW7xY8z/edit",
    "Invoices go to the label Receipts-2026-Q4-Accounting-Archive",
    "Secret Santa is on 18 December.",
    "IBAN NL91ABNA0417164300 is the business account",
    "The token of appreciation was a book.",
  ]) assert.equal(looksSecret(text), false, text);
});

test("the switches are all on by default, and a one-question run is given less than an agent run", () => {
  assert.deepEqual(MEMORY_USES, { instructions: { oneQuestion: true, agentRun: true }, memory: { oneQuestion: true, agentRun: true } });
  assert.ok(MEMORY_SLICE.oneQuestion < MEMORY_SLICE.agentRun);
});

test("characters are counted as a person counts them", () => {
  assert.equal(chars("café"), 4);
  assert.equal(chars("👍🏽"), 2);
});

test("a one question or an agent run may choose for itself whether it reads the instructions and the memory; a fixed run may not", async () => {
  const { parseTask } = await import("../src/widget/tasks.ts");
  const agent = parseTask({ name: "Inbox", kind: "agent run", accounts: ["acc-mail"], when: "by hand", what: { prompt: "Sort my mail." }, personal: { memory: false } }, 0);
  assert.deepEqual(agent.kind === "agent run" && agent.personal, { memory: false });
  const question = parseTask({ name: "Sum", kind: "one question", accounts: ["acc-mail"], when: "by hand", what: { steps: [{ id: "inbox", account: "acc-mail", operation: "inbox.list" }], prompt: "Sum it up." }, personal: { instructions: true } }, 0);
  assert.deepEqual(question.kind === "one question" && question.personal, { instructions: true });
  assert.throws(() => parseTask({ name: "List", kind: "fixed run", accounts: ["acc-mail"], when: "by hand", what: { steps: [{ id: "inbox", account: "acc-mail", operation: "inbox.list" }] }, personal: { memory: true } }, 0), /must be left out: a fixed run reads neither instructions nor memory/);
  assert.throws(() => parseTask({ name: "Inbox", kind: "agent run", accounts: ["acc-mail"], when: "by hand", what: { prompt: "x" }, personal: {} }, 0));
});

test("what a run reads is the task's own choice, else the default for its kind; a conversation reads both", async () => {
  const { reads } = await import("../src/memory.ts");
  const uses = { instructions: { oneQuestion: false, agentRun: true }, memory: { oneQuestion: true, agentRun: false } };
  assert.deepEqual(reads(uses, "one question"), { instructions: false, memory: true });
  assert.deepEqual(reads(uses, "agent run"), { instructions: true, memory: false });
  assert.deepEqual(reads(uses, "agent run", { memory: true }), { instructions: true, memory: true });
  assert.deepEqual(reads(uses, "one question", { instructions: true, memory: false }), { instructions: true, memory: false });
  assert.deepEqual(reads({ instructions: { oneQuestion: false, agentRun: false }, memory: { oneQuestion: false, agentRun: false } }, "conversation", { memory: false }), { instructions: true, memory: true });
});
