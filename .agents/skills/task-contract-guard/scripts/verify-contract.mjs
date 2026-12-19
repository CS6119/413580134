#!/usr/bin/env node
// Skill: task-contract-guard
// Read-only verification of the shared task contract. This script never writes
// to project files and does not need Firebase or network access.
import { readFile } from "node:fs/promises";
import {
  TASK_FIELD_LIMITS,
  TASK_STATUSES,
} from "../../../../src/task-contract.mjs";

const ROOT = new URL("../../../../", import.meta.url);
const TASK_FIELDS = [
  "ownerUid",
  "title",
  "notes",
  "status",
  "createdAt",
  "updatedAt",
];
const USER_FIELDS = ["uid", "displayName", "createdAt", "updatedAt"];

export function extractBlock(source, signature) {
  const start = source.indexOf(signature);
  if (start < 0) return "";
  const open = source.indexOf("{", start + signature.length);
  if (open < 0) return "";
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === "{") depth += 1;
    else if (source[index] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  return source.slice(start);
}

function extractFunction(source, name) {
  return extractBlock(source, `function ${name}(`);
}

function parseKeys(functionBody, method) {
  const match = functionBody.match(
    new RegExp(`keys\\(\\)\\.${method}\\(\\[([^\\]]+)\\]\\)`),
  );
  if (!match) return [];
  return match[1]
    .split(",")
    .map((key) => key.trim().replaceAll("'", "").replaceAll('"', ""))
    .filter(Boolean);
}

function sameSet(actual, expected) {
  return (
    actual.length === expected.length &&
    expected.every((key) => actual.includes(key))
  );
}

export function verifyContract(files) {
  const results = [];
  const add = (id, title, ok, detail) =>
    results.push({ id, title, ok, detail });

  const mainUsesContract =
    /from\s+"\.\/task-contract\.mjs"/.test(files.main) &&
    files.main.includes("TASK_FIELD_LIMITS") &&
    files.main.includes("TASK_STATUS");
  const dataUsesContract =
    /from\s+"\.\/task-contract\.mjs"/.test(files.taskData) &&
    files.taskData.includes("TASK_STATUSES");
  add(
    "C01",
    "前端狀態與欄位限制共用 task-contract 模組",
    mainUsesContract && dataUsesContract,
    `main.ts=${mainUsesContract ? "OK" : "未匯入"}；task-data.ts=${dataUsesContract ? "OK" : "未匯入"}`,
  );

  const statusMatch = files.rules.match(/d\.status in \[([^\]]+)\]/);
  const ruleStatuses = statusMatch
    ? statusMatch[1]
        .split(",")
        .map((status) =>
          status.trim().replaceAll("'", "").replaceAll('"', ""),
        )
    : [];
  add(
    "C02",
    "Firestore Rules 狀態列舉與 TASK_STATUSES 一致",
    JSON.stringify(ruleStatuses) === JSON.stringify(TASK_STATUSES),
    `rules=[${ruleStatuses.join(", ")}]；contract=[${TASK_STATUSES.join(", ")}]`,
  );

  const limitDetails = [];
  let limitsOk = true;
  for (const field of ["title", "notes"]) {
    const rule = files.rules.match(
      new RegExp(`validString\\(d\\.${field},\\s*\\d+,\\s*(\\d+)\\)`),
    );
    const actual = rule ? Number(rule[1]) : null;
    const expected = TASK_FIELD_LIMITS[field];
    if (actual !== expected) limitsOk = false;
    limitDetails.push(`${field}=${actual ?? "缺少"}/${expected}`);
  }
  add(
    "C03",
    "Firestore Rules 欄位長度上限與 TASK_FIELD_LIMITS 一致",
    limitsOk,
    limitDetails.join("；"),
  );

  const uiLimitsOk =
    files.main.includes('maxlength="${TASK_FIELD_LIMITS.title}"') &&
    files.main.includes('maxlength="${TASK_FIELD_LIMITS.notes}"');
  add(
    "C04",
    "表單 maxlength 使用共用欄位限制而非硬編碼",
    uiLimitsOk,
    uiLimitsOk
      ? "title/notes 均使用 TASK_FIELD_LIMITS"
      : "找不到表單 maxlength 綁定",
  );

  const dataLimit = files.taskData.match(/limit\((\d+)\)/);
  const uiLimit = files.main.match(/顯示最近\s*(\d+)\s*筆任務/);
  const queryLimitOk = Boolean(
    dataLimit && uiLimit && dataLimit[1] === uiLimit[1],
  );
  add(
    "C05",
    "任務查詢上限與畫面文案一致",
    queryLimitOk,
    `query=${dataLimit?.[1] ?? "缺少"}；文案=${uiLimit?.[1] ?? "缺少"}`,
  );

  for (const [id, functionName, expected] of [
    ["C06", "isValidTask", TASK_FIELDS],
    ["C07", "isValidUser", USER_FIELDS],
  ]) {
    const body = extractFunction(files.rules, functionName);
    const all = parseKeys(body, "hasAll");
    const only = parseKeys(body, "hasOnly");
    add(
      id,
      `${functionName} 以 hasAll/hasOnly 鎖定完整 schema`,
      body.length > 0 && sameSet(all, expected) && sameSet(only, expected),
      `hasAll=[${all.join(", ")}]；hasOnly=[${only.join(", ")}]`,
    );
  }

  const usersBlock = extractBlock(files.rules, "match /users/{uid}");
  const tasksBlock = extractBlock(usersBlock, "match /tasks/{taskId}");
  const taskImmutable =
    tasksBlock.includes(
      "request.resource.data.ownerUid == resource.data.ownerUid",
    ) &&
    tasksBlock.includes(
      "request.resource.data.createdAt == resource.data.createdAt",
    );
  const userImmutable =
    usersBlock.includes("request.resource.data.uid == resource.data.uid") &&
    usersBlock.includes(
      "request.resource.data.createdAt == resource.data.createdAt",
    );
  add(
    "C08",
    "update 規則鎖定 uid/ownerUid 與 createdAt 不可變",
    taskImmutable && userImmutable,
    `task=${taskImmutable ? "OK" : "缺少"}；user=${userImmutable ? "OK" : "缺少"}`,
  );

  const boundaries = [
    `"x".repeat(${TASK_FIELD_LIMITS.title + 1})`,
    `"x".repeat(${TASK_FIELD_LIMITS.notes + 1})`,
  ];
  const boundaryOk =
    boundaries.every((snippet) => files.tests.includes(snippet)) &&
    files.tests.includes('{ title: "" }') &&
    files.tests.includes('{ status: "admin" }');
  add(
    "C09",
    "Rules 測試涵蓋標題/說明上限與非法狀態邊界",
    boundaryOk,
    boundaryOk
      ? `已測 ${TASK_FIELD_LIMITS.title + 1}/${TASK_FIELD_LIMITS.notes + 1} 字元、空標題、非法狀態`
      : "邊界測試字串與契約不一致或缺少",
  );

  return results;
}

const MUTATIONS = [
  {
    name: "Firestore 狀態列舉漂移",
    file: "rules",
    patch: (source) =>
      source.replace(
        "d.status in ['todo','doing','done']",
        "d.status in ['todo','doing','archived']",
      ),
    expect: "C02",
  },
  {
    name: "Rules 標題上限漂移",
    file: "rules",
    patch: (source) =>
      source.replace(
        "validString(d.title, 1, 160)",
        "validString(d.title, 1, 500)",
      ),
    expect: "C03",
  },
  {
    name: "表單上限改為硬編碼",
    file: "main",
    patch: (source) =>
      source.replace(
        'maxlength="${TASK_FIELD_LIMITS.title}"',
        'maxlength="200"',
      ),
    expect: "C04",
  },
  {
    name: "查詢上限漂移",
    file: "taskData",
    patch: (source) => source.replace("limit(100)", "limit(50)"),
    expect: "C05",
  },
  {
    name: "移除 ownerUid 不可變檢查",
    file: "rules",
    patch: (source) =>
      source.replace(
        "request.resource.data.ownerUid == resource.data.ownerUid",
        "true",
      ),
    expect: "C08",
  },
];

async function loadFiles() {
  return {
    rules: await readFile(new URL("firestore.rules", ROOT), "utf8"),
    main: await readFile(new URL("src/main.ts", ROOT), "utf8"),
    taskData: await readFile(new URL("src/task-data.ts", ROOT), "utf8"),
    tests: await readFile(new URL("tests/firestore.test.mjs", ROOT), "utf8"),
  };
}

async function main() {
  const files = await loadFiles();
  const baseline = verifyContract(files);
  const failures = baseline.filter((result) => !result.ok);
  const json = process.argv.includes("--json");
  const selfTest = process.argv.includes("--self-test");
  const mutationResults = [];

  if (selfTest) {
    for (const mutation of MUTATIONS) {
      const mutated = {
        ...files,
        [mutation.file]: mutation.patch(files[mutation.file]),
      };
      const changed = mutated[mutation.file] !== files[mutation.file];
      const hit = verifyContract(mutated).find(
        (result) => result.id === mutation.expect && !result.ok,
      );
      mutationResults.push({
        name: mutation.name,
        expected: mutation.expect,
        detected: Boolean(changed && hit),
        detail: hit?.detail ?? "未偵測",
      });
    }
  }

  if (json) {
    console.log(
      JSON.stringify(
        {
          skill: "task-contract-guard",
          checks: baseline,
          passed: baseline.length - failures.length,
          total: baseline.length,
          selfTest: selfTest
            ? {
                total: MUTATIONS.length,
                detected: mutationResults.filter((item) => item.detected)
                  .length,
                mutations: mutationResults,
              }
            : null,
        },
        null,
        2,
      ),
    );
  } else {
    console.log("Skill: task-contract-guard｜任務契約一致性檢查（唯讀）");
    for (const result of baseline)
      console.log(
        `${result.ok ? "PASS" : "FAIL"} ${result.id} ${result.title} — ${result.detail}`,
      );
    console.log(
      `\n結果：${baseline.length - failures.length}/${baseline.length} 項通過。`,
    );
    if (selfTest) {
      const detected = mutationResults.filter((item) => item.detected).length;
      console.log(
        `自我測試：以 ${MUTATIONS.length} 個人為破壞案例驗證偵測能力，偵測到 ${detected}/${MUTATIONS.length}。`,
      );
      for (const item of mutationResults)
        console.log(
          `  ${item.detected ? "DETECTED" : "MISSED"} ${item.name}（應由 ${item.expected} 偵測；${item.detail}）`,
        );
    }
  }

  const selfTestOk =
    !selfTest || mutationResults.every((item) => item.detected);
  process.exitCode = failures.length === 0 && selfTestOk ? 0 : 1;
}

await main();
