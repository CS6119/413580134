---
name: task-contract-guard
description: >-
  Verifies that the task data contract stays consistent across
  src/task-contract.mjs, src/main.ts, src/task-data.ts, firestore.rules and
  tests/firestore.test.mjs. Use when changing task statuses, field length
  limits, form maxlength, the 100-item list query, Firestore validation, or
  when reviewing contract drift in this Firebase course workspace. Do not use
  for Firebase login/deploy, Auth account linking, or general Firestore SDK
  usage.
metadata:
  author: Group 04
  category: QualityAssurance
  version: 1.0.0
---

# Task Contract Guard

## 目的

本專案把任務狀態（`todo` / `doing` / `done`）與欄位長度（標題 160、說明
2000）同時表達在四個地方：前端共用模組、畫面輸入、Firestore Rules、測試。
只要其中一處漂移，就會出現「畫面可以選、寫入卻被拒絕」或「測試看似通過、
正式規則其實不同步」的問題。

這個 Skill 以唯讀方式比對這四層，並用「人為破壞案例」自我測試，證明檢查器
真的能抓到漂移，而不是永遠回報成功。

## 何時使用

- 新增或改名任務狀態、調整標題／說明字數上限。
- 修改 `src/main.ts` 的表單、`src/task-data.ts` 的查詢，或 `firestore.rules`。
- PR Review 時要確認「前端契約 = Rules = 測試」。
- 架構重構報告項目 2（跨檔案資料契約重複）的驗收。

## 不適用

- Firebase CLI 登入、部署、Auth 帳號連結流程。
- Firestore SDK 的一般查詢教學。
- 需要真正連線 Emulator 或雲端的整合測試（請用 `npm test`）。

## 檔案

| 路徑 | 用途 |
| --- | --- |
| `.agents/skills/task-contract-guard/SKILL.md` | 本說明 |
| `.agents/skills/task-contract-guard/scripts/verify-contract.mjs` | 唯讀檢查器與自我測試 |
| `src/task-contract.mjs` | 單一契約來源（狀態、欄位上限） |
| `firestore.rules` | 安全規則與 schema 驗證 |
| `tests/firestore.test.mjs` | 規則邊界測試 |

## 執行方式

```powershell
# 只檢查目前的專案檔案
npm run verify:contract

# 加上 5 個人為破壞案例，確認檢查器會失敗
node .agents/skills/task-contract-guard/scripts/verify-contract.mjs --self-test

# 輸出 JSON，方便貼進報告或 CI artifact
node .agents/skills/task-contract-guard/scripts/verify-contract.mjs --json
```

## 檢查項目

| 編號 | 檢查 | 對應風險 |
| --- | --- | --- |
| C01 | `main.ts`、`task-data.ts` 是否共用 `task-contract.mjs` | 前端多份定義 |
| C02 | Rules 的 `status` 列舉是否等於 `TASK_STATUSES` | 選單可選但寫入被拒 |
| C03 | Rules 的 title/notes 上限是否等於 `TASK_FIELD_LIMITS` | 前端與規則不一致 |
| C04 | 表單 `maxlength` 是否綁共用常數，而非硬編碼 | 改一處漏一處 |
| C05 | `limit(100)` 與畫面「顯示最近 100 筆」是否一致 | 文案與查詢行為不同 |
| C06 | `isValidTask` 是否以 `hasAll` + `hasOnly` 鎖定完整 schema | 任意欄位注入 |
| C07 | `isValidUser` 是否以 `hasAll` + `hasOnly` 鎖定完整 schema | 自行加管理員欄位 |
| C08 | update 是否鎖定 `uid` / `ownerUid` / `createdAt` 不可變 | 偽造擁有者、竄改時間 |
| C09 | 測試是否涵蓋 161 / 2001 字元、空標題、非法狀態 | 邊界測試不足 |

## 預期輸出（2026-12-14 實測）

```text
Skill: task-contract-guard｜任務契約一致性檢查（唯讀）
PASS C01 前端狀態與欄位限制共用 task-contract 模組 — main.ts=OK；task-data.ts=OK
PASS C02 Firestore Rules 狀態列舉與 TASK_STATUSES 一致 — rules=[todo, doing, done]；contract=[todo, doing, done]
PASS C03 Firestore Rules 欄位長度上限與 TASK_FIELD_LIMITS 一致 — title=160/160；notes=2000/2000
PASS C04 表單 maxlength 使用共用欄位限制而非硬編碼 — title/notes 均使用 TASK_FIELD_LIMITS
PASS C05 任務查詢上限與畫面文案一致 — query=100；文案=100
PASS C06 isValidTask 以 hasAll/hasOnly 鎖定完整 schema
PASS C07 isValidUser 以 hasAll/hasOnly 鎖定完整 schema
PASS C08 update 規則鎖定 uid/ownerUid 與 createdAt 不可變 — task=OK；user=OK
PASS C09 Rules 測試涵蓋標題/說明上限與非法狀態邊界 — 已測 161/2001 字元、空標題、非法狀態

結果：9/9 項通過。
```

`--self-test` 會額外顯示：

```text
自我測試：以 5 個人為破壞案例驗證偵測能力，偵測到 5/5。
  DETECTED Firestore 狀態列舉漂移（應由 C02 偵測）
  DETECTED Rules 標題上限漂移（應由 C03 偵測）
  DETECTED 表單上限改為硬編碼（應由 C04 偵測）
  DETECTED 查詢上限漂移（應由 C05 偵測）
  DETECTED 移除 ownerUid 不可變檢查（應由 C08 偵測）
```

## 限制與保證

- 只讀取檔案，不修改 `firestore.rules`、`src/`、`tests/`。
- 不連線 Firebase，不需要網路或 Emulator。
- 檢查的是「檔案內容是否一致」，不能取代 `npm test` 的實際 Rules 行為測試。
- 若故意把檢查器改成永遠回報 PASS，`--self-test` 會失敗，因此可作為
  Reviewer 檢查「假驗證」的工具。

## 檢核表對應

- 單元／契約測試：輔助驗證 `tests/task-contract.test.mjs`。
- POST-06：提供「契約常數已抽離、Rules/schema 未漂移」的可重跑證據。
- PR Review 第 2 關：測試腳本與驗收條件對齊度的輔助檢查。
