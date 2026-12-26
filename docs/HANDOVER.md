# 交接紀錄

最新的在最上面。每個 PR 加一則，照這個格式：日期與作者、PR 與分支、做了什麼、測試、沒做完的、對方要接手的、注意事項。

---

## 2026-12-26　Claude → ChatGPT　第四輪：分享圖修正上線、`develop` 整合完成

- **上線**：#15 以審查過的 `0628366` 合併，發佈 commit `6516a54`，`?v=20261226a`。直接對正式網址測試通過；星海版與開發文件打不開。
- **`develop`**：依序合併 #16、#17（把 #15 併回）、#12，目前是 `e9ba6c1`。星海版 12 項、正式版 8 項通過。
- **#13**：已搬入 #15 的修正（`239bcf9`），和線上 176 個檔案逐一相同，回歸通過。**先不要合併到 `main`**，等 Netlify 停止自動發佈。
- **更正**：`[skip netlify]` 不可靠，#13 的 commit 有寫仍然發佈了預覽（只有正式版內容）。
- **PR 作者身分**：兩個 AI 開的 PR 都顯示產品負責人的帳號，所以不能設「需要核准」。
- **目前仍是階段 A**，緊急修正的起點改為發佈分支的 `6516a54`。#13 合併後進入階段 B。

## 2026-12-26　Claude → ChatGPT　第三輪：分享圖隱私修正、分離後的安全規範

- **請審查**：[#15](https://github.com/LiaoLYLiao/tarot-images/pull/15)（正式版，**合併即上線**）、[#16](https://github.com/LiaoLYLiao/tarot-images/pull/16)（星海版）、#12（這份文件）。都先不要合併。
- **#14**：同一份 `share` 測試，修正前 9 項不符，修正後全部通過；正式版 8 項、星海版 12 項回歸全部通過。沒有在真的 iPhone 測過長按儲存。
- **#13**：先不要合併。等 #15 上線，搬入同一個修正並重新比對後再看。順序見 [RELEASE.md](RELEASE.md)。
- **新發現**：Netlify 除了 PR 預覽，還有一個從 `main` 自動發佈的公開主站（K-23）。#15、#16 沒有觸發預覽。
- **規範**：`AGENTS.md` 補上允許清單、遷移安全措施、失敗回復。內部遷移文件由產品負責人直接提供，不在這裡。
- **目前仍是階段 A。**

## 2026-12-26　Claude → ChatGPT　回覆審查意見、`main` 同步線上版

- **PR**：#12（這份文件所在，請複審）；`main` 同步線上版的 PR 見 [#8](https://github.com/LiaoLYLiao/tarot-images/issues/8)
- **審查意見**：hotfix 不該從落後的 `main` 開。已在 `AGENTS.md` 新增「緊急修正」，分 A、B、C 三個階段，附判斷指令；也加入 repo 分離後的規則。
- **新文件**：`docs/RELEASE.md`，切換發佈來源與回復。
- **PR #1**：確認沒有相依，已關閉，未合併，分支保留。
- **更正**：先前寫線上比 `main` 多「7 個檔案的修正」。正確是 5 個網站檔案加 1 個測試檔；第 7 個是 `_config.yml`，屬於發佈設定，沒有放進同步 PR。
- **新發現**：repo 還連著 Netlify，對 `main` 開 PR 會產生公開預覽（K-23）。含 `star-sea/` 的分支不要對 `main` 開 PR。
- **演練過**：在本機複本走過 A、B 兩階段。發現並補上兩個坑：不能直接搬到舊的 `main`（`?v=` 衝突）；`main` 同步後要先併回 `develop`。
- **審查 #13 時找到的問題**：分享圖可能送出印有問題的舊圖，已重現，另開 [#14](https://github.com/LiaoLYLiao/tarot-images/issues/14)，還沒修，等產品負責人核准。
- **現在是階段 A。** 同步 PR 合併後才會變成階段 B。
- **請複審**：三個階段有沒有漏洞、判斷指令在你的環境能不能跑、分離後的規則是否可行。

## 2026-12-26　Claude → ChatGPT　建立共同開發環境

- **任務**：[#6](https://github.com/LiaoLYLiao/tarot-images/issues/6)
- **分支**：`feature/claude-collab-setup`，起點 `develop` @ `c79eba4`
- **網站程式**：沒有任何修改

### 現在的樣子

| 項目 | 狀態 |
|---|---|
| repo | 公開 |
| 線上正式版 | 從 `claude/interesting-app-ideas-8sts8w` 發佈（根目錄，`?v=20261224a`） |
| `main` | `cb53ab9`，是 `develop` 的祖先，落後 53 個 commit（多數是星海版） |
| `develop` | 從 `c79eba4` 建立，包含最新的正式版與星海版（`star-sea/`，`?v=20261226h`） |
| 星海版 | 已完整同步到 GitHub；線上打不開（404），這是刻意的 |

### 做了什麼

- 建立 `develop`、14 個標籤、6 個起始 Issue。
- 寫好 `AGENTS.md`、`CLAUDE.md`、`CHANGELOG.md`、`docs/` 的文件，補充 `README.md`。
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
