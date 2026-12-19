#!/usr/bin/env node
// 專案憲法自檢腳本。只讀取，不修改任何檔案。
// 用法：node .agents/constitution/check.mjs
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const at = (p) => join(ROOT, p);
const has = (p) => existsSync(at(p));

const read = (p) => readFileSync(at(p), "utf8");
let pass = 0;
let fail = 0;

function ok(id, title, detail = "") {
  pass += 1;
  console.log(`PASS ${id} ${title}${detail ? ` — ${detail}` : ""}`);
}

function no(id, title, detail) {
  fail += 1;
  console.log(`FAIL ${id} ${title} — ${detail}`);
}

function check(id, title, fn) {
  try {
    const detail = fn();
    if (detail === false) no(id, title, "條件不符");
    else ok(id, title, typeof detail === "string" ? detail : "");
  } catch (error) {
    no(id, title, error.message);
  }
}

console.log("專案憲法自檢｜CS6119/413580134");
console.log("----------------------------------------");

check("R01", "零上傳（人工條款）", () => {
  const text = read(".agents/constitution/CONSTITUTION.md");
  if (!/零上傳/.test(text)) throw new Error("CONSTITUTION.md 未登記零上傳條款");
  if (!has("docs/ai-usage.md")) throw new Error("缺少 docs/ai-usage.md 紀錄");
  return "條款已登記，實際是否上傳仍需人工確認";
});

check("R02", "金鑰紀律", () => {
  if (!has(".gitignore")) throw new Error("缺少 .gitignore");
  const text = read(".gitignore");
  if (!/^\s*\.env/m.test(text)) throw new Error(".gitignore 未忽略 .env");
  if (!/node_modules/.test(text)) throw new Error(".gitignore 未忽略 node_modules");
  return ".gitignore 已忽略 .env 與 node_modules";
});

check("R03", "證據先於結論", () => {
  for (const file of ["docs/evidence/run-2026-12-14.md", "docs/evidence/assertion-review.md"]) {
    if (!has(file)) throw new Error(`缺少 ${file}`);
  }
  return "run 與 assertion-review 證據皆存在";
});

check("R04", "契約先行", () => {
  const file = ".agents/skills/task-contract-guard/SKILL.md";
  if (!has(file)) throw new Error(`缺少 ${file}`);
  return "task-contract-guard 契約存在";
});

check("R05", "租戶隔離", () => {
  if (!has("firestore.rules")) throw new Error("缺少 firestore.rules");
  const text = read("firestore.rules");
  if (!/request\.auth\.uid/.test(text)) throw new Error("rules 未以 uid 隔離");
  const skill = ".agents/skills/firestore-tenant-guard/SKILL.md";
  if (!has(skill)) throw new Error(`缺少 ${skill}`);
  return "rules 使用 request.auth.uid，Skill 存在";
});

check("R06", "Skill 高於 AI 建議", () => {
  for (const name of ["task-contract-guard", "firestore-tenant-guard"]) {
    const file = `.agents/skills/${name}/SKILL.md`;
    if (!has(file)) throw new Error(`缺少 ${file}`);
  }
  return "兩支自建 Skill 皆存在";
});

check("R07", "指令唯一入口", () => {
  const pkg = JSON.parse(read("package.json"));
  const required = ["verify:skills", "test", "test:e2e", "build"];
  const missing = required.filter((name) => !pkg.scripts?.[name]);
  if (missing.length > 0) throw new Error(`scripts 缺少 ${missing.join("、")}`);
  return `scripts 含 ${required.join("、")}`;
});

check("R08", "開專案先讀憲法", () => {
  for (const file of [".agents/constitution/session.mjs", ".agents/constitution/check.mjs"]) {
    if (!has(file)) throw new Error(`缺少 ${file}`);
  }
  return "session.mjs 與 check.mjs 皆存在";
});

check("R09", "架構變更留 ADR", () => {
  const dir = ".agents/constitution/adr";
  if (!has(dir)) throw new Error("缺少 adr 目錄");
  const files = readdirSync(at(dir)).filter((name) => name.endsWith(".md"));
  if (files.length === 0) throw new Error("adr 目錄沒有 .md");
  return `${files.length} 份 ADR`;
});

check("R10", "審查與合併（人工條款）", () => {
  const file = "docs/evidence/assertion-review.md";
  if (!has(file)) throw new Error(`缺少 ${file}`);
  const text = read(file);
  if (!/簽名|複核/.test(text)) throw new Error("複核文件缺簽名欄位");
  return "複核文件有簽名欄位（簽名仍待人工）";
});

console.log("----------------------------------------");
console.log(`結果：${pass}/${pass + fail} PASS，${fail} FAIL`);
process.exitCode = fail === 0 ? 0 : 1;
