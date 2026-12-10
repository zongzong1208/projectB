# 生活帳本前端示範版

依《個人生活地點紀錄與記帳管理系統_最終系統規格書》製作的原生 HTML、CSS、JavaScript 前端。畫面、資料規則與儲存服務分開；目前使用 `mock-service.js` 和瀏覽器 `localStorage` 模擬 Firebase Auth、Firestore、Google Places 與位置取樣，沒有外部 API 呼叫。

## 啟動

在此資料夾執行：

```sh
python -m http.server 4173
```

瀏覽器開啟 `http://localhost:4173`。登入畫面可選擇兩組示範帳號。兩個帳號的示範資料分開保存。此版本沒有連接真實 Google 帳號、Firebase、Google Maps 或 Places。

## 頁面與流程

- **總覽**：本週／本月／自訂支出摘要、分類概況、最近紀錄及移動里程。
- **消費紀錄**：依日期、分類及商家篩選；新增、編輯與確認刪除。
- **新增／編輯消費**：TWD 正整數、Asia/Taipei 時間、有效分類、最多 500 字備註；可略過地點、模擬搜尋商家或手動地圖選點。只有確認選取後才保存座標。分類建議可修改。
- **消費地圖**：套用相同週／月／自訂期間，只呈現已確認座標；地圖以本機 SVG 示意，不使用外部地圖服務。
- **支出分析**：期間總額、筆數、分類金額與占比；無地點消費仍參與分析。
- **移動記錄**：明確選擇通勤／個人移動後手動開始；只有按「加入模擬位置點」才取得示範點。可結束後檢視並保存路線，或放棄。頁面進入背景時會停止並提示中斷，不產生背景點。
- **設定與分類管理**：定位輔助開關、分類新增／改名／封存；有歷史消費的分類不能刪除。

## 資料分層

- `js/domain.js`：資料驗證、Asia/Taipei 期間界線、分類加總、Haversine 里程與輸入格式工具。
- `js/mock-service.js`：登入帳號、依 UID 隔離的示範資料、商家建議及 localStorage 儲存。
- `js/app.js`：頁面、互動流程與模擬服務呼叫。
- `styles.css`：RWD、桌面導覽、手機底部導覽及元件樣式。

後續串接 Firebase 時，以實際 Auth UID 取代示範 UID，將 `mock-service.js` 換成 Firestore repository，並以 Firebase Rules 強制資料隔離。本機示範隔離只用來測試操作流程，不是安全機制。

## 功能驗證

執行 `npm test` 跑資料規則測試。互動頁面需透過 HTTP 開啟（不要直接以 `file://` 開啟 ES module）。規格中 Firebase Rules、OAuth、跨裝置同步及正式 Maps/Places API 網域設定屬後端／部署驗收，本前端模擬版不宣稱已通過這些項目。
