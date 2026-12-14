# 檢核表 v3 執行報告（2026-12-14）

- 對象：第 04 組｜Firebase 帳號與任務工作台
- 組員：詹淙凱 413580134、李偉臣 413401601
- 依據：`checklist_v3_extract.txt` 原始欄位＋`docs/acceptance-criteria.md`
- 原則：可自動驗證的一律實跑並留輸出；需人工／GitHub 的維持未完成，不先勾

## 1. 分工表

| 項目 | 狀態 | 證據／缺口 |
| --- | --- | --- |
| 組員姓名與學號 | ☑ 已填 | 詹淙凱 413580134、李偉臣 413401601 |
| 貢獻度 50%／50% | ☑ | 與架構報告封面核對後填入 |
| Sprint 輪替、日期、PR 或 commit | □ 待補 | 本資料夾無 `.git`，需依 GitHub 紀錄補 |

## 2. 開發環境與指令

| 項目 | 狀態 | 證據 |
| --- | --- | --- |
| Windows＋Node.js 26.14.0＋npm 11.21.3 | ☑ | `node --version`、`npm --version` |
| Temurin JDK 21.0.13 驅動 Emulator | ☑ | `npm test`、`npm run test:e2e` 成功啟動 |
| Vite＋TypeScript | ☑ | `npm run build` 先 `tsc --noEmit` |
| Playwright 1.66.0＋chromium 1259 | ☑ | `e2e-run.txt`；瀏覽器置於 `D:\AI_Env\cache\ms-playwright` |
| `npm test` | ☑ 14/14、0 skip、exit 0 | `docs/evidence/npm-test.txt` |
| `npm run build` | ☑ built in 172 ms、exit 0 | `docs/evidence/npm-build.txt` |
| `npm run verify:skills` | ☑ 9/9、14/14、Score 5/5 | `docs/evidence/skills-verify.txt` |
| Skill `--self-test` | ☑ 5/5、5/5 破壞案例全偵測 | `docs/evidence/skills-selftest.txt` |
| `npm run test:e2e` | ☑ 8/8、0 failed | `docs/evidence/e2e-run.txt` |
| 本機 CI 等效五步 | ☑ 全部 exit 0 | `docs/evidence/ci-local.txt` |

## 3. Skill 檔

| Skill | 狀態 | 證據 |
| --- | --- | --- |
| `task-contract-guard` | ☑ 9/9＋自我破壞 5/5 | `.agents/skills/task-contract-guard/` |
| `firestore-tenant-guard` | ☑ 14/14、Score 5/5＋自我破壞 5/5 | `.agents/skills/firestore-tenant-guard/` |
| 教材五個 Firebase Skills | ☑ 保留未動 | `.agents/skills/` |

## 4. 測試規模

| 類型 | 數量 | 結果 |
| --- | --- | --- |
| 純單元／契約 | 1 檔（`task-contract.test.mjs`，1 項） | 通過 |
| Emulator 整合／規則 | 2 檔（`auth.test.mjs` 2 項、`firestore.test.mjs` 11 項） | 通過 |
| 自動化瀏覽器 E2E | 4 檔（`auth`、`tasks`、`isolation`、`validation`，共 8 項） | 通過 |
| 合計 | 7 檔、22 項 | 22/22 通過 |

E2E 以本機 Firebase Emulator 執行，不接觸正式雲端；與單元／規則測試分開列示，
不混稱。

## 5. PR Review 四關卡

| 關卡／項目 | 狀態 | 說明 |
| --- | --- | --- |
| 1. User Story 具 GWT | ☑ | AC-01～04，見 `acceptance-criteria.md` |
| 1. 正常＋至少 2 異常／邊界 | ☑ | 1 正常＋3 異常／邊界 |
| 2. 每個測試對應一條 AC | ☑ | 22 項全數入矩陣 |
| 2. 單元測試覆蓋邊界與例外 | ☑ | 161／2001 字元、空白、型別、缺欄位、偽造時間戳 |
| 2. E2E／整合驗證端到端資料流 | ☑（Emulator） | Playwright 真實瀏覽器→Firebase SDK→Emulator；正式 Google OAuth 仍列 POST-03 待補 |
| 2. 無虛無斷言或循環論證 | □ 待簽名 | 初審完成，明細 `docs/evidence/assertion-review.md`；須另一位組員親簽 |
| 3. GitHub Actions 全綠 | □ 未達成 | workflow 已含 E2E，但無 `.git`、未推送；僅有本機 CI 等效證據 |
| 4. 合併裁決 | ☑ Request Changes | 見第 7 節 |

## 6. POST 驗收

| 編號 | 狀態 | 現有證據 | 仍缺 |
| --- | --- | --- | --- |
| POST-01 `npm test` | ☑（本機） | 14/14、0 skip、exit 0 | 最終 commit hash 與日期 |
| POST-02 `npm run build` | ☑（本機） | 172 ms、exit 0、594.40 kB 警告 | 最終 commit 對應輸出 |
| POST-03 認證與 UID | 部分 | 2 項連結測試＋2 項 E2E 登入流程 | 真實 Google OAuth popup／redirect 截圖 |
| POST-04 任務 CRUD | 部分～高 | 契約、11 項規則測試、2 項 E2E 覆蓋 CRUD／狀態／搜尋／篩選／刪除 | 目前版本截圖、雙視窗即時同步截圖 |
| POST-05 登出與隔離 | 部分～高 | 5 種越權操作被拒＋E2E 第二帳號隔離 | 雙帳號切換截圖、Console `permission-denied` 截圖 |
| POST-06 重構邊界 | 部分 | `project-files.txt`（122 行）、`key-file-hashes.txt`（16 檔） | 正式 git diff／PR |

## 7. 裁決理由（維持 Request Changes）

已完成：實名、22 項自動化測試、兩個可執行 Skill、E2E、建置、本機 CI 等效。

未完成（皆屬人工或 GitHub 證據）：

1. Sprint PR／commit 紀錄（資料夾無 `.git`）。
2. GitHub Actions 實際 run 全綠（未推送）。
3. 真實 Google OAuth 截圖。
4. POST-04／05 課程要求的人工截圖與雙視窗同步。
5. 虛無斷言複核簽名。

在上述 5 項補齊前，不得勾 Approve，也不得把本機 CI 等效輸出說成 GitHub
Actions 通過。

## 8. 本次程式改動

| 檔案 | 改動 |
| --- | --- |
| `src/main.ts` | 登出時重設 `mode = "login"`，修正登出後停在註冊頁 |
| `playwright.config.ts` | 新增；chromium、Vite webServer、`VITE_USE_EMULATORS=true` |
| `e2e/helpers.ts` | 註冊／登入／登出／建立任務共用流程 |
| `e2e/auth.spec.ts` | 2 項 |
| `e2e/tasks.spec.ts` | 2 項 |
| `e2e/isolation.spec.ts` | 1 項 |
| `e2e/validation.spec.ts` | 3 項 |
| `package.json` | 新增 `@playwright/test`、`test:e2e` |
| `.github/workflows/ci.yml` | 新增 Playwright 安裝與 E2E step |
| `README.md` | 新增 E2E 執行說明 |
