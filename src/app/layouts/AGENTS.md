# Layout

- **MUST** 依 [Layout 導覽](README.md) 管理共用外框、導航位置、內容插槽、響應式及作用域 Provider；資料與互動經來源 Feature 或公開組合入口接入。
- **MUST NOT** 將頁面專屬內容、業務查詢、Mutation 或領域規則放入 Layout，或透過私有 Shell 跨越具名入口。
- **MUST** 變更外框或 Provider 時驗收 Outlet、桌面與手機導航、焦點及身分或作用域切換。
- **MUST NOT** 將頁面專屬的內容寬度、捲動、排列及互動狀態提升至共用 Layout。
- **MUST** 將全域共用的外框、頁首、導航、內容邊距、響應式配置及 Provider 收斂至全域 Layout，資源作用域專屬的共用外框歸對應 Layout；各 Page 沿用既有外框及內容插槽。
