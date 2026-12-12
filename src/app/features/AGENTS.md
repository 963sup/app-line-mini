# features

- **MUST** 同一授權範圍共用查詢入口；Key、訂閱及草稿依實際身分與資源隔離，範圍改變時釋放資源並阻止舊回應寫回；樂觀更新能回復失敗且保留較新提交。[狀態與快取](../README.md#狀態與快取管理)
- **MAY** 同一 Query 另有已掛載的資料讀取方時，次要畫面只觀察共用結果。
- **MUST** 即時集合由實際 Live Query 觀察者啟動，按 [TanStack 接線](../../../docs/development/tanstack.md#原生資料流與生命週期)維護訂閱邊界。
- **MUST** Feature 持有來源能力的呈現、互動及客戶端資料生命週期；跨能力旅程由 Workflow 組合。
