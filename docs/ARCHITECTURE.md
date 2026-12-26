# 系統架構

## 全貌

純前端的靜態網頁：HTML、CSS、JavaScript。**沒有框架、沒有建置步驟、沒有後端、沒有執行時套件。** 唯一的外部資源是 Google Fonts；連不上時用系統字。

```
tarot-images/
├─ index.html, style.css, *.js, js/, cards/, tests/   正式版
├─ star-sea/     星海版：從正式版複製後獨立發展，可單獨執行
├─ tarot-v3/     牌的原始 PNG（約 254 MB），網頁不會載入
├─ docs/         開發文件
└─ _config.yml   GitHub Pages 發佈時略過 star-sea/
```

正式版與星海版**不共用程式與圖片**，儲存鍵也分開（`starTarot.` 與 `starSea.`）。

## 部署（2026-12-26 查證）

| 項目 | 現況 |
|---|---|
| 網址 | https://liaolyliao.github.io/tarot-images/ |
| 發佈來源 | 分支 `claude/interesting-app-ideas-8sts8w`，**不是 `main`** |
| 方式 | GitHub 內建的 `pages-build-deployment`；repo 裡沒有自訂的 Actions |
| 觸發 | 推送到該分支就自動發佈 |
| 依據 | Deployments 與 Actions 最近五次的 ref 都是該分支；線上 `index.html` 與該分支逐字相同 |
| 沒能查到 | Pages 設定頁本身（工具沒有權限） |

**還有另一個發佈管道：Netlify。** 2026-12-26 確認仍在運作：

| 內容 | 狀態 |
|---|---|
| Netlify 主站 | 公開，自動從 `main` 發佈，目前是 `?v=20261223a`（和 `main` 逐檔相同）；**等於第二個公開網站** |
| PR #1 到 #5 的預覽 | 已失效（404） |
| PR #13 的預覽 | 還打得開，內容和正式版相同；commit 寫了 `[skip netlify]` 仍然更新 |
| 其他 PR 與各分支 | 沒有產生預覽或分支網站 |
| 以上全部 | 都沒有 `star-sea/` |

Netlify 不看 `_config.yml`。**含有 `star-sea/` 的分支不可以對 `main` 開 PR，也不可以合併到 `main`**，否則星海版會立刻公開（見 K-23）。

切換發佈來源與回復的步驟在 [RELEASE.md](RELEASE.md)。

`_config.yml` 讓 `star-sea/` 不發佈（線上是 404）。其他根目錄檔案，包括 README、`tests/`、`tarot-v3/`，都會跟著發佈。

星海版另外有一份「試玩版」，是打包後放在 Claude Artifact 的單一網頁，跟 GitHub Pages 無關。打包腳本目前不在 repo（見 [KNOWN_ISSUES.md](KNOWN_ISSUES.md)）。

## 載入方式

所有 `.js` 都是一般的 `<script>`，共用同一個全域範圍。**順序寫在 `index.html`，就是相依順序。** 檔案最上層用到別人的東西，那個檔案就必須先載入；函式裡面才用到的，可以後載入。

星海版的順序：

```
資料    meanings → cards → reading → live
核心    core → table → home → quick → wheel → draw → views → extras
守護者  gentle → pet-lines → pet-art → aura → rig → motion → puppet
建議    methods → ways → vow → again
冒險    clash → gift → dive
故事    story → pet-cards → memory → mood → breath → trip → night → rise
收尾    pet → main
```

正式版只有「資料」「核心」和 `main`。

## 模組相依（星海版）

| 層 | 模組 | 依賴 |
|---|---|---|
| 牌的資料 | `cards.js` | `meanings.js`（把牌義併進 `CARDS`） |
| 解讀文字 | `reading.js` | `cards.js`、`ways.js`、`again.js` |
| 共用工具 | `js/core.js` | 無（`$`、`rand`、`shuffled`、`state`、`sky`、`fx`、`sound`） |
| 儲存 | `js/views.js` 的 `store` | 瀏覽器 localStorage |
| 占卜流程 | `home → wheel → draw → table → views` | `core`、`cards`、`reading` |
| 守護者 | `js/pet.js` 的 `pet` | 幾乎所有星海版模組；是養成的中心 |
| 角色動態 | `rig.js` ← `motion.js`、`puppet.js`、`aura.js` | WebGL2；不支援時改用靜態圖 |
| 牌中冒險 | `js/dive.js` | `clash.js`（魔王）、`gift.js`（拾光）、`ways.js`、`vow.js`、`rig.js`、`pet.js` |
| 記憶與故事 | `memory`、`mood`、`trip`、`night`、`story` | `store`、`pet`、`vow`、占卜紀錄 |

影響最大的檔案：`core.js`、`views.js`、`pet.js`、`dive.js`、`style.css`、`index.html`。**同時只能有一個任務修改同一個。**

## 資料流：一次占卜

```
選情境（home）→ 選牌陣（wheel）→ 寫問題 → gentle 檢查（危險字句／同題七天內）
→ 洗牌（draw：shuffled，每張 rand() < 0.5 為逆位）→ 牌環抽牌 → 翻牌
→ reading.js 組文字 → views 顯示 → saveHistory 存紀錄
   ├─ 每日一牌：pet.earn('daily')
   └─ dive.unlock：這次是否開新關卡
→ 走進牌裡（dive）：isGift 為真 → gift（拾光）；否則 → clash（夢魘）
→ 選一個做法 → vow.take 存成約定 → 晚上六點後或隔天守護者來問
```

## 狀態

- `state`（`core.js`）：這次占卜的暫時狀態，如 `phase`、`screen`、`spread`、`picks`、`topic`。重新整理就消失。
- `pet.data`：守護者存檔。改完要存檔並重畫，用 `pet` 既有的方法，不要直接寫 localStorage。

## 儲存（localStorage）

| 鍵 | 內容 | 上限 | 寫入者 |
|---|---|---|---|
| `starSea.history` | 占卜紀錄：牌、牌陣、問題、筆記、事後回答 | 200 筆 | `views.js` |
| `starSea.pet` | 守護者：角色、名字、星星、階段、力量、心情、夜巡 | 1 份 | `pet.js` |
| `starSea.journal` | 心情日記 | 2,000 筆 | `mood.js` |
| `starSea.vows` | 約定 | 400 筆 | `vow.js` |
| `starSea.dive` | 開過的關卡與最佳紀錄 | 1 份 | `dive.js` |
| `starSea.asked` | 上次問起舊事的日期 | 1 值 | `memory.js` |
| `starSea.scene` | 上次選的情境 | 1 值 | `home.js` |
| `starTarot.history`、`starTarot.scene` | 正式版的紀錄與情境 | 200 筆／1 值 | 根目錄 |

沒有伺服器備份：清除瀏覽資料或換手機就不見。

**改存檔格式的規則：** 只加欄位、不改名、不改意義；讀取時要能接受沒有新欄位的舊存檔；測試要包含舊存檔。

## 隨機

洗牌與正逆位用 `crypto.getRandomValues`（`rand()`、Fisher–Yates 的 `shuffled()`）。`Math.random()` 只用在粒子、聲音等不影響結果的地方。
