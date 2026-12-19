# 驗收條件（AC）與測試追溯矩陣

- 版本：v3 交件版
- 建立日期：2026-12-14
- 適用程式：本目錄的 Firebase 工作台（`users/{uid}`、`users/{uid}/tasks/{taskId}`）
- 證據來源：`docs/evidence/npm-test.txt`（2026-12-14 實跑，14 tests / 14 pass / 0 fail）
  與 `docs/evidence/e2e-run.txt`（同日實跑，8 passed / 0 failed，Playwright 1.66.0＋chromium 1259）

## 1. User Stories（4 條）

原始需求拆成四條可獨立驗收的使用者故事；每條都對應下方 AC 與追溯矩陣。

### US-01 註冊、登入與登出

> 身為一位新使用者，我希望用電子郵件／密碼或 Google 建立帳號並登入，
> 也能安全登出，以便下次回到自己的工作台。

- 對應：AC-01（正常登入）、AC-02（未登入拒絕）、AC-04（密碼與輸入驗證）。
- 驗證：`auth.test.mjs` 2 項、`e2e/auth.spec.ts` 2 項、`e2e/validation.spec.ts` 密碼案例。

### US-02 任務新增、編輯、狀態與刪除

> 身為一位已登入使用者，我希望新增任務、編輯標題與說明、切換
> todo／doing／done、刪除任務，以便把想法整理成可追蹤的工作。

- 對應：AC-01（正常 CRUD）、AC-04（空白、長度、非法狀態）。
- 驗證：`firestore.test.mjs` owner CRUD、`e2e/tasks.spec.ts` 2 項、
  `e2e/validation.spec.ts` 空白與 160 字元案例。

### US-03 搜尋與狀態篩選

> 身為一位任務較多的使用者，我希望用關鍵字搜尋並依狀態篩選，
> 以便快速找到今天要處理的任務。

- 對應：AC-01（查詢與即時呈現）。
- 驗證：`e2e/tasks.spec.ts` 新增／搜尋／篩選案例；`firestore.test.mjs`
  查詢排序與最多 100 筆限制。

### US-04 跨帳號資料隔離

> 身為一位重視隱私的使用者，我希望其他帳號與未登入者都不能讀取或修改
> 我的任務，以便資料只屬於我。

- 對應：AC-02（未登入）、AC-03（跨帳號越權與孤兒路徑）。
- 驗證：`firestore.test.mjs` 未登入與第二帳號案例、`e2e/isolation.spec.ts`。

## 2. Given-When-Then 驗收條件

### AC-01 正常路徑（Happy Path）

- **Given**：使用者已透過 Firebase Auth 登入，取得唯一 `uid`，且
  `users/{uid}` 個人資料存在。
- **When**：使用者新增任務、編輯標題／說明、切換 `todo`／`doing`／`done`、
  以關鍵字搜尋、以狀態篩選或刪除任務。
- **Then**：
  1. 資料寫入 `users/{uid}/tasks/{taskId}`，`ownerUid` 等於目前 `uid`。
  2. 清單以 `createdAt` 倒序、最多 100 筆即時呈現。
  3. 重新載入後標題、說明、狀態與刪除結果一致。
  4. 前端契約（狀態列舉、title 160、notes 2000）與 Rules 相同。

### AC-02 異常／邊界路徑 1（未登入）

- **Given**：`request.auth == null`。
- **When**：未登入者嘗試讀取個人資料、列出任務、建立、更新或刪除任務。
- **Then**：Firestore Rules 全部拒絕，不回傳任何私人資料，也不產生寫入。

### AC-03 異常／邊界路徑 2（跨帳號越權）

- **Given**：帳號 A（`uid_A`）已有個人資料與任務；帳號 B（`uid_B`，
  `uid_A != uid_B`）已登入。
- **When**：帳號 B 嘗試讀取、列出、建立、更新或刪除
  `users/{uid_A}/tasks/{taskId}`；或未建立父層資料的帳號直接寫子集合。
- **Then**：Rules 以 `request.auth.uid == uid` 與父層 `exists()` 檢查拒絕，
  帳號 B 看不到也改不了帳號 A 的資料。

### AC-04 異常／邊界路徑 3（無效與超界輸入）

- **Given**：使用者已登入，但送出空白標題、超長標題（161 字元）、超長說明
  （2001 字元）、非法狀態、錯誤型別、缺少必要欄位、額外欄位、偽造
  `ownerUid`／`uid`／`createdAt`／`updatedAt`，或自行加入 `roles` 欄位。
- **When**：即使繞過前端，直接以 SDK 寫入 Firestore。
- **Then**：前端契約先攔截；Rules 的 `hasAll`／`hasOnly`、`validString`、
  `d.status in [...]`、不可變欄位與 `request.time` 檢查也會拒絕。

## 3. AC → 測試案例追溯矩陣

| 測試檔／案例 | AC-01 | AC-02 | AC-03 | AC-04 | 驗證方式 |
| --- | :---: | :---: | :---: | :---: | --- |
| `auth.test.mjs`：email 先連結 Google 後 UID 不變 | ✓ |  |  |  | 兩種登入方式回傳同一 `uid` |
| `auth.test.mjs`：Google 先設定密碼後 UID 不變 | ✓ |  |  |  | `updatePassword` 後密碼登入同一 `uid` |
| `firestore.test.mjs`：owner CRUD 與 App 查詢順序 | ✓ |  |  |  | `assertSucceeds` + 查詢結果順序比對 |
| `firestore.test.mjs`：未登入不能讀 profile／列任務 |  | ✓ |  |  | `assertFails`（含寫入） |
| `firestore.test.mjs`：第二帳號不能讀寫他人資料 |  |  | ✓ |  | 五種操作全部 `assertFails` |
| `firestore.test.mjs`：create/update 不能偽造擁有者 |  |  | ✓ | ✓ | `ownerUid: "bob"` 被拒絕 |
| `firestore.test.mjs`：update 不能繞過長度或改型別 |  |  |  | ✓ | 161／2001 字元、型別錯誤被拒絕 |
| `firestore.test.mjs`：create 需合法字串與完整 schema |  |  |  | ✓ | 空字串、缺欄位、額外欄位被拒絕 |
| `firestore.test.mjs`：update 不能刪除必要欄位 |  |  |  | ✓ | 刪 `title`／`status` 等被拒絕 |
| `firestore.test.mjs`：時間戳不可偽造、`createdAt` 不可變 |  |  |  | ✓ | 自填 `Timestamp` 被拒絕 |
| `firestore.test.mjs`：profile 只能改名，不能加 roles／改 uid／改建立時間 |  |  | ✓ | ✓ | 合法改名成功，其餘 `assertFails` |
| `firestore.test.mjs`：缺少父層 profile 不能繞過子集合 |  |  | ✓ |  | 孤兒帳號寫入被拒絕 |
| `firestore.test.mjs`：未指定路徑預設拒絕 |  | ✓ |  |  | `admins/*`、`users` 集合讀取被拒絕 |
| `task-contract.test.mjs`：前端狀態與字數上限等於 Rules | ✓ |  |  | ✓ | 讀 Rules 檔比對常數與 `maxlength` |
| `e2e/auth.spec.ts`：註冊後進入工作台、登出回登入頁 | ✓ |  |  |  | Playwright：表單送出、工作台可見、登出後 `#auth-form` 重現 |
| `e2e/auth.spec.ts`：已註冊帳號以密碼登入 | ✓ |  |  |  | Playwright：登出後再登入，側欄顯示同一名稱 |
| `e2e/tasks.spec.ts`：新增、搜尋、狀態篩選 | ✓ |  |  |  | Playwright：兩筆任務、計數 2／1、搜尋與 `data-filter` 結果 |
| `e2e/tasks.spec.ts`：編輯、切換狀態、刪除 | ✓ |  |  |  | Playwright：對話框改名、`select` 改 done、確認後列消失 |
| `e2e/isolation.spec.ts`：帳號 B 看不到帳號 A 的任務 |  |  | ✓ |  | Playwright：B 的計數 0、清單空狀態、搜尋無結果 |
| `e2e/validation.spec.ts`：空白標題被擋下 |  |  |  | ✓ | Playwright：`.form-error` 顯示「任務名稱不能只有空白。」 |
| `e2e/validation.spec.ts`：160 字元標題可建立、maxlength 一致 | ✓ |  |  | ✓ | Playwright：`maxlength=160/2000`、160 字標題成功寫入 |
| `e2e/validation.spec.ts`：密碼少於 8 字元被表單擋下 |  |  |  | ✓ | Playwright：`minlength=8`、`form.checkValidity() === false` |

合計 22 項（14 項 Node／Emulator ＋ 8 項 Playwright E2E），與
`npm test` 的 `tests 14 / pass 14` 及 `npm run test:e2e` 的 `8 passed`
一致；沒有未對應 AC 的測試。

## 4. 虛無斷言與循環論證審查

審查原則：不得只寫 `assert.ok(value)`、`assert.isNotNull`，也不得用受測函式
自己的輸出當預期值。

| 測試檔 | 斷言型態 | 是否具體 | 說明 |
| --- | --- | --- | --- |
| `auth.test.mjs` | `assert.equal(result.user.uid, uid)`、`deepEqual(providerData)` | 是 | 預期值來自第一次登入的實際 UID 與明確 provider 清單 |
| `firestore.test.mjs` | `assertSucceeds` / `assertFails` + 文件內容比對 | 是 | 以 Rules 允許／拒絕的結果為斷言，非只檢查非空 |
| `firestore.test.mjs`（owner CRUD） | `assert.deepEqual` 查詢順序、`assert.equal` 欄位值 | 是 | 明確比對 `createdAt` 排序與更新後內容 |
| `task-contract.test.mjs` | 讀 `firestore.rules` 後 `assert.deepEqual`／`assert.equal` | 是 | 預期值來自 `task-contract.mjs` 常數，不是重算 Rules |
| `e2e/*.spec.ts` | Playwright `expect(locator).toHaveText/toBeVisible/toHaveCount/toHaveValue` | 是 | 比對畫面文字、筆數、select 值與表單錯誤訊息，非只檢查元素存在 |
| `e2e/isolation.spec.ts` | 計數 `"0"`、空狀態文字、列 `toHaveCount(0)` | 是 | 以第二帳號的實際畫面狀態驗證隔離，不是重讀第一帳號資料 |
| `e2e/validation.spec.ts` | 明確錯誤文字與 `checkValidity() === false` | 是 | 預期值為固定字串與 HTML 約束結果 |

- 初審結論：未發現虛無斷言或循環論證；22 項均已逐檔檢視，明細見
  `docs/evidence/assertion-review.md`。
- 待補：由另一位組員逐行覆核後在正式檢核表簽名（見待補清單第 8 項）。
