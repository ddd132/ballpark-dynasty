# 1995 職棒王朝｜總經理辦公室（獨立網頁版）

純前端、零伺服器、本機離線運行的 **1995 歷史開局職棒總經理模擬遊戲**。  
從 1995 年開季接管一支球團，完整體驗 **25/26 人一軍登錄、40 人保護名單、薪資預算與仲裁、農場養成、業餘選秀與國際簽約、多人交易、規則五選秀（Rule 5）、1995–2011 Type A/B 與 2012+ 合格報價（QO）、1997 休季擴編選秀、十月季後賽逐打席戰術與隊史名人堂**。

---

## 核心特色

- **內建互動式新手引導與《總經理玩法教學中心》**：
  - 首次進入遊戲自動顯示 **「新任總經理上任清單」**，即時追蹤開季 5 大關鍵動作（查看老闆目標 → 安排先發與重點培養 → 完成 1995 年 5/15 縮編 → 推進開賽看戰報 → 看懂名詞圖解）。
  - 點擊頁首 **「玩法教學」** 可隨時切換 5 大分頁：**🚀 5 分鐘上手**、**📅 一年球季循環**、**📋 名單與合約圖解**、**🧠 攻略與卡關排解**、**📖 完整規則與聲明**。
- **100% 純本機隱私與離線體驗**：
  - 嚴格 `Content-Security-Policy`（`default-src 'none'; connect-src 'self'; img-src 'self' data:`），**零外部 API 連線、零追蹤埋點、零伺服器資料收集**。
  - 所有遊戲進度與多存檔槽位保存在玩家本機瀏覽器 IndexedDB，並支援串流壓縮匯出 `.gm` 備份檔跨裝置接續。
- **高效能逐球模擬引擎**：
  - Web Worker 背景非同步推進賽程，搭配預配置位元遮罩排陣演算法與快取最佳化。

---

## 本機開發與驗證

需要 Node.js 22+ 與 Python 3.9+：

```bash
# 啟動本機靜態伺服器（瀏覽 http://localhost:8000）
python3 -m http.server 8000 --directory public

# 一鍵同步所有靜態資產內容雜湊 (?v=)
python3 scripts/sync-asset-versions.py --apply

# 並行執行全部王朝模式回歸測試（含新手教學與零外連隱私檢查）
node scripts/run-tests.mjs
```

---

## 匿名零成本部署：GitHub Private 倉庫 ＋ Cloudflare Pages（推薦）

使用私有 GitHub 倉庫搭配 Cloudflare Pages 免費託管，訪客只會看到 `https://<你的專案名>.pages.dev`，**完全不會暴露你的 GitHub 帳號、原始碼或提交紀錄**。

### 部署步驟（約 3 分鐘）

1. **在 GitHub 建立私有倉庫（Private Repository）**
   - 登入 GitHub → 點右上角 **New repository**。
   - 倉庫名稱建議使用中性名稱（例如 `ballpark-dynasty`），**務必選擇 Private（私有）**。
   - 在本專案資料夾內推送程式碼：
     ```bash
     git remote add origin https://github.com/<你的帳號>/ballpark-dynasty.git
     git branch -M main
     git push -u origin main
     ```
2. **連接 Cloudflare Pages（免費方案即可）**
   - 登入 [Cloudflare Dashboard](https://dash.cloudflare.com/) → 左側選單 **Workers & Pages** → **Create** → **Pages** → **Connect to Git**。
   - 選擇你剛剛建立的 **Private** 倉庫 `ballpark-dynasty`。
   - 填寫建置設定（零建置架構，完全不需 npm build）：
     - **Framework preset**：`None`
     - **Build command**：*（留空）*
     - **Build output directory**：`public`
   - 點擊 **Save and Deploy**，約 20 秒後即會取得免費 HTTPS 網址（`https://ballpark-dynasty.pages.dev`，也可隨時自訂網域）。
3. **自動套用安全標頭**
   - 本專案已內建 [`public/_headers`](public/_headers)，Cloudflare Pages 部署後會自動啟用嚴格 CSP、`X-Frame-Options: DENY` 與靜態字型／資料檔快取策略。

---

## 非商業聲明與開源資料授權

- 本專案為完全免費、無廣告、非商業性質之個人棒球數據模擬與學習作品，與任何職業棒球聯盟（MLB）、球員工會（MLBPA）或個別球團無任何關聯。
- **歷史球員與守位資料**：源自 SABR [Lahman Baseball Database](https://sabr.org/lahman-database/)（[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)）與 [Chadwick Bureau Register](https://github.com/chadwickbureau/register)（ODC-By）。
- **頁首球場背景照片**：Wikimedia Commons [Dodger Stadium Field](https://commons.wikimedia.org/wiki/File:Dodger_Stadium_Field.jpg)，Jesuiseduardo 攝影（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）。
- **網頁字型**：Inter 與 Barlow Condensed（SIL Open Font License 1.1，授權全文位於 `public/assets/licenses/`）。
