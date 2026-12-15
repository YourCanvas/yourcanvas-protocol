import assert from "node:assert/strict";
import { test } from "node:test";
import { BLOCKS } from "../src/widget/blocks.ts";
import { RECIPES } from "../src/widget/recipes.ts";
import { TASK_SCHEMA } from "../src/widget/tasks.ts";

const TOOL_PARTS = 26_881;

test("the parts of the assistant engine's propose_task schema the protocol gives do not grow", () => {
  const size = JSON.stringify({ TASK_SCHEMA, BLOCKS, RECIPES }).length;
  assert.ok(
    size <= TOOL_PARTS,
    `TASK_SCHEMA, BLOCKS and RECIPES are ${size} characters, over ${TOOL_PARTS}. The assistant engine sends propose_task, built from them, with every message, under 35,000 characters: ` +
      "shorten a description in contracts/task.schema.json or src/widget/blocks.ts, or raise TOOL_PARTS once the assistant engine's proposal-options test passes against this branch.",
  );
});
