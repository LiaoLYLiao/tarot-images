# 任務板

**即時狀態以 [GitHub Issues](https://github.com/LiaoLYLiao/tarot-images/issues) 與 [Pull Requests](https://github.com/LiaoLYLiao/tarot-images/pulls) 為準。** 這份只說明用法、保留起始索引，不要每次改狀態都來改它，以免兩個 AI 撞在一起。

## 一個任務要有的欄位

任務編號（Issue 編號）、名稱、負責 AI、目的、修改範圍、預計修改檔案、相依任務、驗收條件、開發分支、目前狀態。開 Issue 時照範本填。

## 標籤

| 類型 | 標籤 |
|---|---|
| 負責 | `agent:claude`、`agent:chatgpt`（各任務只掛一個） |
| 狀態 | `status:todo` → `status:in-progress` → `status:review` → 關閉；卡住時 `status:blocked` |
| 種類 | `type:feature`、`type:bug`、`type:design`、`type:documentation`、`type:research` |
| 優先 | `priority:high`、`priority:medium`、`priority:low` |

## 領取任務

1. 選一個 `status:todo` 且沒有負責標籤的 Issue。
2. 看所有 `status:in-progress` 的「預計修改檔案」，沒有重疊才領。
3. 掛上自己的標籤，改成 `status:in-progress`，留言寫分支名稱與起點 SHA。
4. 超過三天沒進展，留言說明並改成 `status:blocked` 或放回 `status:todo`。

## 容易撞在一起的檔案

`star-sea/index.html`、`star-sea/style.css`、`star-sea/js/pet.js`、`star-sea/js/dive.js`、`star-sea/js/views.js`、`star-sea/tests/run.js`

同一時間只讓一個任務修改。每個 PR 都會動到的 `?v=` 例外，衝突時用較新的值。

## 建議分工（產品負責人可隨時調整）

用**檔案範圍**分，不用能力分：

| 範圍 | 檔案 |
|---|---|
| 塔羅內容與解讀 | `meanings`、`reading`、`ways`、`methods`、`again` |
| 占卜流程與結果畫面 | `home`、`wheel`、`draw`、`table`、`views`、`extras` |
| 守護者與動態 | `pet`、`rig`、`motion`、`puppet`、`aura`、`rise` |
| 冒險 | `dive`、`clash`、`gift` |
| 陪伴與故事 | `mood`、`breath`、`memory`、`trip`、`night`、`story`、`vow` |

一個 AI 一次領一個範圍，另一個 AI 負責審查。

## 起始任務

建立時的快照，之後的狀態看 Issues。

| 編號 | 名稱 | 建立時的負責 AI |
|---|---|---|
| [#6](https://github.com/LiaoLYLiao/tarot-images/issues/6) | 建立 Claude 與 ChatGPT 共同開發環境 | claude |
| [#7](https://github.com/LiaoLYLiao/tarot-images/issues/7) | ChatGPT 首次接手：讀文件並審查建置 PR | chatgpt |
| [#8](https://github.com/LiaoLYLiao/tarot-images/issues/8) | 發佈來源從舊開發分支改成 main | 未指派 |
| [#9](https://github.com/LiaoLYLiao/tarot-images/issues/9) | 對 develop 的 PR 自動跑測試 | 未指派 |
| [#10](https://github.com/LiaoLYLiao/tarot-images/issues/10) | 把試玩版打包腳本放進 repo | claude |
| [#11](https://github.com/LiaoLYLiao/tarot-images/issues/11) | 在真的 iPhone 與 LINE 走完整流程 | 未指派 |
