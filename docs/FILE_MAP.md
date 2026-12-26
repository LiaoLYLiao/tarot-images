# 檔案地圖

相依關係的總覽在 [ARCHITECTURE.md](ARCHITECTURE.md)；這裡回答「要改這個，去哪個檔案」。

## 根目錄

| 檔案 | 用途 |
|---|---|
| `index.html`、`style.css` | 正式版的頁面與樣式 |
| `meanings.js`、`cards.js`、`reading.js`、`live.js`、`js/` | 正式版程式（用途同星海版的同名檔） |
| `cards/`、`cards/thumb/` | 網頁用的牌圖（大圖與小圖），由 `tarot-v3/` 縮小 |
| `tests/run.js` | 正式版自動測試 |
| `live-preview.html` | 牌面動態的預覽頁，只供開發看 |
| `background.JPG` | 早期素材，目前程式沒有使用 |
| `tarot-v3/` | 78 張牌面與 6 款牌背的原始 PNG、`manifest.json`（牌 ID、SHA256、審查狀態） |
| `_config.yml` | GitHub Pages 設定。**改它等於改部署，要先經同意** |

## 兩份程式

星海版是正式版的複製，之後各自修改。2026-12-26 的比對：

| 關係 | 檔案 |
|---|---|
| 完全相同 | `live.js`、`js/table.js`、`js/quick.js`、`js/wheel.js`、`js/draw.js`、`cards/` |
| 小差異 | `cards.js`、`js/core.js`、`js/home.js`、`js/main.js` |
| 差異大 | `meanings.js`、`reading.js`、`style.css`、`js/views.js`、`js/extras.js`、`index.html` |
| 只有星海版有 | 下表標「星海」的檔案 |

修共同功能的錯誤時，兩邊都要看。

## 星海版 `star-sea/`

### 內容（改文字通常只動這些）

| 檔案 | 內容 | 被誰使用 |
|---|---|---|
| `meanings.js` | 78 張牌：正逆位牌義、感情、事業學業、自我成長 | `cards.js` |
| `cards.js` | 牌名、元素、關鍵字、牌陣 `SPREADS`、各情境的牌陣 `TOPIC_SPREADS` | 幾乎全部 |
| `reading.js` | 把牌組成解讀：總結、故事、隨手一抽結論、`flowOf` 走勢、給 AI 的提問 `aiPrompt` | `views`、`quick`、`extras`、`gift` |
| `ways.js`（星海） | 每張牌正逆位各一句「看見」與三種做法 | `dive`、`views`、`trip` |
| `methods.js`（星海） | 做法背後的 45 種方法：為什麼、怎麼做、卡住時 | `vow`、`pet` |
| `js/again.js`（星海） | 同一張牌再次出現時說的話 | `reading`、`views` |
| `js/pet-lines.js`（星海） | 六位守護者的名字、階段名稱、台詞 | `pet`、`story` |
| `js/pet-cards.js`（星海） | 守護者陪看牌的話與日記口氣 | `memory` |
| `js/story.js`（星海） | 序章、相遇、七章共同故事與六份個人故事、場景動畫 | `pet` |
| `js/night.js`（星海） | 22 段夜裡出巡的故事 | `pet` |
| `js/trip.js`（星海） | 把一週的牌串成「你的旅程」 | `pet` |

### 流程與畫面

| 檔案 | 用途 | 依賴重點 |
|---|---|---|
| `index.html`、`style.css` | 所有畫面的骨架與樣式；共用規範在 `style.css` 最後的「全站共用的樣子」 | |
| `js/core.js` | 工具、隨機、狀態、星空、粒子、聲音 | 無 |
| `js/table.js` | 牌桌版面與牌的建立 | `core`、`cards` |
| `js/home.js` | 起始頁、情境軌道、每日一牌與隨手一抽入口 | `wheel`、`quick` |
| `js/wheel.js` | 牌陣輪盤 | `cards`、`draw` |
| `js/draw.js` | 洗牌、牌環、抽牌、翻牌 | `core`、`table`、`views` |
| `js/quick.js` | 隨手一抽 | `reading` |
| `js/views.js` | 單張牌、完整解讀、紀錄；`store` 儲存工具 | `reading`、`pet`、`dive` |
| `js/extras.js` | 日曆、分享圖、牌卡畫廊、問 AI、清除全部紀錄 | `views` |
| `js/main.js` | 按鈕事件與初始化，最後載入 | 全部 |
| `live.js` | 牌面動態 | `draw` |
| `js/gentle.js`（星海） | 危險字句時給求助專線；同題七天內提醒 | `views` |

### 守護者與冒險（全部只有星海版）

| 檔案 | 用途 |
|---|---|
| `js/pet.js` | 養成中心：星星、階段、灌注力量、房間、邀請守護者。**節奏數值在最上面** |
| `js/pet-art.js`、`pets/` | 插畫與檔名規則 `角色-階段[-表情].webp`；魔王是 `boss-牌名[-r].webp` |
| `js/rig.js` | 讓插畫輕輕動起來；換圖時要填 `RIG_INFO`、`PINS`、`BOSS_INFO` |
| `js/motion.js` | 每種角色的動作與眨眼位置 `EYES` |
| `js/puppet.js` | 拆層的紙偶動作，目前只有鯊鯊第一階 |
| `js/aura.js` | 身形大小與每階光效 |
| `js/rise.js` | 升階演出 |
| `js/dive.js` | 牌中冒險的規則與操作；手感數值在最上面的 `DIVE` |
| `js/clash.js` | 魔王的招式與場景 |
| `js/gift.js` | 拾光關卡；`isGift` 決定哪些牌走這裡 |
| `js/vow.js` | 煩惱選項、約定、30 天回顧 |
| `js/memory.js` | 陪看牌、問起舊事、日記、每月星座 |
| `js/mood.js` | 心情日記與回顧 |
| `js/breath.js` | 一起呼吸 |

### 工具與測試

| 檔案 | 用途 |
|---|---|
| `tests/run.js` | 星海版自動測試 |
| `tools/close-eyes.py` | 產生閉眼圖 |
| `tools/one-tail.py`、`tools/cut-shark-1.py` | 修圖與拆層的一次性腳本；後者寫死了路徑 |
| `tools/3d/` | 3D 試作，已決定不採用，只留紀錄 |
