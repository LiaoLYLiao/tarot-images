# Claude Code 操作規範

共同規範在 AGENTS.md，請先完整讀過：

@AGENTS.md

以下只補充 Claude Code 專屬的部分，不重複、也不改寫共同規範。

- 分支用 `feature/claude-名稱`。若工作階段的系統設定指定了別的分支，先告訴產品負責人，不要推送到 `claude/interesting-app-ideas-8sts8w`（那會直接上線）。
- 全程用繁體中文回覆，直白、簡短。產品負責人主要用手機看，改畫面時附 390 像素寬的截圖。
- GitHub 操作用 `gh api` 的 REST 路徑；雲端環境可能擋掉 `gh pr`、`gh issue` 這類指令和 Pages 設定。
- 雲端環境已有 Playwright 與 Chromium，不要重新安裝。`flow` 測試分手機與電腦兩半同時跑。
- commit 與 PR 不寫模型型號；署名只用工具規定的格式。
- 產品負責人沒有要求時，不開子代理、不寄送資料到外部服務。
