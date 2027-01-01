# 行間

[English](README.md) · [瀏覽行間](https://resources.schwannden.com/) · [打開英詩選讀](https://resources.schwannden.com/poetry/)

[![檢查與發布](https://github.com/schwannden/resources/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/schwannden/resources/actions/workflows/ci.yml)

我把想法做成互動網頁，從圖解、文章到小工具，都收在這裡。每件作品各有一個資料夾，繁體中文和英文版也都有自己的網址，可以直接分享。

[![行間，Schwannden 的網頁應用與小工具](public/og-image.png)](https://resources.schwannden.com/)

第一件作品是[英詩選讀](src/resources/poetry/)，收錄二十七首詩。讀中文譯詩時，點選畫線的詞語，就能看到對應的英文原詞與中文解說。兩個版本共用英語朗讀。切換語言後，目錄和所有作品都會沿用你的選擇。

## 在本機執行

請使用 Node.js `24.18.0` 和 npm `11.16.0`。

```sh
npm ci
npx playwright install chromium
npm run dev
```

啟動後可開啟[繁體中文目錄](http://localhost:4321/)或[英文目錄](http://localhost:4321/en/)。

## 使用品牌素材包

安裝完成後，執行 `npm run brand:kit`，再開啟 `.local/brand-kit/index.html`。離線指南收錄中英文標誌、明暗配色、字型、圖示、分享圖與使用條款。[品牌與設計指南](docs/brand.md)也說明目錄和作品的版面原則，以及如何重新產生和檢查素材。

## 把 HTML 作品放上行間

```sh
npm run new:resource -- moon-phases ./moon-phases.html
```

這個指令會把原始檔複製到 `src/resources/moon-phases/`，並建立草稿。省略檔名就能從可操作的[字數統計範例](test/fixtures/html-widget/resources/word-counter/)開始。

1. 在 `resource.yaml` 填寫兩種語言的標題與簡介。依照[多語設定說明](docs/adding-a-resource.md#translate-the-html)，讓內容與操作介面跟著網站切換語言。
2. 在本機把狀態改為 `status: published`，重新啟動 Astro，試用 `/moon-phases/` 和 `/en/moon-phases/`。
3. 執行 `npm run validate`，確認通過後送出合併請求。檢查通過並合併至 `main` 後，網站就會自動發布。

Astro 會從各作品的設定檔產生目錄、導覽、分享資訊和網站地圖。需要自訂整頁介面或分章閱讀時，可參考 [Astro 元件與沉浸式版面](docs/adding-a-resource.md#write-a-native-astro-page)。

## 專案文件

[新增作品](docs/adding-a-resource.md) · [架構](docs/architecture.md) · [開發](docs/development.md) · [測試](docs/testing.md) · [發布與復原](docs/publishing.md)

歡迎[參與開發或勘誤](CONTRIBUTING.md)。請遵守[行為準則](CODE_OF_CONDUCT.md)，資安問題請透過[私下通報管道](SECURITY.md)回報。

## 授權

可重用的程式碼與設定檔採用 [MIT 授權](LICENSE)。如需使用品牌、插圖、文字、錄音或字型，請先閱讀[內容授權](CONTENT-LICENSE.md)與[第三方授權聲明](THIRD-PARTY-NOTICES.md)。
