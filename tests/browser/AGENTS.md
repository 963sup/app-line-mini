# 瀏覽器流程驗收

- **MUST** 經正式頁面操作，測試連結、重新整理或返回時實際導航，以可觀察狀態等待就緒。
- **MUST** 同一批共享種子帳戶以單一 worker 操作；未證明狀態隔離前，並行使用各自的 Emulator 與工作目錄。
- **MAY** 只操作自身資源且不涉及全域可變狀態的案例採用 `scopedTest` 隔離 LINE Actor、Firebase 帳戶及 BrowserContext。
- **MAY** 純呈現案例攔截資料。
- **MUST** 手動新建的 Context 明確隔離；持久化或授權驗收走真實後端。[設定與執行](../../docs/development/playwright.md)
