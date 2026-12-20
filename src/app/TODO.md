# app · 架構待辦

## 文件缺口 · 收窄頁面與版型的 RPC 權限

[目標架構](ARCHITECTURE.md) 將具名 RPC 列在功能層，但沒有列出父路由 Loader 例外。[Project](layouts/project/project-main.route.tsx) 與 [Repository](layouts/repository/repository-main.route.tsx) 的 Loader 都直接讀取公開容器摘要。

- [ ] 在依賴說明中分開列出 Feature 與 Loader。保留兩個具名唯讀入口，避免把例外擴大到任意查詢或寫入。

**驗收方式**　兩個既有摘要讀取可通過依賴檢查。新增 Layout 直接呼叫寫入 RPC 的反例應遭拒絕。

## Repository 地點選擇

- [x] 共用地址與圍欄預覽，提供 GPS 精度、搜尋結果同圖比較、拖曳與點擊選點。
- [x] 驗證定位回應競態、取消草稿及 50、100、200、500 公尺和自訂半徑預覽。
- [ ] 在實機 LINE WebView 以正式授權網域確認定位提示、觸控拖曳及 Google 地圖圖磚。

## Repository 多地點

- [x] 驗證新增、移除、各地點半徑、附近搜尋失敗及舊回應隔離。

## 組織地圖

- [x] 以 Chromium 驗證切換不重查、拖曳以外的鍵盤旋轉、群聚、篩選、GPS 起點、撤權與窄螢幕。
