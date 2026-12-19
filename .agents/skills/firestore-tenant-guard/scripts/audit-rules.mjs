#!/usr/bin/env node
// Skill: firestore-tenant-guard
// Static, read-only audit of firestore.rules. Never deploys or edits rules.
import { readFile } from "node:fs/promises";

const ROOT = new URL("../../../../", import.meta.url);
const EXPECTED = {
  task: ["ownerUid", "title", "notes", "status", "createdAt", "updatedAt"],
  user: ["uid", "displayName", "createdAt", "updatedAt"],
};
const LIMITS = {
  uid: [1, 128],
  displayName: [1, 80],
  ownerUid: [1, 128],
  title: [1, 160],
  notes: [0, 2000],
};
const RECOMMENDATIONS = {
  T01: "保留 match /{document=**} { allow read, write: if false; } 作為預設拒絕。",
  T02: "移除 allow read/write: if true 或 isAuthenticated()，改以 isOwner(uid) 限制。",
  T03: "所有 read 規則都必須包含 isOwner(uid) 租戶隔離。",
  T04: "create 與 update 都必須呼叫 isValidTask/isValidUser。",
  T05: "isValidTask 需以 hasAll/hasOnly 鎖定 ownerUid、title、notes、status、createdAt、updatedAt。",
  T06: "isValidUser 需以 hasAll/hasOnly 鎖定 uid、displayName、createdAt、updatedAt。",
  T07: "所有字串欄位都要有 validString 長度上限，避免 1MB 資源耗盡攻擊。",
  T08: "status 僅允許 todo/doing/done，且需與前端契約一致。",
  T09: "update 規則需禁止變更 uid 或 ownerUid。",
  T10: "update 規則需禁止變更 createdAt。",
  T11: "createdAt/updatedAt 需使用 request.time，避免用戶端偽造時間。",
  T12: "users/{uid} 不允許用戶端 delete；帳號刪除應走獨立流程。",
  T13: "建立或更新任務前需確認父層 users/{uid} 存在。",
  T14: "任務子集合不可出現 allow read, write 的泛授權。",
};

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

export function auditRules(source) {
  const checks = [];
  const findings = [];
  const record = (id, title, ok, severity, detail) => {
    checks.push({ id, title, ok, severity, detail });
    if (!ok)
      findings.push({
        check: id,
        severity,
        title,
        issue: detail,
        recommendation: RECOMMENDATIONS[id],
      });
  };

  const usersBlock = extractBlock(source, "match /users/{uid}");
  const tasksBlock = extractBlock(usersBlock, "match /tasks/{taskId}");
  const userOnlyBlock = tasksBlock
    ? usersBlock.replace(tasksBlock, "")
    : usersBlock;

  record(
    "T01",
    "預設拒絕所有未指明路徑",
    /match \/\{document=\*\*\}\s*\{\s*allow read,\s*write:\s*if false;\s*\}/.test(
      source,
    ),
    "critical",
    "需要 match /{document=**} 的 allow read, write: if false",
  );

  const blanket =
    /allow\s+(?:read|write|read,\s*write)\s*:\s*if\s+(?:true|isAuthenticated\(\))\s*;/.test(
      source,
    );
  record(
    "T02",
    "沒有公開或僅登入即可讀寫的規則",
    !blanket,
    "critical",
    blanket
      ? "偵測到 allow read/write: if true 或 isAuthenticated()"
      : "未偵測到公開或泛登入授權",
  );

  // Only `allow read:` counts. The default-deny `allow read, write: if false;`
  // is a separate catch-all and must not be treated as a data-read rule.
  const readRules = [...source.matchAll(/allow\s+read\s*:[^;]*;/g)].map(
    (match) => match[0],
  );
  const ownerReadOk =
    readRules.length === 2 &&
    readRules.every((rule) => rule.includes("isOwner(uid)"));
  record(
    "T03",
    "所有讀取規則都以 isOwner(uid) 隔離租戶",
    ownerReadOk,
    "critical",
    `read 規則 ${readRules.length} 條：${readRules.join(" / ")}`,
  );

  const userValidCount = (
    userOnlyBlock.match(/isValidUser\(request\.resource\.data\)/g) ?? []
  ).length;
  const taskValidCount = (
    tasksBlock.match(/isValidTask\(request\.resource\.data, uid\)/g) ?? []
  ).length;
  record(
    "T04",
    "create 與 update 都呼叫 schema 驗證函式",
    userValidCount >= 2 && taskValidCount >= 2,
    "critical",
    `isValidUser=${userValidCount} 次；isValidTask=${taskValidCount} 次（各需 ≥2）`,
  );

  for (const [id, functionName, expected] of [
    ["T05", "isValidTask", EXPECTED.task],
    ["T06", "isValidUser", EXPECTED.user],
  ]) {
    const body = extractFunction(source, functionName);
    const all = parseKeys(body, "hasAll");
    const only = parseKeys(body, "hasOnly");
    record(
      id,
      `${functionName} 以 hasAll/hasOnly 鎖定完整 schema`,
      body.length > 0 && sameSet(all, expected) && sameSet(only, expected),
      "major",
      `hasAll=[${all.join(", ")}]；hasOnly=[${only.join(", ")}]`,
    );
  }

  const limitProblems = [];
  for (const [field, [min, max]] of Object.entries(LIMITS)) {
    const match = source.match(
      new RegExp(`validString\\(d\\.${field},\\s*(\\d+),\\s*(\\d+)\\)`),
    );
    if (!match) {
      limitProblems.push(`${field}=缺少`);
      continue;
    }
    const actualMin = Number(match[1]);
    const actualMax = Number(match[2]);
    if (actualMax > 10000)
      limitProblems.push(`${field}=上限 ${actualMax} 過大`);
    if (actualMin !== min || actualMax !== max)
      limitProblems.push(
        `${field}=${actualMin}..${actualMax}（預期 ${min}..${max}）`,
      );
  }
  record(
    "T07",
    "所有字串欄位都有合理長度上限",
    limitProblems.length === 0,
    "major",
    limitProblems.length
      ? limitProblems.join("；")
      : Object.keys(LIMITS)
          .map((field) => `${field}<=${LIMITS[field][1]}`)
          .join("；"),
  );

  const statusOk = /d\.status in \['todo','doing','done'\]/.test(source);
  record(
    "T08",
    "status 僅允許 todo/doing/done",
    statusOk,
    "major",
    statusOk ? "狀態列舉正確" : "狀態列舉缺少或與契約不同",
  );

  const userUidImmutable = userOnlyBlock.includes(
    "request.resource.data.uid == resource.data.uid",
  );
  const taskOwnerImmutable = tasksBlock.includes(
    "request.resource.data.ownerUid == resource.data.ownerUid",
  );
  record(
    "T09",
    "update 不可變更 uid 或 ownerUid",
    userUidImmutable && taskOwnerImmutable,
    "critical",
    `user uid=${userUidImmutable ? "OK" : "缺少"}；task ownerUid=${taskOwnerImmutable ? "OK" : "缺少"}`,
  );

  const createdAtCount = (
    source.match(
      /request\.resource\.data\.createdAt == resource\.data\.createdAt/g,
    ) ?? []
  ).length;
  record(
    "T10",
    "update 不可變更 createdAt",
    createdAtCount >= 2,
    "major",
    `偵測到 ${createdAtCount} 條（user/task 各需 1 條）`,
  );

  const updatedAtServerCount = (
    source.match(/d\.updatedAt == request\.time/g) ?? []
  ).length;
  const createdAtServerCount = (
    source.match(/request\.resource\.data\.createdAt == request\.time/g) ?? []
  ).length;
  record(
    "T11",
    "時間戳使用 request.time 防止偽造",
    updatedAtServerCount >= 2 && createdAtServerCount >= 2,
    "major",
    `updatedAt==request.time ${updatedAtServerCount} 次；createdAt==request.time ${createdAtServerCount} 次`,
  );

  const profileDeleteDenied =
    /allow delete:\s*if false;/.test(userOnlyBlock) &&
    !/allow delete:\s*if isOwner\(uid\)/.test(userOnlyBlock);
  record(
    "T12",
    "個人資料不可由用戶端刪除",
    profileDeleteDenied,
    "major",
    profileDeleteDenied
      ? "users/{uid} delete 已拒絕"
      : "users/{uid} 允許刪除或缺少拒絕規則",
  );

  const parentChecks = (
    tasksBlock.match(
      /exists\(\/databases\/\$\(database\)\/documents\/users\/\$\(uid\)\)/g,
    ) ?? []
  ).length;
  record(
    "T13",
    "建立/更新任務前確認父層個人資料存在",
    parentChecks >= 2,
    "major",
    `parent exists 檢查 ${parentChecks} 次（create/update 各需 1 次）`,
  );

  const taskHasBlanketRule = /allow\s+read,\s*write/.test(tasksBlock);
  record(
    "T14",
    "任務子集合沒有泛讀寫規則",
    !taskHasBlanketRule,
    "critical",
    taskHasBlanketRule
      ? "task 子集合出現 allow read, write"
      : "未偵測到泛讀寫規則",
  );

  const critical = findings.filter((item) => item.severity === "critical")
    .length;
  const major = findings.filter((item) => item.severity === "major").length;
  const moderate = findings.filter((item) => item.severity === "moderate")
    .length;
  const minor = findings.filter((item) => item.severity === "minor").length;
  const score = critical ? 1 : major ? 2 : moderate ? 3 : minor ? 4 : 5;
  const summary =
    findings.length === 0
      ? "所有租戶隔離、schema 驗證、不可變欄位與長度限制檢查均通過。"
      : `發現 ${critical} critical、${major} major、${moderate} moderate、${minor} minor 問題。`;

  return {
    skill: "firestore-tenant-guard",
    score,
    summary,
    checks,
    findings,
  };
}

const MUTATIONS = [
  {
    name: "公開讀取個人資料",
    patch: (source) =>
      source.replace("allow read: if isOwner(uid);", "allow read: if true;"),
    expect: ["T02", "T03"],
  },
  {
    name: "移除任務 schema 驗證",
    patch: (source) =>
      source.replaceAll("&& isValidTask(request.resource.data, uid)", ""),
    expect: ["T04"],
  },
  {
    name: "移除標題長度限制",
    patch: (source) =>
      source.replace("validString(d.title, 1, 160)", "d.title is string"),
    expect: ["T07"],
  },
  {
    name: "允許改寫 ownerUid",
    patch: (source) =>
      source.replace(
        "request.resource.data.ownerUid == resource.data.ownerUid",
        "true",
      ),
    expect: ["T09"],
  },
  {
    name: "允許刪除個人資料",
    patch: (source) =>
      source.replace("allow delete: if false;", "allow delete: if isOwner(uid);"),
    expect: ["T12"],
  },
];

async function main() {
  const source = await readFile(new URL("firestore.rules", ROOT), "utf8");
  const report = auditRules(source);
  const json = process.argv.includes("--json");
  const selfTest = process.argv.includes("--self-test");
  const mutationResults = [];

  if (selfTest) {
    for (const mutation of MUTATIONS) {
      const mutated = mutation.patch(source);
      const changed = mutated !== source;
      const failed = new Set(
        auditRules(mutated)
          .checks.filter((check) => !check.ok)
          .map((check) => check.id),
      );
      const detected =
        changed && mutation.expect.every((id) => failed.has(id));
      mutationResults.push({
        name: mutation.name,
        expected: mutation.expect,
        detected,
        failed: [...failed],
      });
    }
  }

  if (json) {
    console.log(
      JSON.stringify(
        {
          ...report,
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
    console.log("Skill: firestore-tenant-guard｜Firestore Rules 多租戶靜態稽核");
    for (const check of report.checks)
      console.log(
        `${check.ok ? "PASS" : "FAIL"} ${check.id} [${check.severity}] ${check.title} — ${check.detail}`,
      );
    console.log(`\nScore: ${report.score}/5 — ${report.summary}`);
    if (selfTest) {
      const detected = mutationResults.filter((item) => item.detected).length;
      console.log(
        `自我測試：以 ${MUTATIONS.length} 個人為破壞案例驗證偵測能力，偵測到 ${detected}/${MUTATIONS.length}。`,
      );
      for (const item of mutationResults)
        console.log(
          `  ${item.detected ? "DETECTED" : "MISSED"} ${item.name}（應由 ${item.expected.join("/")} 偵測；失敗檢查：${item.failed.join(", ") || "無"}）`,
        );
    }
  }

  const selfTestOk =
    !selfTest || mutationResults.every((item) => item.detected);
  process.exitCode = report.score === 5 && selfTestOk ? 0 : 1;
}

await main();
