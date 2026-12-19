# AI 協作與生成流程

- 專案：第 04 組｜Firebase 帳號與任務工作台
- 日期：2026-12-14
- 原則：AI 產出的每一段程式都必須有契約、測試或實際執行輸出佐證；沒有證據
  就不寫成已完成。本文記錄實際使用方式與 AI 出錯案例，不補造逐字對話紀錄。

## 1. 協作分工

1. 人類先寫 User Story、Given-When-Then AC、資料契約與禁止修改範圍。
2. AI 依契約產生程式與測試草稿，不得自行改 `firestore.rules`、schema 或
   既有 UI 架構。
3. 人類逐段 review，執行 `npm test`、`npm run test:e2e`、`npm run build`。
4. 失敗輸出直接回饋給 AI 修正；修正後重跑，不以口頭確認取代輸出。
5. 由另一位組員做 PR Review 與斷言複核，Builder 不能自己 Approve。

## 2. 契約優先的提示方式

實際提示詞都先固定下列邊界，再要求 AI 產生程式：

- 資料路徑固定為 `users/{uid}` 與 `users/{uid}/tasks/{taskId}`。
- 任務欄位固定為 `title`、`notes`、`status`、`ownerUid`、`createdAt`、
  `updatedAt`；狀態只能是 `todo`／`doing`／`done`。
- `title` 最多 160 字元、`notes` 最多 2000 字元、查詢最多 100 筆。
- 不得修改 `firestore.rules` 的租戶隔離與不可變欄位規則。
- 產生程式後必須附上對應測試，並說明哪一條 AC 被驗證。

這種寫法讓 AI 的輸出可以被 `task-contract-guard` 與
`firestore-tenant-guard` 兩個唯讀 Skill 靜態檢查，而不是只看程式「看起來
能跑」。

## 3. 使用的 Skill

| Skill | 在流程中的角色 |
| --- | --- |
| `task-contract-guard` | 比對前端常數、表單 maxlength、查詢筆數、Rules 與測試是否同步；9 項檢查 |
| `firestore-tenant-guard` | 稽核預設拒絕、跨帳號隔離、schema、不可變欄位、時間戳；14 項檢查與 1–5 分 |
| `superpowers`／`verification-before-completion` | 要求交付前用實際指令舉證，不把推測寫成完成 |

兩個 Skill 都有 `--self-test`：故意改壞 Rules／契約，確認檢查器會失敗。
因此「Skill 回報通過」不是永遠成功，而是已證明抓得到破壞。

## 4. AI 出錯與人類修正

### 4.1 登出後停在註冊頁

- AI 初版只處理登入成功分支，未在 `onAuthStateChanged` 的未登入分支重設
  `mode`。
- E2E 第一次執行抓到：登出後畫面仍顯示「註冊帳號」與「開始你的第一步」。
- 人類修正 `src/main.ts`：未登入時設定 `mode = "login"`，重設 `view`、
  `filter`、`search`，再渲染登入頁。
- 重跑 E2E 後通過；這是 AI 產出被測試推翻的例子。

### 4.2 邊界字串長度算錯

- AI 寫的 160 字元測試把前綴「邊界-」算成 5 字元，實際是 3 字元，造成
  158 字元，測試失敗。
- 人類改為 157 個 `a` 加 3 字元前綴，總長 160，才真正測到上限。
- 這證明測試不是把 AI 的假設當答案，而是用固定長度重新計算。

## 5. 不使用的做法

- 不把 AI 產生的終端機輸出貼成「已執行」；所有輸出都由本機指令重新產生。
- 不讓 AI 代簽另一位組員的複核簽名。
- 不把 Emulator 的 Google 連結測試說成真實 Google OAuth 已驗收。
- 不在 CI 使用 `continue-on-error` 或刪除失敗測試來製造綠色 run。

## 6. 可當場展示的指令

```powershell
npm run verify:skills
npm test
npm run test:e2e
npm run build
```

證據位置：`docs/evidence/`（測試／建置／Skill／CI 輸出與截圖）。
