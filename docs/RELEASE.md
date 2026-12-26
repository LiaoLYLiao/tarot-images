# 發佈、切換來源與回復

**這裡的每一步都要產品負責人同意才能做。** 緊急修正的規則在 [AGENTS.md](../AGENTS.md)。

## 現況（2026-12-26）

- 網址：https://liaolyliao.github.io/tarot-images/
- 發佈來源：`claude/interesting-app-ideas-8sts8w` 的根目錄，commit `6516a54`，`?v=20261226a`
- 推送到發佈來源的分支就會上線

## 把發佈來源改成 main

### 切換前

- [x] [#15](https://github.com/LiaoLYLiao/tarot-images/pull/15) 已上線，同一個修正已搬進 `main` 的同步 PR（#13）
- [ ] Netlify 已停止自動發佈
- [ ] `main` 的同步 PR 已由另一個 AI 審查，並由產品負責人合併
- [ ] 用 AGENTS.md「緊急修正」第一步的指令比對，`main` 和發佈分支**沒有**差異
- [ ] `main` 裡沒有 `star-sea/`：`git ls-tree origin/main star-sea` 沒有輸出
- [ ] 已把 `main` 併回 `develop` 一次（內容不變，只接上歷史）
- [ ] 正式版測試全部通過
- [ ] 記下目前的來源分支與 SHA，回復時要用
- [ ] 沒有進行中的 hotfix

### 切換（由產品負責人操作）

1. 打開 repo 的 **Settings → Pages**。
2. **Build and deployment** 的 Source 維持 **Deploy from a branch**。
3. Branch 從 `claude/interesting-app-ideas-8sts8w` 改成 **`main`**，資料夾維持 **/(root)**，按 **Save**。
4. 到 **Actions** 等 `pages build and deployment` 出現綠色勾勾。

不要按 Unpublish site，不要改 repo 名稱或可見性，這些會影響網址。

### 切換後

- [ ] 正式網址打得開，`?v=` 和切換前相同
- [ ] 抽一次每日一牌與一次牌陣
- [ ] 原本的占卜紀錄還在（網址沒變，紀錄就不會消失）
- [ ] `/star-sea/` 仍然打不開
- [ ] 最新一筆部署的分支是 `main`
- [ ] 更新 ARCHITECTURE、KNOWN_ISSUES、AGENTS 的階段說明

舊的發佈分支先保留至少兩週，不刪除、不推送。

## 回復

| 狀況 | 做法 |
|---|---|
| 切換後網站壞掉或內容不對 | Settings → Pages，把 Branch 改回 `claude/interesting-app-ideas-8sts8w`、/(root)，Save。內容回到切換前 |
| 部署失敗（紅色叉叉） | 網站通常仍是上一次成功的版本。先看 Actions 的錯誤；查不出來就改回舊分支 |
| 合併到 `main` 的內容有問題 | 用 `git revert` 開還原 PR，產品負責人同意後合併；不用強制推送 |
| 手機還看到舊畫面 | 先等幾分鐘再重新整理，檢查 `?v=`；不要急著回復 |

`main` 同步線上版本身，在發佈來源切換前**不會影響正式網址**，可以隨時還原。但 Netlify 會自動把 `main` 發佈到它的網址。

## 分享圖隱私修正（#14）的合併進度

| 步驟 | 狀態 |
|---|---|
| 1. #15 上線 | ✓ 2026-12-26，發佈 commit `6516a54`，`?v=20261226a` |
| 2. 同一個修正搬進 #13，和線上逐檔相同 | ✓ `239bcf9`，176 個檔案相同 |
| 3. `develop` 合併 #16、#17、#12 | ✓ 兩個版本回歸全部通過 |
| 4. 合併 #13 到 `main` | **等 Netlify 處理完**，再由產品負責人同意 |
| 5. `main` 併回 `develop`，兩邊各跑一次 `share` | 等第 4 步 |
