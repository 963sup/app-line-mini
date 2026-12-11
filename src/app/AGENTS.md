# app

- Router 負責 URL；Feature 封裝來源互動，Workflow 協調可分步的旅程。不可接受部分成功的操作交由伺服器交易。中斷後先重讀已提交結果。
- 使用本地 Base Nova 原語組合互動。調整共用外框須涵蓋桌面與手機的導航、焦點及 Outlet。[安置與驗收](README.md)

- **MUST** 由 Context → Resource → Operation 組合業務工具；逐一呈現可獨立執行的意圖。僅導覽的入口 MUST 標為開啟頁面，不得把聚合頁、API-only 或未實作功能算作可執行操作。Feature 持有表單、查詢及異動；Workflow 組合正式操作，不複製業務規則。Playground 使用隔離資料，沿用來源授權與版本檢查。

- **MUST** 以來源 Feature 實作 Playground 的直接操作；展開時載入，切換資源時清除舊互動狀態，每個操作須能獨立執行及呈現結果。不得以導航、操作名稱或 API-only 能力計入已驗收覆蓋。
