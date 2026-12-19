# 證據截圖索引

- 來源：Firebase Auth／Firestore Emulator ＋ 本機 Vite（`VITE_USE_EMULATORS=true`）
- 擷取時間：2026-12-14T05:35:34.027Z
- 限制：Emulator 模擬，非真實 Google OAuth、非 Firebase Console

| 編號 | 檔案 | 圖說 | 對應 AC | 對應 POST | 備註 |
| --- | --- | --- | --- | --- | --- |
| S01 | S01-login-page.png | 登入頁：Google 與電子郵件兩種登入方式 | AC-01 | — | — |
| S02 | S02-google-account-chooser.png | Google 帳號選擇（Auth Emulator 模擬帳號，非真實 OAuth） | AC-01 | — | Auth Emulator 模擬畫面 |
| S02b | S02b-google-workspace.png | 以 Google 帳號登入後的工作台（Emulator 模擬帳號） | AC-01 | — | — |
| S02c | S02c-google-linked.png | 帳號頁顯示 Google 已連結與使用者 ID | AC-02 | — | — |
| S03 | S03-workspace-empty.png | 註冊後進入工作台，尚無任務 | AC-01 | — | — |
| S04 | S04-task-list.png | 新增任務後出現在清單，顯示狀態統計 | AC-01 | POST-04 | — |
| S05 | S05-search.png | 關鍵字搜尋「簡報」只剩一筆 | AC-01 | POST-04 | — |
| S06 | S06-filter-doing.png | 狀態篩選「進行中」 | AC-01 | POST-04 | — |
| S07 | S07-edit-dialog.png | 編輯任務對話框 | AC-01 | POST-04 | — |
| S08 | S08-status-change.png | 任務狀態切換為已完成，統計同步更新 | AC-01 | POST-04 | — |
| S09 | S09-delete-toast.png | 刪除任務後顯示提示 | AC-01 | POST-04 | — |
| S10 | S10-tenant-isolation.png | 帳號 B 搜尋帳號 A 的任務，結果為 0 筆 | AC-03 | POST-05 | — |
| S11 | S11-validation-blank.png | 空白標題被表單擋下並顯示錯誤 | AC-04 | — | — |
| S12 | S12-validation-max-length.png | 160 字元標題可建立，符合契約上限 | AC-04 | — | — |
| S13 | S13-validation-short-password.png | 7 字元密碼被 HTML 表單驗證擋下 | AC-04 | — | checkValidity=false |
| S14 | S14-account-page.png | 帳號頁顯示電子郵件與使用者 ID | AC-02 | — | — |
| S15 | S15-logout.png | 登出後回到登入頁 | AC-01 | POST-03 | — |
