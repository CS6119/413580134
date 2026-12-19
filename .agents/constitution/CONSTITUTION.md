# 專案憲法（Project Constitution）

第 04 組｜任務工作台｜`CS6119/413580134`

本檔是本專案的**最高層開發規則**，位階高於 Skill、高於 AI 建議。每次開啟專案、
每次執行檢查、每次 PR Review 前都必須先讀本檔。人工智慧助理（Claude Code、
Codex 或其他工具）進入本 repo 後的第一個動作，就是讀完本檔與 `AGENTS.md`。

## 0. 優先序

```
老師最新書面核准 ＞ 專案憲法 ＞ 使用者故事與 AC／規格 ＞ 指令檔 ＞ Skill ＞ AI 建議
```

衝突時一律往上層裁決。AI 建議永遠是最低層，不得覆蓋上層任何一條。

## 1. 十條憲法

### 第 1 條｜零上傳

專案程式碼、使用者資料、測試素材、截圖與金鑰，不得上傳到任何未經同意的第三方
服務。需要外部服務時，先提案、取得同意、再執行。

### 第 2 條｜金鑰紀律

金鑰只存在環境變數或本機設定檔，禁止寫進程式碼、文件、日誌或 git。讀取金鑰時
只顯示前 5 碼加遮罩。`DEEPSEEK_API_KEY` 由環境變數提供，不落檔案。

### 第 3 條｜證據先於結論

任何檢核項目，沒有實際執行輸出就不得勾選。本機輸出不得冒充 CI 輸出；Emulator
測試不得說成真實雲端驗證；未完成的項目留空白並列入待補清單。

### 第 4 條｜契約先行

任務的欄位、狀態值、標題長度上限以 `task-contract-guard` 的契約為單一來源。
前端、Rules、測試三處必須同步；不同步即視為缺陷。

### 第 5 條｜租戶隔離

所有 Firestore 讀寫必須以 `request.auth.uid` 隔離。任何新增集合或欄位，都必須
同時補上 `firestore.rules` 與 `firestore-tenant-guard` 的對應測試。

### 第 6 條｜Skill 高於 AI 建議

`task-contract-guard`（C01–C09）與 `firestore-tenant-guard`（T01–T14）的規則
優先於任何 AI 的臨時判斷。Skill 未涵蓋的情況，才由人裁決並寫入 ADR。

### 第 7 條｜指令唯一入口

所有驗證與建置只能透過 `package.json` 的 scripts 執行：`verify:skills`、
`test`、`test:e2e`、`build`。禁止在文件或 CI 中另寫一套等價但不同的指令。

### 第 8 條｜開專案先讀憲法

每次開啟專案，先執行 `node .agents/constitution/session.mjs` 取得規則摘要，
再執行 `node .agents/constitution/check.mjs` 確認憲法自身與必要檔案完整。

### 第 9 條｜架構變更留 ADR

凡涉及資料模型、驗證流程、CI 流程、目錄結構的變更，必須在
`.agents/constitution/adr/` 新增一份 `ADR-xxx-*.md`，記錄背景、決策、後果。

### 第 10 條｜審查與合併

PR 必須走完四關卡：需求與 AC、測試對齊、執行真實性、合併裁決。任一關卡未通過
即 Request Changes。Approve 只能由另一位組員給出，作者不得自我 Approve。

## 2. 檔案地圖

| 檔案 | 用途 |
| --- | --- |
| `.agents/constitution/CONSTITUTION.md` | 本檔，人工閱讀的最高規則 |
| `.agents/constitution/RULES.yaml` | 機器可讀規則清單（id／severity／檢查方式） |
| `.agents/constitution/COMMANDS.yaml` | 指令註冊表 |
| `.agents/constitution/check.mjs` | 憲法自檢腳本 |
| `.agents/constitution/session.mjs` | 開專案時的規則摘要輸出 |
| `.agents/constitution/adr/` | 架構決策紀錄 |
| `AGENTS.md` | 所有 AI 工具的入口 |
| `CLAUDE.md` | Claude Code 入口，指向本檔 |

## 3. 違反處理

1. 發現違反：立即停止該動作，回到本檔對應條文。
2. 已在 PR 中：於該 PR 留 Request Changes，引用條號。
3. 已合併：補一份 ADR 記錄原因與修正方式，不得默默略過。

## 4. 修訂

修訂本檔需另一位組員同意，並新增 ADR。修訂後必須重跑
`node .agents/constitution/check.mjs`，輸出存 `docs/evidence/constitution-check.txt`。
