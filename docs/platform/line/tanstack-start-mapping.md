# LINE 操作對應 TanStack Start

## 入口規則

- **MUST** 平台與框架程式透過埠接到來源 Context。多個入口共用用例與授權。
- **MUST** 驗證 webhook 原始本文簽章後再解析並分派。重送同一事件至多產生一次業務效果。
- **MUST NOT** 用 `beforeLoad` 取代可信入口的身分檢查，或向瀏覽器暴露伺服器憑證。

## 實作對照

| 契約項目 | TanStack 或 adapter 入口 | 驗收 |
|---|---|---|
| MINI App 頁面、永久連結、搜尋 | src/routes/ 以 createFileRoute 定義頁面；路徑參數定位資源、驗證後的 search params 表達篩選與分頁 | 直接開啟、重新整理、轉傳、登入後返回皆能定位；伺服器檢查目前權限 |
| 私有查詢、寫入與身分 | SPA 的 loader 在瀏覽器執行，透過 createServerFn 呼叫伺服器；寫入用 POST。handler 或 server middleware 驗證 session，將可信操作者交給用例判斷資源授權 | 直接呼叫端點亦執行授權；失敗時沒有資料外洩或寫入。beforeLoad 用於導覽體驗 |
| LINE webhook、外部 HTTP 契約 | createFileRoute 的 server.handlers.POST 讀原始 request body 驗簽，再解析、辨識事件、去重並交給輸入 adapter | 無效簽章拒絕；相同事件重送只產生一次業務效果 |
| LIFF、裝置能力與分享 | 瀏覽器端初始化、登入恢復、能力檢查及取消處理；瀏覽器 API 放在 client-only 執行路徑 | SPA shell 可獨立載入；外部瀏覽器與能力不足時可降級 |
| 推送、服務通知、憑證與資料存取 | composition 在伺服器組裝具體輸出 adapter。Channel secret、access token 及資料庫操作位於 server-only 模組 | 發送失敗可依契約恢復；客戶端產物及回應不含憑證 |

核對依據為專案安裝的 TanStack Intent skills：react-start、start-core/server-functions、start-core/server-routes。框架更新後從專案根目錄用 pnpm exec intent list 核對。 [Server Functions](https://tanstack.com/start/latest/docs/framework/react/guide/server-functions) · [Server Routes](https://tanstack.com/start/latest/docs/framework/react/guide/server-routes)

LINE webhook 的接收、去重與批次失敗驗收見 [Webhook 接收契約](webhook.md)。
