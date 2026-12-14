---
name: firestore-tenant-guard
description: >-
  Statically audits firestore.rules for multi-tenant isolation, schema
  validation, immutable ownership, server timestamps and string size limits,
  then returns a 1-5 security score and self-tests against five vulnerable
  mutations. Use when reviewing Firestore Rules, preparing PR security
  evidence, or checking that a second account cannot read or write another
  user's tasks. Do not use for Firebase CLI deploy, Auth account linking, or
  application feature implementation.
metadata:
  author: Group 04
  category: CloudSecurity
  version: 1.0.0
---

# Firestore Tenant Guard

## 目的

本專案的資料模型是 `users/{uid}` 與 `users/{uid}/tasks/{taskId}`，每位使用者
只能存取自己的資料。這個 Skill 以靜態方式逐條檢查 `firestore.rules` 是否確實
做到預設拒絕、租戶隔離、schema 鎖定、不可變欄位、伺服器時間戳與字串長度
上限，並輸出與既有 `firebase-security-rules-auditor` 相同風格的 1–5 分。

它也會用五個「故意寫壞的 Rules」自我測試，確認稽核器不是只會回報 5/5。

## 何時使用

- 修改 `firestore.rules` 後的 PR Review。
- 驗收 AC-02（未登入拒絕）與 AC-03（跨帳號隔離）。
- 準備 POST-05「雙帳號資料隔離」與 POST-06「Rules 未被擅自放寬」證據。
- 要向老師說明「為什麼這組規則是安全的」時，提供可重跑的檢查清單。

## 不適用

- 實際 `firebase deploy`、`firebase emulators:exec`。
- 登入方式連結、UID 保留流程（請用 `npm test` 的 Auth 測試）。
- 一般 Firestore SDK 寫法或 UI 功能。

## 檔案

| 路徑 | 用途 |
| --- | --- |
| `.agents/skills/firestore-tenant-guard/SKILL.md` | 本說明 |
| `.agents/skills/firestore-tenant-guard/scripts/audit-rules.mjs` | 靜態稽核、評分與自我測試 |
| `firestore.rules` | 受檢的正式安全規則 |

## 執行方式

```powershell
# 稽核目前規則（人類可讀）
npm run verify:rules

# 加上 5 個破壞案例，證明稽核器會抓到漏洞
node .agents/skills/firestore-tenant-guard/scripts/audit-rules.mjs --self-test

# 輸出 JSON（score / checks / findings），適合 CI 或報告附錄
node .agents/skills/firestore-tenant-guard/scripts/audit-rules.mjs --json --self-test
```

## 檢查項目

| 編號 | 嚴重度 | 檢查 |
| --- | --- | --- |
| T01 | critical | `match /{document=**}` 是否預設拒絕 |
| T02 | critical | 是否出現 `if true` 或 `isAuthenticated()` 的泛讀寫 |
| T03 | critical | 所有 `allow read:` 是否都有 `isOwner(uid)` |
| T04 | critical | user/task 的 create 與 update 是否都呼叫 validator |
| T05 | major | `isValidTask` 是否用 `hasAll` + `hasOnly` 鎖定六個欄位 |
| T06 | major | `isValidUser` 是否用 `hasAll` + `hasOnly` 鎖定四個欄位 |
| T07 | major | uid/displayName/ownerUid/title/notes 是否都有合理上限 |
| T08 | major | status 是否只允許 `todo` / `doing` / `done` |
| T09 | critical | update 是否禁止變更 `uid` / `ownerUid` |
| T10 | major | update 是否禁止變更 `createdAt` |
| T11 | major | `createdAt` / `updatedAt` 是否使用 `request.time` |
| T12 | major | `users/{uid}` 是否禁止用戶端 delete |
| T13 | major | 建立／更新任務前是否確認父層 profile 存在 |
| T14 | critical | task 子集合是否沒有泛讀寫規則 |

評分規則：有任何 critical → 1 分；只剩 major → 2 分；moderate → 3 分；
minor → 4 分；全部通過 → 5 分。分數不是 5 時，程式會以非 0 結束碼失敗。

## 預期輸出（2026-12-14 實測）

```text
Skill: firestore-tenant-guard｜Firestore Rules 多租戶靜態稽核
PASS T01 [critical] 預設拒絕所有未指明路徑
PASS T02 [critical] 沒有公開或僅登入即可讀寫的規則
PASS T03 [critical] 所有讀取規則都以 isOwner(uid) 隔離租戶 — read 規則 2 條
PASS T04 [critical] create 與 update 都呼叫 schema 驗證函式 — isValidUser=2 次；isValidTask=2 次
PASS T05 [major] isValidTask 以 hasAll/hasOnly 鎖定完整 schema
PASS T06 [major] isValidUser 以 hasAll/hasOnly 鎖定完整 schema
PASS T07 [major] 所有字串欄位都有合理長度上限
PASS T08 [major] status 僅允許 todo/doing/done
PASS T09 [critical] update 不可變更 uid 或 ownerUid
PASS T10 [major] update 不可變更 createdAt
PASS T11 [major] 時間戳使用 request.time 防止偽造
PASS T12 [major] 個人資料不可由用戶端刪除
PASS T13 [major] 建立/更新任務前確認父層個人資料存在
PASS T14 [critical] 任務子集合沒有泛讀寫規則

Score: 5/5 — 所有租戶隔離、schema 驗證、不可變欄位與長度限制檢查均通過。
自我測試：以 5 個人為破壞案例驗證偵測能力，偵測到 5/5。
  DETECTED 公開讀取個人資料（T02, T03）
  DETECTED 移除任務 schema 驗證（T04）
  DETECTED 移除標題長度限制（T07）
  DETECTED 允許改寫 ownerUid（T09）
  DETECTED 允許刪除個人資料（T12）
```

## 限制與保證

- 完全唯讀，不會部署或改寫 `firestore.rules`。
- 靜態分析無法證明規則「絕對沒有漏洞」；真正行為仍以
  `npm test` 的 Firestore Emulator 測試與人工跨帳號操作為準。
- 正則表達式檢查假設本專案的規則結構；若大幅改寫規則，請同步更新
  `EXPECTED`、`LIMITS` 與檢查條件。
- 每次執行 `--self-test` 都會確認稽核器能抓到五種常見漏洞。

## 檢核表對應

- AC-02：未登入不得讀寫 → T02 / T03 / T04。
- AC-03：跨帳號 UID 隔離 → T03 / T09 / T12 / T14。
- AC-04：無效輸入與超長欄位 → T05 / T06 / T07 / T08 / T11。
- POST-05、POST-06 與 PR Review 第 2 關的安全證據。
