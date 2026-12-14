# 虛無斷言與循環論證複核（2026-12-14）

- 範圍：`tests/*.test.mjs` 3 檔 14 項＋`e2e/*.spec.ts` 4 檔 8 項，合計 22 項
- 方法：逐檔逐案例檢視斷言；確認預期值為固定字串、明確數值、`assertFails`／`assertSucceeds` 或獨立來源常數，不是受測函式自己的輸出
- 初審人：Claude Code（自動輔助）
- 複核簽名：＿＿＿＿＿＿＿＿＿＿　日期：＿＿＿＿＿＿（須由另一位組員親簽，不得代簽）

## 1. 單元／契約／Emulator 測試

| 檔案 | 案例 | 主要斷言 | 具體性 | 判定 |
| --- | --- | --- | --- | --- |
| `tests/auth.test.mjs` | email 先連結 Google 後 UID 不變 | `assert.equal(auth.currentUser.uid, uid)`、`assert.equal(signInWithCredential(...).user.uid, uid)` | 與第一次註冊取得的固定 UID 比對 | 通過 |
| `tests/auth.test.mjs` | Google 先設密碼後 UID 不變 | `assert.equal(initial.user.email, email)`、`assert.deepEqual(providerData, ["google.com"])`、`assert.equal(result.user.uid, uid)` | email 為測試固定值；provider 清單明確 | 通過 |
| `tests/firestore.test.mjs` | owner CRUD 與查詢順序 | `assertSucceeds`、`assert.deepEqual` 查詢結果與排序、`assert.equal` 更新後欄位 | 比對文件內容與順序 | 通過 |
| `tests/firestore.test.mjs` | 未登入不能讀 profile／列任務 | `assertFails` 三次（get、list、create） | 驗證被拒絕，非只看非空 | 通過 |
| `tests/firestore.test.mjs` | 第二帳號不能讀寫他人資料 | `assertFails` 五種操作 | 明確的操作清單 | 通過 |
| `tests/firestore.test.mjs` | create/update 不能偽造擁有者 | `ownerUid: "bob"` 時 `assertFails` | 明確偽造值 | 通過 |
| `tests/firestore.test.mjs` | update 不能繞過長度或改型別 | 161／2001 字元、`title: 123`、`notes: []`、`status: "admin"` 皆 `assertFails` | 邊界值與型別明確 | 通過 |
| `tests/firestore.test.mjs` | create 需合法字串與完整 schema | 空字串、超長、布林、額外欄位、缺 `notes` 皆 `assertFails` | 每個破壞輸入獨立 | 通過 |
| `tests/firestore.test.mjs` | update 不能刪除必要欄位 | `deleteField()` 後 `assertFails` | 明確欄位 | 通過 |
| `tests/firestore.test.mjs` | 時間戳不可偽造、`createdAt` 不可變 | 自填 `Timestamp.fromMillis(1/2)` 皆 `assertFails` | 明確時間戳 | 通過 |
| `tests/firestore.test.mjs` | profile 只能改名 | 合法改名 `assertSucceeds`；改 uid／`isAdmin`／超長／空白／改 createdAt／刪除皆 `assertFails` | 正反兩面皆測 | 通過 |
| `tests/firestore.test.mjs` | 缺少父層不能寫子集合 | 孤兒帳號 `assertFails` | 明確路徑 | 通過 |
| `tests/firestore.test.mjs` | 未指定路徑預設拒絕 | `admins/*`、`users` 集合 `assertFails` | 明確路徑 | 通過 |
| `tests/task-contract.test.mjs` | 前端狀態與字數上限等於 Rules | `assert.deepEqual` 狀態清單、`assert.equal` 160／2000、`assert.ok` 讀到 maxlength 字串 | 預期值來自 `task-contract.mjs` 常數，不是重算 Rules | 通過 |

## 2. Playwright E2E

| 檔案／案例 | 主要斷言 | 具體性 | 判定 |
| --- | --- | --- | --- |
| `e2e/auth.spec.ts`：註冊→工作台→登出 | 側欄名稱等於註冊名稱、`#connection` 符合 `已連線|已同步至雲端`、登出後 `#auth-title` 為「歡迎回來」 | 固定文字與實際名稱比對 | 通過 |
| `e2e/auth.spec.ts`：密碼登入 | 登入後側欄名稱等於原名稱、`#auth-form` 筆數 0 | 固定名稱與元素數 | 通過 |
| `e2e/tasks.spec.ts`：新增／搜尋／篩選 | `#count-all` 為 `"2"`、`#count-doing` 為 `"1"`、搜尋後另一列 `toHaveCount(0)`、篩選後非 doing 列 `toHaveCount(0)` | 明確筆數與列存在性 | 通過 |
| `e2e/tasks.spec.ts`：編輯／狀態／刪除 | 對話框關閉、新標題列可見、select 值為 `done`、`#count-done` 為 `"1"`、刪除後列 `toHaveCount(0)`、toast 含「任務已刪除」 | 明確值與文字 | 通過 |
| `e2e/isolation.spec.ts`：B 看不到 A | `#count-all` 為 `"0"`、空狀態文字、A 的列 `toHaveCount(0)`、搜尋後仍 0 | 以 B 的畫面狀態為準 | 通過 |
| `e2e/validation.spec.ts`：空白標題 | `.form-error` 等於「任務名稱不能只有空白。」、對話框仍可見 | 固定錯誤字串 | 通過 |
| `e2e/validation.spec.ts`：160 字元邊界 | `maxlength` 為 `"160"`／`"2000"`、160 字標題列 `h3` 文字完全相等 | 長度與完整文字 | 通過 |
| `e2e/validation.spec.ts`：短密碼 | `minlength` 為 `"8"`、`form.checkValidity()` 為 `false` | HTML 約束的明確結果 | 通過 |

## 3. 結論

- 未發現只寫 `assert.ok(value)`、`assert.isNotNull` 或「以受測輸出當預期值」的案例。
- E2E 斷言皆為使用者可見的文字、筆數、選取值或表單錯誤，不是內部狀態自證。
- 仍須由另一位組員依本表逐行複核並親簽；簽名前，正式檢核表的「無虛無斷言」欄位維持未勾選。
