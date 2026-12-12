# app

- **MUST** 由 Router 負責 URL，使用本地 Base Nova 原語組合互動；中斷後先重讀已提交結果。
- **MUST** 調整共用外框時涵蓋桌面與手機的導航、焦點及 Outlet。[安置與驗收](README.md)
- **MUST** 功能畫面沿用 [Fork 版型基準](../../docs/development/shadcn.md#全庫版型基準fork)，共用中性區塊、清單與 Base Nova 控制項；保留具語意的專用內容版型。

## 原子操作與流程組合

- **MUST** 由來源 Feature 封裝具名操作、表單、查詢、異動及來源快取；Widget 組合顯示與接線，Workflow 組合具名操作並協調多步驟、局部成功、恢復及快取，依 [App 職責矩陣](README.md) 安置。
- **MUST** 由 Context → Resource → Operation 組合 Playground 業務工具；適合人工操作的已實作意圖能獨立選取、辨識來源 Operation ID、執行、呈現結果與重讀驗收。以來源 Feature 實作直接操作，展開時載入，切換資源時清除舊互動狀態；Playground 使用隔離資料並沿用來源授權與版本檢查。
- **MUST NOT** 以複合頁面、名稱合併、純文字操作標籤、僅導覽或 API-only 能力掩蓋未接線的操作或替代可獨立執行的操作。
- **MUST** 僅導覽標為開啟頁面，未實作及平台／內部協定另行標示，不計入人工操作覆蓋率。
- **MUST NOT** 在前端複製來源業務政策、伺服器交易或授權。
- **MUST** 不可接受部分成功的操作交由來源服務端交易。
- **MUST** 變更 Playground 或 Feature 時依 [產品 Playground](../../docs/design/playground.md) 核對操作契約、作用域切換、成功與拒絕結果，以及適用的正式入口及瀏覽器驗收。
- **MUST** 將程式碼安置於能完整承擔其語意與生命週期的最小責任單元；具名領域互動、表單、查詢及異動下沉至來源 Feature，跨域顯示組合歸 Widget，跨域操作流程歸 Workflow，通用無業務語意的 UI 原語歸 shadcn；Page 與 Layout 僅保留自身組合及呈現責任。
