#!/usr/bin/env node
// 開專案時輸出憲法摘要。只讀取，不修改任何檔案。
// 用法：node .agents/constitution/session.mjs
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const constitution = join(ROOT, ".agents", "constitution", "CONSTITUTION.md");

if (!existsSync(constitution)) {
  console.log("找不到 CONSTITUTION.md，請先確認 .agents/constitution/ 存在。");
  process.exitCode = 1;
} else {
  const text = readFileSync(constitution, "utf8");
  const articles = text
    .split("\n")
    .filter((line) => line.startsWith("### 第 "))
    .map((line) => line.replace("### ", "").trim());

  console.log("專案憲法摘要｜CS6119/413580134");
  console.log("優先序：老師書面核准 > 專案憲法 > AC／規格 > 指令檔 > Skill > AI 建議");
  console.log(`條文數：${articles.length}`);
  for (const article of articles) console.log(`  - ${article}`);
  console.log("");
  console.log("下一步：node .agents/constitution/check.mjs");
  console.log("驗證入口：npm run verify:skills / npm test / npm run test:e2e / npm run build");
}
