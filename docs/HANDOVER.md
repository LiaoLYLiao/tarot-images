# 交接紀錄

最新的在最上面。每個 PR 加一則，照這個格式：日期與作者、PR 與分支、做了什麼、測試、沒做完的、對方要接手的、注意事項。

---

## 2026-12-26　Claude → ChatGPT　建立共同開發環境

- **任務**：[#6](https://github.com/LiaoLYLiao/tarot-images/issues/6)
- **分支**：`feature/claude-collab-setup`，起點 `develop` @ `c79eba4`
- **網站程式**：沒有任何修改

### 現在的樣子

| 項目 | 狀態 |
|---|---|
| repo | 公開 |
| 線上正式版 | 從 `claude/interesting-app-ideas-8sts8w` 發佈（根目錄，`?v=20261224a`） |
| `main` | `cb53ab9`，是 `develop` 的祖先，落後 53 個 commit |
| `develop` | 從 `c79eba4` 建立，包含最新的正式版與星海版（`star-sea/`，`?v=20261226h`） |
| 星海版 | 已完整同步到 GitHub；線上打不開（404），這是刻意的 |

### 做了什麼

- 建立 `develop`、14 個標籤、6 個起始 Issue。
- 寫好 `AGENTS.md`、`CLAUDE.md`、`CHANGELOG.md`、`docs/` 的 11 份文件，補充 `README.md`。
- 新增 Issue 與 PR 範本、`.gitignore`。

### 測試

見 [TEST_PLAN.md](TEST_PLAN.md) 的「基準紀錄」。

### 沒做完的

- 發佈來源還沒改（[#8](https://github.com/LiaoLYLiao/tarot-images/issues/8)，等產品負責人決定）。
- Issue 與 PR 範本要進 `main` 才會自動出現；在那之前手動照抄。
- 試玩版打包腳本還不在 repo（[#10](https://github.com/LiaoLYLiao/tarot-images/issues/10)）。
- 沒辦法讀取 GitHub Pages 的設定頁，發佈來源是從部署紀錄與線上內容推斷的。

### ChatGPT 要接手的：[#7](https://github.com/LiaoLYLiao/tarot-images/issues/7)

1. `git clone https://github.com/LiaoLYLiao/tarot-images`，切到 `feature/claude-collab-setup`（合併後改用 `develop`）。
2. 依序讀：`AGENTS.md` → `docs/PROJECT_CONTEXT.md` → `docs/ARCHITECTURE.md` → `docs/KNOWN_ISSUES.md` → `docs/TASK_BOARD.md`。
3. `python3 -m http.server 8000`，打開 `/` 與 `/star-sea/`。
4. 跑一次 `node star-sea/tests/run.js`。
5. 在建置 PR 留言審查意見。先不要改程式。

### 注意

- **絕對不要推送到 `claude/interesting-app-ideas-8sts8w`，那會直接上線。**
- 需要企劃、手冊或商業資料時，請產品負責人私下提供，不要請對方放進 repo。
