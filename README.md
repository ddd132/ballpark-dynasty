# 職棒王朝（1995–2026）｜總經理辦公室

純前端、零伺服器、本機離線運行的 **1995–2026 歷史自選開局職棒總經理模擬遊戲**。  
自由選擇 **1995 至 2026 年任一歷史球季**接管球團，完整體驗 **25/26 人一軍登錄、40 人保護名單、薪資預算與仲裁、農場養成、業餘選秀與國際簽約、多人交易、規則五選秀（Rule 5）、1995–2011 Type A/B 與 2012–2026 真實 MLB 合格報價（QO）三級制、1997 休季擴編選秀、十月季後賽逐打席戰術、2026 王朝完結總評與隊史名人堂**。

---

## 核心特色

- **自由選擇 1995–2026 任意開局年份**：
  - 內建 32 個歷史開局球季（1995–1997 為 28 隊，1998–2026 為 30 隊；自動套用各時代隊名、分區編制、賽季長度、名單上限與 CBA 規則）。
  - 2026 球季採用最新 40 人與小聯盟附屬名單；打完 2026 年世界大賽並結算後，將呈現專屬的 **王朝完結總評**。
- **100% 還原真實 MLB 合格報價（QO）勞資協議規則**：
  - **1995–2011**：Elias Type A / Type B 仲裁補償制。
  - **2012–2016**：初代 QO（原隊獲首輪補償籤；簽約隊前 10 順位受保護，否則失首輪）。
  - **2017–2026 三級球團制**：依球團等級區分 **營收分潤受領球團**（原隊依合約總額 `$50M` 門檻獲首輪 CB-A 或次輪 CB-B 補償籤；簽約失第 3 輪、不扣國際額度）、**一般球團**（原隊獲次輪補償籤；簽約失第 2 輪＋`$50 萬`國際額度）、**豪華稅超線球團 CBT**（原隊獲第 4 輪補償籤；簽約失第 2 與第 5 輪＋`$100 萬`國際額度），簽約方首輪永久保護且每人終身限收一次 QO。
- **內建互動式新手引導與《總經理玩法教學中心》**：
  - 首次進入遊戲自動顯示 **「新任總經理上任清單」**，點擊頁首 **「玩法教學」** 隨時開啟 5 大教學分頁。
- **100% 純本機隱私與零外連架構**：
  - 嚴格 `Content-Security-Policy`（`default-src 'none'; connect-src 'self'; img-src 'self' data:`），無官方隊徽圖片、無外部 API、無追蹤埋點。
  - 所有進度保存於玩家本機瀏覽器 IndexedDB，並支援串流匯出 `.gm` 存檔備份。

---

## 本機開發與驗證

需要 Node.js 22+ 與 Python 3.9+：

```bash
# 啟動本機靜態伺服器（瀏覽 http://localhost:8000）
python3 -m http.server 8000 --directory docs

# 一鍵同步所有靜態資產內容雜湊 (?v=)
python3 scripts/sync-asset-versions.py --apply

# 並行執行全部王朝模式回歸測試
node scripts/run-tests.mjs
```

---

## 透過 GitHub Pages 一鍵發布

本專案所有靜態檔案已直接整理於 [`docs/`](docs/) 資料夾（含 `docs/.nojekyll`），不需任何建置步驟：

1. 開啟 GitHub 倉庫頁面 → **Settings** → **Pages**。
2. 在 **Build and deployment** 選擇：
   - **Source**：`Deploy from a branch`
   - **Branch**：`main` ／ 資料夾 `/docs`
3. 點擊 **Save**，約 1 分鐘後即可透過 `https://<你的帳號>.github.io/ballpark-dynasty/` 遊玩（免費方案需將倉庫設為 Public）。

---

## 非商業聲明與開源資料授權

- 本專案為完全免費、無廣告、非商業性質之個人棒球數據模擬與學習作品，與任何職業棒球聯盟（MLB）、球員工會（MLBPA）或個別球團皆無任何關聯。
- **歷史球員與守位資料**：源自 SABR [Lahman Baseball Database](https://sabr.org/lahman-database/)（[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)）與 [Chadwick Bureau Register](https://github.com/chadwickbureau/register)（ODC-By）。
- **頁首球場背景照片**：Wikimedia Commons [Dodger Stadium Field](https://commons.wikimedia.org/wiki/File:Dodger_Stadium_Field.jpg)，Jesuiseduardo 攝影（[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)）。
- **網頁字型**：Inter 與 Barlow Condensed（SIL Open Font License 1.1，授權全文位於 `docs/assets/licenses/`）。
