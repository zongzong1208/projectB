# 生活帳本

以原生 HTML、CSS、JavaScript 製作的個人生活記帳應用。Google 登入使用 Firebase Authentication；Google 帳號的個人分類、消費紀錄、設定和移動路線同步至 Firestore。示範帳號資料仍保存在此瀏覽器的 `localStorage`。

## 啟動

在此資料夾執行：

```sh
python -m http.server 4173
```

瀏覽器開啟 `http://localhost:4173`。Google 登入可使用已設定的 Firebase 專案；示範帳號資料用來預覽記帳流程。瀏覽器定位只在使用者按下「尋找附近商家」或「開始 GPS 記錄」後啟動。

## Google Maps 設定

Firebase 專案為 `life-ledger-projectb-1208`。要載入地圖與 Places 搜尋，需要在 Google Cloud 專案啟用 **Maps JavaScript API** 與 **Places API (New)**，建立瀏覽器 API 金鑰，並為專案連結 Google Maps Platform 帳單帳戶。

金鑰應限制為以下 HTTP referrer，並限制只能呼叫 Maps JavaScript API 與 Places API：

- `https://zongzong1208.github.io/*`
- `http://localhost:4173/*`

將受限制的瀏覽器金鑰填入 `js/maps-config.js` 的 `GOOGLE_MAPS_API_KEY`。瀏覽器金鑰會出現在網頁中，安全性仰賴 referrer 與 API 限制；不要使用 Firebase Authentication 的 Web API key 取代 Maps 金鑰。未設定金鑰時，地圖區會顯示設定提示，附近商家與手動地圖選點不會呼叫模擬資料。

Firebase Authentication 的授權網域包含 `zongzong1208.github.io` 和 `localhost`。

## 功能

- **消費地點**：按下「尋找附近商家」時才要求一次定位權限，再以 Places 搜尋附近商家；也可用 Google Places 搜尋商家，或直接在 Google 地圖點選座標。只有使用者確認後才會連同座標保存。
- **消費地圖**：以 Google Maps 顯示已確認座標的消費標記；相同位置合併，可查看該地點的消費摘要。
- **移動記錄**：使用者手動開始後請求 GPS 權限，透過瀏覽器 Geolocation API 前景記錄位置；可查看即時路線、估算公里數並保存。切到背景時停止追蹤，回到頁面後可重新授權定位並繼續。
- **路線回顧**：可查看已保存路線的 Google 地圖軌跡；里程使用定位點間直線距離估算，不代表道路導航里程。
- **總覽與分析**：依週、月或自訂期間查看支出、分類與移動里程。
- **分類與設定**：新增、改名或封存分類；管理定位輔助選項。

## 資料分層與限制

- `js/domain.js`：資料驗證、Asia/Taipei 期間界線、分類加總、Haversine 里程與輸入格式工具。
- `js/mock-service.js`：示範帳號資料及按 Firebase UID 區隔的本機 `localStorage` 資料；舊 Google 帳號的本機資料會在第一次成功連接 Firestore 時遷移。
- `js/firebase-data.js`：使用 Firebase Web SDK 讀寫 Firestore、轉換日期，並管理路線點子集合。
- `firestore.rules`：限制 Firebase Authentication 使用者只能讀寫自己的 UID 路徑，並驗證文件欄位、型別、大小、數值範圍、更新時間和消費分類關聯。
- `firestore.indexes.json`：目前只使用單集合讀取，沒有額外複合索引需求。
- `js/maps-service.js`：Google Maps / Places 載入、商家搜尋與瀏覽器定位封裝。
- `js/maps-config.js`：Google Maps 瀏覽器 API 金鑰設定。
- `js/firebase-auth.js`、`js/firebase-config.js`：Firebase Web SDK 與 Google Authentication 設定。
- `js/app.js`：頁面、互動流程、地圖標記和 GPS 路線記錄。

Firestore Standard 資料庫建立於 Taiwan (`asia-east1`)。資料路徑為 `users/{uid}`、`users/{uid}/categories/{categoryId}`、`users/{uid}/expenses/{expenseId}`、`users/{uid}/movementSessions/{sessionId}`，路線點存於 `movementSessions/{sessionId}/points/{pointId}`。Google 登入後，前端直接讀寫 Firestore；Security Rules 以登入者 UID 限制資料路徑，並驗證每種文件的欄位與值。此架構不需要部署 Cloud Functions，可使用 Firebase Spark 方案。

部署 Firestore 規則：`firebase deploy --only firestore:rules`。若尚未部署規則，Google 登入後的讀取可受現有規則限制，直接寫入可能會被拒絕；部署前請確認 `firestore.rules` 已通過 dry run。

定位需 HTTPS 或 `localhost`，且由使用者允許瀏覽器定位權限。一般瀏覽器無法保證頁面在背景、裝置鎖屏或關閉後持續追蹤。Google Maps 服務依 Google Maps Platform 的方案與用量計費。Firestore 讀寫和資料保存量依 Firebase 方案及用量限制；目前 Firebase 專案為 Spark 免費方案。

互動頁面需透過 HTTP 開啟，不要以 `file://` 直接開啟 ES module。

