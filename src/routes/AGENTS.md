# routes

- **Responsibility**　提供 TanStack Start 請求入口。
- **Ownership**　File-based Routes、參數與搜尋解析、Loader、BeforeLoad、導覽、HTTP 和 RPC。
- **Boundary**　接入與傳輸驗證留在此層，頁面組合及互動流程交給 App，業務狀態交給 Bootstrap 所組裝的用例。
- **Dependencies**　頁面依賴 App 公開 API，Loader 可呼叫具名 Server Function，服務端傳輸依賴 Bootstrap。
- **Public API**　原生 Route 及 Server Function。
- **Placement**　網址、資料載入、回應及呈現 Props 適配。保留原生型別推導，使用 `Link`、`Route.useSearch` 和 `Route.useNavigate` 組合正式入口。
- **Naming**　遵照 Directory Routes。相鄰路由可共用框架排除的 `-<responsibility>.tsx` 模組。
- **Runtime**　頁面 isomorphic，特權邏輯留在 handler。
- **Verification**　依根層選測；依賴／契約變更用 `pnpm check:architecture`，HTTP 清冊變更加 `pnpm check:api-docs`，路由變更建置並驗證直連。

- **MUST** Page Route 以公開 App 入口組合畫面。Loader 可呼叫公開查詢 RPC。表單異動與提交狀態由來源 Feature 或 Workflow 管理。

- **MUST** 路由、傳輸契約、公開入口或依賴變更時，查 [README](README.md) 相關章節；TanStack 實作依 [Intent](../../docs/development/tanstack.md#intent) 載入適用技能。

## 載入與傳輸行為

- **MUST** Page Route 的 Loader／BeforeLoad 只讀取或決定導航，不執行業務命令；預載、重載及導航可能重跑。沿用來源 Feature 的查詢契約與快取策略，不因 Loader 和元件同時需要資料而重複建立獨立讀取路徑。
- **MUST** Path／Search Params、HTTP／RPC 輸入及 SSR／Hydration 資料依各自信任邊界驗證；私有結果不得跨身分快取或序列化特權資訊。既有具名機器排程入口依其驗證與執行契約處理，不視為一般讀取 RPC。
- **SHOULD** 獨立載入按需並行、相依載入維持必要順序；傳遞框架提供的取消訊號至可取消的查詢，不自行重建 Router／Start 的導航、預載或 RPC 機制。
