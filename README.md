# 福波 FU-WAVE｜賽博求籤

純靜態網站，沒有 build 步驟、沒有後端。把這個資料夾整包推上 GitHub，開 GitHub Pages 就能上線。

## 檔案

| 檔案 | 內容 |
| --- | --- |
| `index.html` | 頁面、樣式、籤詩與經文資料 |
| `gate.js` | 入口（兩扇門、煙與光、轉場） |
| `app.js` | 求籤／抽卡流程、卡片繪製、複製與下載 |
| `engine.js` | 3D 場景引擎 |
| `three.bundle.js` `meshopt.js` | three.js 與模型解壓縮 |
| `temple3d.js` `church3d.js` `models.js` | 宮廟、教堂、籤筒與筊的 3D 模型 |
| `ms.js` | 卡片轉圖片（modern-screenshot 4.7） |
| `gl/*.webp` | 入口門內的場景圖層 |
| `og.jpg` `favicon.svg` | 分享縮圖、網站圖示 |
| `CNAME` | 自訂網域，目前是 `fuwave.ryanhsieh.xyz` |
| `.nojekyll` | 讓 GitHub Pages 原樣提供檔案 |

## 上線步驟

1. 在 GitHub 開一個新 repo（例如 `fu-wave`），把這個資料夾裡的全部檔案推到 `main` 分支的根目錄。
2. Repo → **Settings → Pages**：Source 選 **Deploy from a branch**，Branch 選 `main`、資料夾 `/ (root)`，存檔。
3. 到 ryanhsieh.xyz 的 DNS 管理處（網域註冊商，或你把 DNS 託管的地方）新增一筆紀錄：
   - 類型 `CNAME`
   - 名稱 `fuwave`
   - 值 `你的GitHub帳號.github.io`
4. 回到 **Settings → Pages**，Custom domain 應該已讀到 `fuwave.ryanhsieh.xyz`。等 DNS 生效（幾分鐘到幾小時）後勾選 **Enforce HTTPS**。

想換子網域名稱：改 `CNAME` 檔的內容、DNS 紀錄的名稱，以及 `index.html` 裡 `canonical` 和 `og:` 開頭的網址。

## 本機預覽

模組腳本不能用 `file://` 開，需要一個本機伺服器：

```
python3 -m http.server 8000
```

然後打開 http://localhost:8000 。

## 網址參數

- `?scene=temple`、`?scene=church`：略過入口，直接進場景。
- `?q=0|1|2`：強制畫質等級（0 最省電）。不加時會依裝置自動選，掉格時自動降級。

## 外部資源

- 字型：Google Fonts（Noto Serif TC、Noto Sans TC、Archivo）。
- 其餘檔案都在本 repo 內，不依賴其他 CDN。
