import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  TASK_NOTES_MAX_LENGTH,
  TASK_STATUSES,
  TASK_TITLE_MAX_LENGTH,
} from "../src/task-contract.mjs";

const rulesUrl = new URL("../firestore.rules", import.meta.url);

test("frontend task statuses match the Firestore Rules allowlist", async () => {
  const rules = await readFile(rulesUrl, "utf8");
  const match = rules.match(/d\.status in \[([^\]]+)\]/);
  assert.ok(match, "Firestore Rules must declare a task status allowlist");
  const ruleStatuses = Array.from(match[1].matchAll(/'([^']+)'/g), (item) =>
    item[1],
  );

  assert.deepEqual([...TASK_STATUSES].sort(), ruleStatuses.sort());
});

test("frontend task field limits match the Firestore Rules limits", async () => {
  const rules = await readFile(rulesUrl, "utf8");
  const titleLimit = rules.match(/validString\(d\.title, 1, (\d+)\)/);
  const notesLimit = rules.match(/validString\(d\.notes, 0, (\d+)\)/);

  assert.ok(titleLimit, "Firestore Rules must validate the task title limit");
  assert.ok(notesLimit, "Firestore Rules must validate the task notes limit");
  assert.equal(TASK_TITLE_MAX_LENGTH, Number(titleLimit[1]));
  assert.equal(TASK_NOTES_MAX_LENGTH, Number(notesLimit[1]));
});
