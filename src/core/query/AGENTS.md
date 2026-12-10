# query

- **Responsibility**　表達讀取需求（預留）。
- **Ownership**　投影、可見性與排序歸來源 Context。
- **Boundary**　查詢不改變業務狀態。
- **Dependencies**　不要求搭配 Command。
- **Public API**　尚無匯出。
- **Placement**　分頁契約須有相同的排序與續頁語意才共用。
- **Naming**　依查閱對象與結果命名。
- **Runtime**　快取鍵、訂閱及儲存游標由對應實作管理。
- **Verification**　由消費端驗證可見範圍、空結果與適用的分頁邊界。
