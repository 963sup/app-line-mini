# 應用介面 · 目標架構

以使用者任務劃分互動。頁面組裝功能，功能透過具名操作取得資料。

## 目標目錄

```text
src/app/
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

頁面與版型組合流程、功能及元件。功能可使用具名 RPC、瀏覽器安全契約與指定瀏覽器模組。業務元件依賴 shadcn，反向禁止。

## 歸屬範例

切換帳號時，查詢依新身分重新取得可見資料。快取與按鈕狀態都不能授予操作權限。

## Repository 地點選擇

[LocationPicker](features/repository/location/location-picker.tsx) 供地址選點、搜尋候選比較與圍欄預覽共用。具名搜尋沿用 Repository 查詢範圍，最多顯示五個編號候選。唯讀預覽只允許移動視角。選址模式接受 GPS、點擊或拖曳結束時的中心，後來的選擇會使先前未完成的定位與地址解析失效。

[設定表單](features/repository/location/repository-address-settings.tsx) 持有草稿。套用選點只更新草稿，儲存仍使用原治理版本。圍欄半徑以公尺為單位，四個快捷值與自訂輸入共用同一欄位。多點比較不增加持久化地點，也不變更打卡資格。
