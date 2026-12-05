# 從決策契約生成功能

每個操作在 `docs/features/` 有一份同名 JSON 與 Markdown。JSON 決定可以進入系統的方式、依賴與產物，Markdown 記錄業務理由、驗收例、用例及測試連結。生成器與 CI 共用 [JSON Schema](../../scripts/generate/feature.schema.json) 和[跨欄位檢查](../../scripts/generate/feature-plan.ts)。

工作區頁面設定 `pageLayout: "workspace"` 與公開 `page` URL，生成的子路由繼承工作區與團隊選取。獨立入口省略 `pageLayout`。

## TanStack 專案與業務功能

新專案使用官方 CLI 選取整合。以下指令建立含 Form、Table 與範例頁面的 React 專案。在已有 CLI 的工作區執行，將 `my-app` 換成新目錄名稱。

```sh
pnpm exec tanstack create my-app --framework React --add-ons form,table --examples --package-manager pnpm
```

| 工作 | 入口 |
|---|---|
| 在瀏覽器探索與試作 | [TanStack Builder](https://tanstack.com/builder)。 |
| 建立應用與共用起始專案 | 官方 CLI 使用 `@tanstack/create` 引擎。重複使用同一個起點時選用官方 CLI 支援的 Template。 |
| 接入套件與查閱用法 | 在 CLI 建立且含 `.cta.json` 的專案內使用 `tanstack add`。既有專案可依已安裝版本查閱 [Official Examples](https://tanstack.com/start/latest/docs/framework/react/examples)。 |
| 取得 Agent 開發指引 | `pnpm exec intent list` 列出已安裝的技能，`pnpm exec intent load <package>#<skill>` 載入對應指引。 |
| 新增領域或業務操作 | 在具備本專案 LINE 平台與生成指令的專案內，使用 `context:new` 建立限界上下文，使用 `feature:new` 與 `feature:sync` 維護業務契約及入口。 |

Form 的 `onSubmit` 將表單值傳給 Command。服務端 input parser 驗證業務欄位，用例依目前操作者授權。Table 從 Query 頁面的 `result` 取得資料，由頁面依業務型別定義欄位。直接在可編輯 UI 匯入官方套件，執行 `feature:sync` 會保留這些元件。[Form 與 Table 的瀏覽器驗收](../../tests/browser/form-table.spec.ts)

CLI 0.72.16 的 Table 範例使用 `useReactTable`。本庫鎖定的 React Table 9.3.1 使用 `useTable`，可直接對照[依鎖檔型別檢查的頁面](../../mocks/fixtures/notes/list-notes.tsx)。

## 建立及調整

1. 依[實作與審查](context-rules.md)記錄可觀察的成功條件，再確認上下文、操作者、資源、授權、結果受眾與降級路徑。以下最小決策可存成 `help.guide.json`，在根目錄執行 `pnpm feature:new help.guide.json`。
2. 生成器建立所選檔案、操作說明及正式位置的 JSON。兩個生成入口都會補齊同一份上下文模板、實作指引及四張架構圖；重跑會保留已編輯的章程、詞彙與公開契約。請補充業務詞彙與測試，將實際輸入定義在 input parser、將授權規則放在領域或用例。
   同一決策重跑 `feature:new` 時，生成器核對同名 JSON、Markdown 登記及全部操作產物。內容完整且相符時直接成功，檔案時間與內容保持原樣。遇到手寫衝突、產物變更或缺件時會指出路徑，已登記操作可改由 `feature:sync` 接續。
3. 修改正式位置的 JSON 後，執行 `pnpm feature:sync help.guide`。同步會補上新增的骨架、更新機器摘要與標有操作 ID 的接線，移除同一操作已取消的自動接線。同步在寫檔前以本次操作的手寫檔案、重用模組及預計接線檢查依賴方向。手寫用例、表單、資料庫 adapter 由開發者負責遷移。生成的 contract-input 會合併可編輯 input parser 的業務欄位，以及目前契約宣告的搜尋與路徑欄位；同名欄位以契約解析結果為準。
4. 正式發布由 JSON 的 `productionEnabled` 控制，預設關閉。本機 Mock 可預覽提案。Markdown 狀態記錄驗收進度。
5. 用驗收測試核對產物與正式入口。將生成檔案與業務程式的差異依下節規則確認。
6. 舊形式 `pnpm feature:new <context> <operation> <query|command>` 可建立最小提案。補齊 JSON 後用同一條 sync 指令套用決策。

```json
{
  "context": "help", "operation": "guide", "title": "使用說明",
  "kind": "view", "actor": "anonymous", "resource": "公開說明",
  "permission": "可公開閱讀", "audience": "public", "fallback": "直接開啟頁面",
  "domain": false, "dependency": "none", "api": [],
  "ui": true, "page": "/guide", "richMenu": false, "tests": false
}
```

## 選用與發布規則

- **MUST** 功能契約依資料來源選用 TanStack。Firestore 訂閱選 DB Collection，需要快取的非訂閱請求選 Query。[使用規則](tanstack.md#使用規則)
- **MUST** 啟用正式入口前，完成業務實作與測試，填完 Markdown 決策表並連到行為驗收，將狀態標為「已實作」。發布前執行 `pnpm verify:full`。
- **MUST NOT** 在正式頁面、HTTP、RPC、Webhook、worker 或生成的 Rich Menu 開放尚未啟用的操作。
- **MUST** 舊契約升級時，為原本已發布的操作保留 `productionEnabled: true`。執行 `feature:sync` 後一併部署網站與 worker。
- **MAY** 將已實作操作保留為停用。若已有對應的行為測試，可連到既有測試並省略生成測試檔。

## 在功能契約內選用戰術構件

用 `components` 與傳輸、授權、頁面等選項一起宣告本操作需要建立的構件。每筆使用構件目錄中的 `kind` 及本 Context 通用語言中的 kebab-case 名稱。下列片段為金額寫入用例選取值物件、業務不變量與持久化 Adapter。

```json
"components": [
  { "kind": "value-object", "name": "credit-amount" },
  { "kind": "invariant", "name": "nonnegative-credit" },
  { "kind": "persistence", "name": "credit-storage", "port": "credit-repository" }
]
```

`feature:new` 用同一份構件目錄產生來源與契約摘要中的檔案連結，照常接通所選入口、輸入解析、用例及組裝。persistence 的 `port` 會自動補上該名稱的 Repository 埠並產生 Adapter 的型別繫結；若數個 Adapter 指向同一埠，只產生一份。寫檔前以 Compiler 檢查綁定。由 Domain 定義金額限制，Context Adapter 負責 Firestore 文件轉譯，Firebase Integration 提供 SDK 接線，由用例呼叫領域規則，並在 composition 注入實作。若同一 Context 已有符合契約的構件，可用同一組 kind、name 加上 `"reuse": true`。生成與同步前，以原生 TypeScript 檢查公開函式與型別能否滿足目錄契約的全部有效型別參數，並核對依賴方向。實作可提供額外欄位或更精確的回傳結果。專為某種具體業務型別收窄的能力，由同 Context 的用例依實際簽章直接引用。具名 Integration 自行擁有 SDK 與協定實作。

`feature:sync` 會新增選取的構件並保留已編輯的來源。移除選項時僅解除契約中的生成宣告，原始碼及既有消費者繼續保留。若同名手寫檔、其他操作擁有的產物或同一操作的標準接線已占用該位置，生成器會回報衝突。[生成器既有入口測試](../../tests/generators/feature-components.test.ts)

## 決策與輸出

| 業務選擇 | 產物與行為 |
|---|---|
| view、query、command | view 可生成展示頁或固定聊天回覆。query 與 command 生成相應用例。command 選擇 natural-key 或 intent-key、列出鍵欄位與業務意義。實作時以交易或唯一約束落實。 |
| domain／dependency | 有領域政策才選 domain。dependency 可選 none、port 或 adapter；選用 Port 時用例要求呼叫端提供該依賴；adapter 會帶出 Port 與組裝。既有檔案可在 reuse 指向本上下文對應層。 |
| rpc／http | 應用內伺服器操作選 rpc，由 Start 生成 Server Function。有外部 HTTP 消費者時才宣告 http，並在契約記錄消費者及回應。共用 parser 與業務用例。私有 token 限 POST 本文。 |
| actor／permission | line-user 的私人 HTTP 與 RPC 由 withPrincipal 查驗平台 Session，業務程式只收到平台 Principal 與操作欄位。資源政策由用例執行，LINE 平台憑證留在 adapter。 |
| ui／page | page 使用檔案路由。查詢頁以 loader 載入；loader 在瀏覽器呼叫所選 Server Function 或 HTTP API。Command 經共用表單提交，RPC 表單使用 useServerFn。領域 UI 可接收 onSuccess。頁面只在寫入成功後執行需要的刷新與導航。選用私人路由時，LIFF 在瀏覽器初始化，進入頁面與提交操作均檢查 session。 |
| searchParams／staleTimeMs | 公開查詢頁可宣告文字搜尋欄位，以 validateSearch 和 loaderDeps 建立快取鍵。staleTimeMs 指定可重用資料的毫秒數。選用 React Query 時，Context 的查詢選項由 route loader 與領域 QueryPage 共用。QueryPage 以相同 Query Key 刷新該資源。私人頁面停用預載與離頁快取，ID token 只送到平台登入端點。 |
| chat | 設定文字、postback 與允許的 user／group／room。open-page 回入口；reply 可只回固定公開文字；private-command 在有來源身分的一對一聊天提供確認按鈕，收到有效 postback 才執行。多人、群組與缺身分回公開入口或契約的 reply。 |
| richMenu | 選用時需有 page。`pnpm line:menu preview` 會把所有已選入口依操作 ID 排列，輸出等寬 URI 熱區。上傳的選單圖須對應這個排列。 |
| tests | 選用時生成 Node 測試起點。重用既有用例的新入口會留下明示待補的入口驗收，須以實際行為測試取代後才可標為已實作。正式驗收另外檢查契約、來源連結、註冊衝突、殘留接線、TypeScript、SPA 與後端建置及瀏覽器互動。 |

Vite 在伺服器端收集 Context 的 `*.line.ts` 註冊。事件接收、去重及 worker 重試依[Webhook 契約](../platform/line/webhook.md)。

- **MUST** 聊天寫入用例以業務意圖維持冪等。業務提交後、回覆入列前中斷時，LINE 重送可再呼叫同一用例。回覆按 channel 與 `webhookEventId` 去重。

## 同步提交與復原

`feature:sync` 取得此工作樹的寫入鎖，核對來源快照，再一起提交新增接線、替換摘要及移除入口。可處理的寫入錯誤會逆序復原本次操作。另一個寫入者已修改同一檔案時會保留其內容並回報衝突；原檔仍需復原時，錯誤會指出同目錄的 `.feature-sync-*/original`。程序遭強制終止或主機斷電時，先核對工作樹、暫存副本與仍在執行的同步程序，再處理遺留的 `docs/features/.feature-sync.lock`。[中斷與競爭測試](../../tests/generators/scaffold-sync.test.ts)

## 隔離驗收

測試用決策保存在 mocks/fixtures。生成器與瀏覽器驗收在暫存專案內建立操作、執行測試並清理。瀏覽器透過官方 @line/liff-mock 取得本機測試身分，沿用正式的 TanStack 路由與用例授權入口。正式註冊只讀取 docs/features 與 src 下的功能接線。

聊天入口可設定 `chat.format` 為 `flex`，以單張 bubble 顯示公開摘要。預設使用純文字。兩種呈現共用相同的事件註冊、受眾規則與回覆佇列。

建立與同步在寫檔前檢查檔案或路由衝突、生成後的架構依賴、共用模組的具名匯出，以及 Rich Menu 的 20 個入口上限。兩份契約重用同一用例時，操作種類、操作者、受眾、資源、權限與冪等契約須一致。共用 Query Options 額外核對用例與參數欄位。

設定 `reuse.queryOptions` 可重用同 Context 的查詢選項模組，該模組須公開 `operationQueryOptions`。跨 Context 重用展示 UI 時，`reuse.ui` 指向提供 `Page` 的公開 `ui/index.ts`。先用 Graphify 定位候選入口，再以 Repomix、AST 與原生語言伺服器核對實作、匯出及型別。由契約明確選定重用項目。

`feature:sync` 依操作 ID 更新生成接線，保留手寫表單與用例。若取消的接線仍被其他契約引用，會先回報消費端與路徑。聊天動作選 `reply` 時只回覆摘要，即使同一個操作另有頁面。選 `open-page` 時才要求頁面；`private-command` 亦可提供私人頁面入口。Command 和 Query 共用初始用例模板，生成後仍位於各自的 application 子目錄。

路由共用根文件、載入與錯誤介面。Server Function middleware 統一設定回應快取標頭，身分驗證與資源授權仍在伺服器執行。[資料載入](https://tanstack.com/router/latest/docs/framework/react/guide/data-loading) · [SPA 模式](https://tanstack.com/start/latest/docs/framework/react/guide/spa-mode) · [Server Functions](https://tanstack.com/start/latest/docs/framework/react/guide/server-functions)

### LINE 生命週期事件入口

功能決策的 `chat` 可選用文字與 postback，或以 `event` 登錄一個生命週期事件。例如新增好友後送出公開歡迎訊息，可設定：

```json
{ "event": "follow", "conversations": ["user"], "action": "reply", "reply": "歡迎加入" }
```

`join` 和 `memberJoined` 適用於 `group` 與 `room`。每種事件在同一來源只能登錄一次。事件入口支援公開回覆與開啟頁面的提示，可沿用 Flex 格式。只有 active 且帶有 reply token 的相符事件會排入既有回覆佇列。

### 背景處理與投遞

`kind: "command"` 選用 `chat.action: "process-event"` 可生成背景事件入口。下列片段讓 worker 處理使用者收回的訊息。契約仍需填寫 Command 的資源、權限與冪等策略，生成的用例由專案實作。

```json
{ "event": "unsend", "conversations": ["user", "group", "room"], "action": "process-event", "delivery": "none" }
```

`follow`、`unfollow` 來自一對一，`join`、`leave`、`memberJoined`、`memberLeft` 來自群組或多人聊天室。背景事件預設不送訊息。`follow`、`join`、`memberJoined`、`message`、`messageEdited`、`beacon`、`accountLink`、`videoPlayComplete` 可同時宣告 `delivery: "reply"` 與公開的 `reply`，用例成功後才排入回覆。私人 postback 預設回覆，可用 `delivery: "none"` 關閉。背景事件的 `actor: "line-user"` 要求一對一來源，並將已驗簽的 userId 對照到曾登入的平台使用者。處理器可讀取來源會話、來源 ID、事件 ID 與 channel；成員變更另有 memberIds，收回另有 messageId。來源識別用於定位，資源授權仍在用例執行。

私人 postback 與私人背景事件的用例都從 `actor.subject` 取得平台使用者 ID，從 `input.lineSourceId` 取得 LINE 來源識別。若背景事件的帳號尚未綁定，worker 將該事件記為 `authentication-required`，清除 reply token，並保留事件去重鍵。使用者完成登入後，新事件才可執行用例；舊事件重送會被去重。

### 動態資源查詢

將 Query 的 `page` 設為 `/projects/$projectId` 並選擇 RPC 或 HTTP。生成器直接從 TanStack loader 的 params 取出資源識別，在服務端再次驗證；公開查詢可另以 searchParams 宣告篩選欄位。路徑欄位和搜尋欄位不能重名。私人 Query 使用 POST，伺服器從 Session 解析 Principal，再將資源識別交給用例授權。Rich Menu 和固定聊天入口須使用有確定目的地的網址。

### 在操作契約組合 LINE 能力

在決策 JSON 選取實際會用到的方法，執行 `pnpm feature:new <decision.json>`；調整既有選擇後執行 `pnpm feature:sync <context.operation>`。下面是可放入契約的一個欄位。

```json
{
  "line": {
    "liff": ["getProfile", "sendToChat", "shareMessages"],
    "bot": ["getProfile", "getMessageQuota"],
    "queue": ["pushMessage"],
    "service": ["startSession", "notifySession"]
  }
}
```

UI 從生成的 `<operation>.liff.ts` 呼叫 `await capabilities()`，缺 LIFF ID 時得到 undefined。聊天發送與分享由使用者操作觸發；sendToChat 核對登入、聊天環境與已同意的 scope，shareMessages 回報 sent、unavailable 或 unconfirmed。原始 SDK 方法保留原型別、回傳與錯誤。Bot、Service、LIFF 管理與 channel token 的 registration 均位於該上下文的 adapters/out，檔名以 .server.ts 結尾，並各自提供 capabilities()。取消勾選的方法會從生成檔移除。

選取 line.queue 後，伺服器可呼叫生成的 `pushMessage(retryKey, { to, messages })` 等函式。每個已授權投遞意圖使用一個固定 UUID；worker 會執行同一份官方 SDK 請求。契約若指定 `chat.delivery: "push"`，一對一私人 postback 的結果會在完成命令的同一個交易內排給該操作者。受眾及內容由功能決定。Service Message 以 MINI App channel 核發；startSession、notifySession 以伺服器驗證的 subject 綁定 session，由受信任伺服器保存與輪替 token，成功結果只含 session ID、次數及期限。並行傳送由資料庫領取；程序中斷或回應不確定時停止自動重送。

靜態聊天回覆可在 chat.message 直接填寫官方 Messaging API 訊息物件，包括 Template、Flex、位置及支援的 Quick Reply 動作。生成與同步前會以已安裝的官方 SDK 型別檢查訊息及巢狀動作。媒體輸入使用 `chat.event: "message"` 並指定 messageType，支援 text、image、audio、video、location、sticker 及 file。worker 收到簽名事件的訊息 ID 後，可經已選的 getMessageContent 取得二進位內容。[能力矩陣](../platform/line/interaction-matrix.md)

### 在資源詳情頁執行 Command

用動態 Query 路由讀取資源。生成的路由將完整操作結果交給可編輯頁面的 `result` prop。HTTP 查詢保留 JSON 欄位，頁面須檢查要使用的欄位形狀；RPC 可沿用服務端回傳型別。

寫入由另一個 Command 負責。設為 `ui: true`、選取 API 並省略 `page`，即可將生成的表單嵌入詳情頁。以 `input` prop 傳入該 Command 的輸入，例如 Repository ID、Issue ID 與讀到的版本。使用者送出後會重新驗證路由資料。伺服器用例須依目前操作者、資源的實際歸屬與版本判斷是否寫入；以持久層測試驗收跨容器 ID、版本衝突及重送。

HTTP 入口將 `not-found` 映射為 404、`conflict` 映射為 409。自訂業務錯誤可在操作 JSON 宣告 `"httpErrors": { "last-owner": 409 }`，回應本文保留原業務狀態。

TanStack 函式庫的選用條件、載入位置與契約欄位見 [TanStack 能力矩陣](./tanstack.md)。

同步期間的 `docs/features/.feature-sync.lock` 是逐行 JSON。首行指明寫入程序，後續各行把工作路徑對應到同目錄暫存區。同一主機程序意外中止時，使用 `pnpm feature:sync --recover` 驗證 PID、備份、inode 與發布內容，復原後重跑原操作。出現競爭寫入或無法確認主機時保留現場；人工處理前先確認該程序已結束，再用每筆 path、stage、existed、remove 對照工作檔及 original、next。保留其他寫入者的修改，核對所有目標並復原後才移除鎖並重跑。磁碟斷電持久性另依檔案系統保證。
