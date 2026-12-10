# app

- **Responsibility**　組合與呈現使用者旅程。
- **Ownership**　pages、layouts、features、widgets、workflows、feedback、styles。
- **Boundary**　UI 消費來源契約，資源授權與業務狀態轉移由來源用例決定。
- **Dependencies**　依[架構矩陣](../../docs/development/architecture.md#靜態依賴)使用公開入口。領域 Feature 經客戶端契約及 RPC 接入用例，App 透過 Props、回呼及插槽接收路由能力。
- **Public API**　具名 Page、Layout、Entry、Context，以及 Feature、Widget 和 Workflow 的 index。
- **Placement**　依[UI 組合與責任](../../docs/development/architecture.md#ui-組合與責任)放置基礎 UI、領域能力、跨域組合與流程。
- **Naming**　以頁面或功能命名。
- **Runtime**　React 可進入 SSR 與瀏覽器。DOM、LIFF 及 Web SDK 操作須在適用的客戶端生命週期啟動。
- **Verification**　依影響選 typecheck、UI 行為；入口、載入或隔離變更須 Build／Bundle 驗證。

- **MUST** 跨層介面以具名領域能力、使用者旅程或版型插槽表達。依[職責與驗收矩陣](../../docs/development/architecture.md#職責與驗收矩陣)選擇所有者與驗收。
- **MUST** 修改 app 內任何構件前，先讀 [App 開發規範](README.md) 的職責、依賴白名單、安置決策、公開入口與驗收規則，再核對目標目錄的 AGENTS.md。README 不取代現行架構規範，也不自動授權 V2 尚未生效的依賴。
- **MUST** 新增構件或改公開面、依賴、狀態時，查 [App README](README.md) 對應章節；TanStack 實作依 [Intent](../../docs/development/tanstack.md#intent) 載入適用技能。
- **MUST** 實際以本地 shadcn Base Nova 官方元件的具名匯入、JSX、props、slots 與事件組裝適用互動；新增或替換 registry 構件依 [shadcn 指南](../../docs/development/shadcn.md#使用端組裝要求) 使用 MCP 查證。業務行為留在使用端。
- **MUST NOT** 為已有適用原語重造同等互動元件、只仿外觀或形式匯入、改寫官方 registry 來源。**MAY** 使用原生 HTML 表達語意、容器及 registry 未涵蓋的合理需求。
