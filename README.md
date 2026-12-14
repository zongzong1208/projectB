# 生活帳本

以原生 HTML、CSS、JavaScript 製作的個人生活記帳應用。Google 登入使用 Firebase Authentication；Google 帳號的個人分類、消費紀錄、設定和移動路線同步至 Firestore。示範帳號資料仍保存在此瀏覽器的 `localStorage`。

## 啟動

在此資料夾執行：

```sh
python -m http.server 4173
```

瀏覽器開啟 `http://localhost:4173`。Google 登入可使用已設定的 Firebase 專案；示範帳號資料用來預覽記帳流程。瀏覽器定位只在使用者按下「尋找附近地點」或「開始 GPS 記錄」後啟動。

## 地圖與地點搜尋

- 地圖使用 Leaflet.js 和 OpenStreetMap 圖磚，不呼叫 Google Maps JavaScript API 或需要 API Key 的地圖服務。
- 目前位置及 GPS 軌跡由瀏覽器原生 `navigator.geolocation` 提供；定位只在使用者操作後啟動，網站需使用 HTTPS 或 `localhost`。
- 地點搜尋使用 OpenStreetMap Nominatim 和 Overpass 公共服務，無需 API Key 或綁定信用卡；搜尋結果可能不完整，公共服務會依使用政策限制頻率。
- 地圖上會顯示 OpenStreetMap attribution。各地點標記彈窗、地點卡片和已選地點卡片都有「在 Google 地圖中開啟」外部連結；它只開啟 Google Maps URL，不使用 Google Maps API。
- OpenStreetMap 公共圖磚服務有合理使用政策，不提供無限流量或服務可用性保證；大量或商業流量應改用自架圖磚或符合政策的供應商。

Firebase Authentication 的授權網域包含 `zongzong1208.github.io` 和 `localhost`。

## 功能

- **消費地點**：可使用目前位置搜尋附近 OSM 地點、以 Nominatim 搜尋商家或地址，或在 Leaflet 地圖上選點。選取或確認後才會保存座標。
- **消費地圖**：以 Leaflet 和 OpenStreetMap 顯示已確認座標的消費標記；相同位置合併，可查看消費摘要與 Google 地圖外連。
- **移動記錄**：使用者手動開始後請求 GPS 權限，透過瀏覽器 Geolocation API 前景記錄位置；可查看即時路線、估算公里數並保存。切到背景時停止追蹤，回到頁面後可重新授權定位並繼續。
- **路線回顧**：以 Leaflet 顯示已保存路線；起點及終點可開啟 Google 地圖查看。里程使用定位點間直線距離估算，不代表道路導航里程。
- **總覽與分析**：依週、月或自訂期間查看支出、分類與移動里程。
- **分類與設定**：新增、改名或封存分類；管理定位輔助選項。

## 資料分層與限制

- `js/domain.js`：資料驗證、Asia/Taipei 期間界線、分類加總、Haversine 里程與輸入格式工具。
- `js/mock-service.js`：示範帳號資料及按 Firebase UID 區隔的本機 `localStorage` 資料；舊 Google 帳號的本機資料會在第一次成功連接 Firestore 時遷移。
- `js/firebase-data.js`：使用 Firebase Web SDK 讀寫 Firestore、轉換日期，並管理路線點子集合。
- `firestore.rules`：限制 Firebase Authentication 使用者只能讀寫自己的 UID 路徑，並驗證文件欄位、型別、大小、數值範圍、更新時間和消費分類關聯。
- `firestore.indexes.json`：目前只使用單集合讀取，沒有額外複合索引需求。
- `js/maps-service.js`：原生瀏覽器定位，以及 Leaflet 載入、Nominatim 搜尋、Overpass 附近地點搜尋和 Google Maps 外部連結。
- `js/firebase-auth.js`、`js/firebase-config.js`：Firebase Web SDK 與 Google Authentication 設定。
- `js/app.js`：頁面、互動流程、地圖標記和 GPS 路線記錄。

Firestore Standard 資料庫建立於 Taiwan (`asia-east1`)。資料路徑為 `users/{uid}`、`users/{uid}/categories/{categoryId}`、`users/{uid}/expenses/{expenseId}`、`users/{uid}/movementSessions/{sessionId}`，路線點存於 `movementSessions/{sessionId}/points/{pointId}`。Google 登入後，前端直接讀寫 Firestore；Security Rules 以登入者 UID 限制資料路徑，並驗證每種文件的欄位與值。此架構不需要部署 Cloud Functions，可使用 Firebase Spark 方案。

部署 Firestore 規則：`firebase deploy --only firestore:rules`。定位需使用 HTTPS 或 `localhost`，並由使用者允許瀏覽器定位權限。一般瀏覽器無法保證頁面在背景、裝置鎖屏或關閉後持續追蹤。Firestore 讀寫和資料保存量依 Firebase 免費方案及用量限制。

互動頁面需透過 HTTP 開啟，不要以 `file://` 直接開啟 ES module。

