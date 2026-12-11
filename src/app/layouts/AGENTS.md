# Layout

- **MUST** 依 [Layout 導覽](README.md) 管理共用外框、導航位置、內容插槽、響應式及作用域 Provider；資料與互動經來源 Feature 或公開組合入口接入。
- **MUST NOT** 將頁面專屬內容、業務查詢、Mutation 或領域規則放入 Layout，或透過私有 Shell 跨越具名入口。
- **MUST** 變更外框或 Provider 時驗收 Outlet、桌面與手機導航、焦點及身分或作用域切換。
