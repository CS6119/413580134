# AGENTS.md

本專案（第 04 組｜任務工作台｜`CS6119/413580134`）對所有 AI 工具的行為約定。

## 開工前必做

1. 讀 `.agents/constitution/CONSTITUTION.md`（最高規則，位階高於 Skill）。
2. 執行 `node .agents/constitution/check.mjs`，確認憲法自檢全數 PASS。
3. 需要規則摘要時執行 `node .agents/constitution/session.mjs`。

## 優先序

```
老師最新書面核准 ＞ 專案憲法 ＞ 使用者故事與 AC／規格 ＞ 指令檔 ＞ Skill ＞ AI 建議
```

## 不可違反

- 零上傳：不得把專案程式碼、使用者資料、截圖、金鑰送往第三方服務。
- 金鑰只從環境變數讀取，禁止寫入檔案、日誌或 git。
- 未實際執行的檢查不得勾選；本機輸出不得冒充 CI；Emulator 不得說成真實雲端。
- 只能透過 `package.json` scripts 驗證：`verify:skills`、`test`、`test:e2e`、`build`。
- 架構變更需新增 `.agents/constitution/adr/ADR-xxx-*.md`。

## 常用指令

```bash
npm run verify:skills     # 契約 9/9、Rules 14/14
npm test                  # Node／Emulator 14 項
npm run test:e2e          # Playwright 8 項
npm run build             # 型別檢查加打包
node .agents/constitution/check.mjs
```

## 相關文件

| 文件 | 用途 |
| --- | --- |
| `.agents/constitution/CONSTITUTION.md` | 十條憲法與優先序 |
| `.agents/constitution/RULES.yaml` | 機器可讀規則 |
| `.agents/constitution/COMMANDS.yaml` | 指令註冊表 |
| `docs/acceptance-criteria.md` | US／AC 與 22 項追溯矩陣 |
| `docs/evidence/` | 執行證據 |
