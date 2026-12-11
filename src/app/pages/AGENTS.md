# Page

- **MUST** 依 [Page 導覽](README.md) 以具名畫面組合 Feature、Widget、Workflow 及 Layout 公開入口，將 URL 解析及導航交由 Routes。
- **MUST NOT** 在 Page 定義來源業務表單、直接查詢、Mutation、RPC、平台 I/O 或可由來源 Feature 持有的快取。
- **MUST** 驗收受影響正式頁面的深層連結、重新整理、返回及資源切換；Playground 沿用來源操作而非另建業務實作。
- **MUST** 將領域互動、表單、查詢及異動下沉至來源 Feature，跨域顯示組合歸 Widget，跨域操作流程歸 Workflow，全域共用外框歸 Layout，共用回饋歸 feedback，通用無業務語意的 UI 原語歸 shadcn；Page 僅保留頁面專屬的內容組合、排列及顯示狀態。
