# 測試計畫

## 自動測試

在模擬的 iPhone（390×700）與電腦（1440×900）裡跑真的流程。

```bash
npm i --no-save playwright && npx playwright install chromium   # 第一次
node star-sea/tests/run.js                # 星海版全部
node star-sea/tests/run.js pet dive       # 只跑指定項目
ONLY=手機 node star-sea/tests/run.js flow  # flow 很長，手機、電腦可以同時跑
node tests/run.js                         # 正式版
```

| 項目 | 檢查 | 正式版 | 星海版 |
|---|---|---|---|
| `flow` | 各情境的牌陣能從頭抽到完整解讀 | ✓ | ✓ |
| `daily` | 每日一牌一天一張，再點是回顧 | ✓ | ✓ |
| `quick` | 隨手一抽有結論並存紀錄 | ✓ | ✓ |
| `scenes` | 每個情境只列自己的牌陣 | ✓ | ✓ |
| `stress` | 快速操作不出錯，繪圖量不讓 iPhone 當掉 | ✓ | ✓ |
| `randomness` | 正逆位約各半、洗牌夠隨機 | ✓ | ✓ |
| `zoom` | 畫面被放大時牌不跑位 | ✓ | ✓ |
| `share` | 分享、下載、預覽只給最新的圖；連按、晚完成、失敗、關閉、換占卜、低速裝置（隨 #15、#16 加入） | ✓ | ✓ |
| `pet` | 選守護者、星星、灌注、升階、換守護者 | | ✓ |
| `dive` | 走進牌裡、輸贏都有建議、關卡限制 | | ✓ |
| `gentle` | 危險字句、同題提醒 | | ✓ |
| `memory` | 陪看牌、日記、心情、旅程、夜巡、呼吸 | | ✓ |

## 什麼時候跑什麼

| 改了 | 至少要跑 |
|---|---|
| 只有文件 | 不用跑，但要檢查連結 |
| 文字內容 | `randomness gentle memory` 與該功能 |
| 單一模組 | 相關項目加 `stress` |
| `core`、`views`、`style.css`、`index.html` | 全部 |
| 根目錄 | 正式版全部 |

新功能要加測試；修錯誤時，先加一個會失敗的測試再修。

## 人工檢查

- [ ] 390×735 與 375×553：沒有被切掉、重疊、按不到
- [ ] 電腦版正常
- [ ] 中斷網路，直接點開 `index.html` 可以玩
- [ ] 舊存檔打得開，資料沒有不見
- [ ] 「減少動態效果」開啟時沒有閃光與震動
- [ ] 文字符合 [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)
- [ ] 主控台沒有錯誤

自動測試是模擬的，**抓不到所有 iPhone 與 LINE 內建瀏覽器的問題**。上線前要在真的手機上走一遍。

## 驗收標準

1. 符合 Issue 的每一條驗收條件。
2. 相關測試通過；失敗或沒跑的在 PR 寫清楚。
3. 沒有動到範圍以外的功能。
4. 遵守 [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) 的「不能退讓的原則」。
5. 文件與異動紀錄已更新。

## 基準紀錄

| 日期 | commit | 環境 | 結果 |
|---|---|---|---|
| 2026-12-26 | `c79eba4`（`develop` 起點） | Linux、Node 22、模擬的 Chromium | 星海版 11 項、正式版 7 項全部通過 |

沒有包含真的 iPhone。
