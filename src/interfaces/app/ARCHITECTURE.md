# 應用介面 · 目標架構

以使用者任務劃分互動。頁面組裝功能，功能透過具名操作取得資料。

## 目標目錄

```text
src/interfaces/app/
├── layouts/  共用外框與巢狀路由
├── pages/  頁面路由與畫面組裝
├── features/  按業務能力隔離查詢、操作與互動
├── workflows/  跨功能的多步驟互動
├── widgets/  可重用的畫面區塊
├── query/  客戶端查詢生命週期與快取範圍
├── feedback/  錯誤、進度與操作回饋
├── i18n/  語系與文案
└── styles/  全域樣式與設計變數
```

## 依賴邊界

頁面與版型組合流程、功能及元件。功能可使用具名 RPC、瀏覽器安全契約與指定瀏覽器模組。既有 Security Rules 開放的直接讀寫由來源 Context 的 Browser Persistence Adapter 接線，Features 不直接使用 Firestore SDK。業務元件依賴 shadcn，反向禁止。

## 歸屬範例

切換帳號時，查詢依新身分重新取得可見資料。快取與按鈕狀態都不能授予操作權限。

## Repository 地點選擇

[LocationPicker](features/repository/location/repository-location-picker.view.tsx) 供地址選點、搜尋候選比較與圍欄預覽共用。具名搜尋沿用 Repository 查詢範圍，最多顯示五個編號候選。唯讀預覽只允許移動視角。選址模式接受 GPS、點擊或拖曳結束時的中心，後來的選擇會使先前未完成的定位與地址解析失效。

[設定表單](features/repository/location/repository-address-settings.view.tsx) 持有草稿。套用選點只更新草稿，儲存仍使用原治理版本。圍欄半徑以公尺為單位，四個快捷值與自訂輸入共用同一欄位。搜尋候選與已儲存地點分開。只有逐筆確認並儲存的設定才影響打卡。

## Repository 多地點

地址設定可新增、編輯或確認移除附加地點。移除前先關閉該地點的限制。圍欄設定逐點調整，總覽用編號對照各圓。使用者主動搜尋時，以目前選點為中心查詢一公里內最多十筆地標。位置改變後忽略過期回應。選取地標後仍須套用並儲存。

## 組織地圖

[組織地圖](features/repository/location/repository-organization-map.view.tsx) 按登入者和組織隔離查詢。重新驗證或失敗時隱藏前次資料。只把具備合法座標的已授權地點交給兩個渲染器，依名稱、半徑上限與圍欄狀態篩選後再群聚。距離起點可選已授權地點或主動取得的裝置位置，GPS 留在目前畫面，不送至地點 RPC。距離以公里表示，使用球面直線距離。

[地球](features/repository/location/repository-organization-globe.view.tsx) 以 D3 正射投影在 SVG 呈現球面，載入 world-atlas 的 Natural Earth 陸地資料。只繪製面向鏡頭的標記。拖曳、方向鍵、縮放及旋轉改變視角。兩個視圖均以三維單位球格網分組，群聚或同座標地點可透過清單逐筆選取。
