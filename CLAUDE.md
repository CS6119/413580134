# CLAUDE.md

本檔是 Claude Code 在本 repo 的入口。**第一個動作**：完整閱讀
`.agents/constitution/CONSTITUTION.md`，再讀 `AGENTS.md`。

## 硬性規則

1. 專案憲法位階高於 Skill、高於任何 AI 建議。
2. 零上傳；金鑰只從環境變數讀取，禁止回顯或提交。
3. 未實際執行的項目不得勾選，不得以本機輸出冒充 CI。
4. 驗證只走 `npm run verify:skills`、`npm test`、`npm run test:e2e`、`npm run build`。
5. 架構決策需新增 `.agents/constitution/adr/ADR-xxx-*.md`。

## 開工檢查

```bash
node .agents/constitution/session.mjs
node .agents/constitution/check.mjs
```

## 文件地圖

| 文件 | 用途 |
| --- | --- |
| `.agents/constitution/CONSTITUTION.md` | 最高規則 |
| `AGENTS.md` | 通用 AI 入口 |
| `docs/acceptance-criteria.md` | US／AC 追溯 |
| `docs/ai-usage.md` | AI 使用紀錄 |
| `docs/evidence/` | 執行證據 |
