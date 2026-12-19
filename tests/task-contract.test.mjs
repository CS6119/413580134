import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { TASK_FIELD_LIMITS, TASK_STATUSES } from "../src/task-contract.mjs";

test("frontend task status and text limits match the Firestore rules", async () => {
  const rules = await readFile(
    new URL("../firestore.rules", import.meta.url),
    "utf8",
  );
  const main = await readFile(
    new URL("../src/main.ts", import.meta.url),
    "utf8",
  );
  const statuses = rules.match(/d\.status in \[([^\]]+)\]/);
  assert.ok(statuses, "Firestore task status validation is missing");
  assert.deepEqual(
    statuses[1].split(",").map((status) => status.trim().replaceAll("'", "")),
    TASK_STATUSES,
  );

  for (const field of ["title", "notes"]) {
    const rule = rules.match(
      new RegExp(`validString\\(d\\.${field},\\s*\\d+,\\s*(\\d+)\\)`),
    );
    assert.ok(rule, `Firestore ${field} length validation is missing`);
    assert.equal(Number(rule[1]), TASK_FIELD_LIMITS[field]);
    assert.ok(
      main.includes(`maxlength="\${TASK_FIELD_LIMITS.${field}}"`),
      `The ${field} input must use the shared task limit`,
    );
  }
});
