# Widget

- **MUST** 依 [Widget 導覽](README.md) 經來源 Feature、公開 Workflow 或適用 Widget 組合跨域顯示、插槽及事件接線；具名 index.ts 只再匯出本能力。
- **MUST NOT** 直接呼叫 RPC、平台 I/O 或 Mutation，或由 Widget 持有跨域異動步驟、業務政策與資料所有權。
- **MUST** 以來源結果、授權失敗與作用域變更驗收組合行為。
- **MUST** 將單一領域的互動、表單、查詢、異動及狀態管理下沉至來源 Feature，多步驟操作與恢復交由 Workflow，通用無業務語意的 UI 原語歸 shadcn；Widget 僅保留跨域顯示組合、插槽及事件接線。
