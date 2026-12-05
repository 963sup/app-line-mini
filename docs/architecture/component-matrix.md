# 架構構件驗收矩陣

本表由構件目錄生成。執行 `pnpm component:new --describe <kind>` 可取得具體 TypeScript 契約與生成範例。更新目錄後執行 `node scripts/generate/component.ts --matrix > docs/architecture/component-matrix.md`。

每列以所有者與業務名稱定位一個可編輯檔案。路徑中的 `example` 是所有者，`business-name` 是呼叫者提供的名稱。構件的公開範圍預設為模組內匯出；跨域公開 API 由提供方明確登記。外部操作所需的埠、驗證器與傳輸依賴見該類型的簽章。

每次 CI 在暫存專案逐項生成，並檢查批次組合、重跑、架構與 TypeScript 編譯。下表最後一欄是使用該構件時要驗證的行為。

| 生成模式 | 操作與驗收 |
| --- | --- |
| 戰略設計與 Context | `context:new --strategy` 產生共用工作表；`context:new <context>` 產生章程、通用語言及本地規範。[策略定義](strategic-design.md) · [隔離測試](../../tests/generators/generator.test.ts) |
| 單一與批次構件 | `component:new context contract value-object contract-amount`。同一所有者可追加多組 `kind name`。通過預檢後建立檔案；既有手寫檔衝突時保留整批原狀。[生成與編譯驗收](../../tests/generators/components.test.ts) |
| 型別化輸出埠 | `component:new context contract persistence contract-documents --implements repository contract-store` 以具體 Adapter 實作 Port；生成前編譯兩端簽章。[手寫與生成埠驗收](../../tests/generators/component-binding.test.ts) |
| 跨域公開型別 | `component:new --public contract dto contract-summary` 生成提供方的型別與明確匯出。[消費端驗收](../../tests/generators/public-contract.test.ts) |
| 垂直切片 | `feature:new <decision.json>` 以契約宣告入口與構件；`feature:sync <context.operation>` 重建接線，保留領域程式。[正式入口往返驗收](../../tests/generators/feature-components.test.ts) |
| 增量擴充 | 在既有 Context 生成具名構件，在具名 Integration 生成技術能力，如 `component:new integration line api-client reporting-client`。以模組匯出或明確公開契約接線。[核心構件驗收](../../tests/generators/core-components.test.ts) · [邊界與基礎設施驗收](../../tests/generators/edge-components.test.ts) |

| 架構層級 | 省略、重用、擴充與拆分判準 |
| --- | --- |
| Driving Adapters | 同一傳輸與用例沿用入口。僅呈現方式變更時擴充 Presenter 或 UI；新協定才增加 Adapter，使用相同的用例。 |
| Inbound Ports | 已有可直接呼叫的公開用例時沿用其簽章。需要隔離兩端或替換實作時才獨立定義；所有入口共用同一操作語意。 |
| Application Layer | 以具名意圖、授權及交易結果辨識用例。同一意圖沿用既有處理器；不同結果或交易邊界才獨立。單步交易可略過流程管理。 |
| Domain Layer | 同一事實與不變量由原模型擴充。值依內容比較，實體依身分辨認；只有必須原子變更的狀態才組成聚合。 |
| Outbound Ports | 依內層呼叫者需要的保證重用埠。僅供應者更換時新增 Adapter；能力契約或一致性保證不同時另立埠。 |
| Driven Adapters / Infrastructure | 同一技術與語意的 Adapter 可重用。SDK 更新由其 Integration 承接；只有不同協定、儲存語意或失敗處理才分開。 |
| Composition Root | 既有組裝點負責相同程序生命週期；增加依賴時在原處注入。不同執行入口、啟停或作用域才另建組裝點。 |

| 構件 | 層級與組合 | 生成位置 | 模組匯出 | 適用條件與責任 | 驗收條件 |
| --- | --- | --- | --- | --- | --- |
| `application-port` | Inbound Ports · 可發布型別 | `src/contexts/example/application/ports/in/business-name.ts` | `type BusinessName` | 多個入口需要以同一個輸入與結果契約呼叫應用層能力。 | 不同傳輸入口可呼叫同一個函式，且核心不匯入傳輸型別。 |
| `use-case-interface` | Inbound Ports · 可發布型別 | `src/contexts/example/application/ports/in/business-name.ts` | `type BusinessName` | 呼叫端需要一個具名用例的行為契約。 | 同一組用例案例可透過 execute 執行，無須建立 UI 或 HTTP 伺服器。 |
| `command-port` | Inbound Ports · 可發布型別 | `src/contexts/example/application/ports/in/business-name.ts` | `type BusinessName` | 外部操作者需要發起具名寫入並觀察結果。 | 傳入可信操作者與意圖；拒絕時保留原狀，成功回傳命令結果。 |
| `query-port` | Inbound Ports · 可發布型別 | `src/contexts/example/application/ports/in/business-name.ts` | `type BusinessName` | 外部操作者需要查詢可讀取的事實。 | 相同資料與讀取權限產生相同投影，重讀不改變來源。 |
| `application-service` | Application Layer | `src/contexts/example/application/services/business-name.ts` | `createBusinessName` | 需要協調一組明確依賴以完成應用操作。 | 組裝時注入必要能力；可用替代 Adapter 執行相同操作。 |
| `use-case` | Application Layer | `src/contexts/example/application/use-cases/business-name.ts` | `createBusinessName` | 一項具名使用者操作有自己的授權與完成條件。 | 授權失敗後不呼叫業務操作；成功時傳回該操作的結果。 |
| `command` | Application Layer | `src/contexts/example/application/commands/business-name.ts` | `execute` | 領域接受會改變事實的具名意圖。 | 執行前可填入用例所需的授權、不變量與輸出埠；提案預設拒絕執行。 |
| `query` | Application Layer | `src/contexts/example/application/queries/business-name.ts` | `execute` | 一項具名讀取根據操作者與查詢條件提供結果。 | 可接入與授權範圍一致的讀取用例；提案預設沒有可發布的結果。 |
| `handler` | Application Layer | `src/contexts/example/application/handlers/business-name.ts` | `type BusinessName` | 具名輸入需要一個可替換的處理行為。 | 呼叫者取得處理結果或實際錯誤。 |
| `dto` | Application Layer · 可發布型別 | `src/contexts/example/application/dto/business-name.ts` | `type BusinessName` | 用例需要獨立於 HTTP 與儲存格式的資料邊界。 | 消費者只能取得契約欄位；欄位形狀由呼叫端或具體用例指定。 |
| `application-mapper` | Application Layer | `src/contexts/example/application/mappers/business-name.ts` | `type BusinessName` | 用例邊界與領域的資料表達不同，需要明確轉譯。 | 映射後保留識別與單位；輸入可重複轉換。 |
| `authorization` | Application Layer | `src/contexts/example/application/policies/business-name.ts` | `requireBusinessName` | 操作的允許條件依操作者、資源與情境而變。 | 拒絕時在資料異動前傳回錯誤；判斷可獨立測試。 |
| `validation` | Application Layer | `src/contexts/example/application/validation/business-name.ts` | `parseBusinessName` | 外部輸入需要在進入用例時收斂為已驗證的型別。 | 無效輸入會被拒絕；成功結果保有型別推導。 |
| `unit-of-work` | Application Layer · 可發布型別 | `src/contexts/example/application/ports/out/business-name.ts` | `type BusinessName` | 多個持久化操作需要共享同一次提交或回滾。 | 具體 Adapter 必須用同一交易執行回呼，並在回呼失敗時回滾。 |
| `transaction-boundary` | Application Layer | `src/contexts/example/application/transactions/business-name.ts` | `createBusinessName` | 一個用例需要明確界定哪些步驟必須一起成功。 | 所有交易步驟使用所注入的 Session；回呼拒絕時錯誤傳回 Adapter。 |
| `process-manager` | Application Layer | `src/contexts/example/application/process-managers/business-name.ts` | `type BusinessName` | 跨步驟流程根據事件與既有進度決定後續命令。 | 每次轉移回傳新進度和要派送的意圖，可測試重送與亂序事件。 |
| `saga` | Application Layer | `src/contexts/example/application/sagas/business-name.ts` | `type BusinessName` | 跨交易步驟各自提交，需要為部分成功安排可重試的補償。 | 每個已提交步驟傳回補償所需的收據；補償失敗可由呼叫端觀察並恢復。 |
| `idempotency` | Application Layer · 可發布型別 | `src/contexts/example/application/ports/out/business-name.ts` | `type BusinessName` | 同一個寫入意圖可能因重送或並行而重複提交。 | 具體持久化實作以鍵及請求指紋辨別重送與衝突，將效果與收據原子提交。 |
| `read-model` | Application Layer | `src/contexts/example/application/read-models/business-name.ts` | `type BusinessName` | 讀取需要一份按使用情境定義的欄位集合。 | 讀取端可從權威事實重建同一份結果；投影欄位為唯讀。 |
| `projection` | Application Layer | `src/contexts/example/application/projections/business-name.ts` | `projectBusinessName` | 有序來源事實需要轉成可重建的查詢資料。 | 用同一初始狀態與事件序列可重建同一份投影。 |
| `event-handler` | Application Layer | `src/contexts/example/application/event-handlers/business-name.ts` | `type BusinessName` | 應用層需要對已發生的業務事實採取動作。 | 依事件識別驗證重送；失敗傳回投遞端，由其決定重試。 |
| `aggregate` | Domain Layer | `src/contexts/example/domain/aggregates/business-name.ts` | `transitionBusinessName` | 多項資料需要由同一組規則維護一致。 | 以不可變快照與純函式計算候選狀態。規則失敗時保留原快照。 |
| `aggregate-root` | Domain Layer | `src/contexts/example/domain/aggregates/business-name.ts` | `createBusinessName` | 聚合需要以根實體識別並控管狀態替換。 | 快照函式隔離讀寫狀態。初始與變更後狀態通過規則，失敗保留原狀與根識別。 |
| `entity` | Domain Layer | `src/contexts/example/domain/entities/business-name.ts` | `type BusinessName`、`sameBusinessName` | 屬性可以改變，個體仍以穩定識別保持連續性。 | 對同一型別的兩個實體，比對身分而非屬性。 |
| `value-object` | Domain Layer | `src/contexts/example/domain/value-objects/business-name.ts` | `defineBusinessName` | 概念以正規化後的值決定相等性，建立時必須保護有效範圍。 | 正規化函式拒絕無效值並交付不可變的值；兩個獨立建構結果可按值比較。 |
| `invariant` | Domain Layer | `src/contexts/example/domain/invariants/business-name.ts` | `assertBusinessName` | 跨狀態轉移皆須成立的條件需要單獨命名。 | 對違規狀態丟出可辨識的錯誤；合法狀態可繼續操作。 |
| `factory` | Domain Layer | `src/contexts/example/domain/factories/business-name.ts` | `createBusinessName` | 模型的建立規則需要統一於一個建構入口。 | 每個傳回物件均通過建立規則，失敗的候選物件不會交給呼叫端。 |
| `domain-service` | Domain Layer | `src/contexts/example/domain/services/business-name.ts` | `type BusinessName` | 一項領域運算涉及多個模型，並具有獨立業務名稱。 | 可使用領域資料測試結果，無須登入、路由或資料庫。 |
| `domain-event` | Domain Layer | `src/contexts/example/domain/events/business-name.ts` | `type BusinessName`、`recordBusinessName` | 模型需要記錄已成立的事實，供後續業務反應使用。 | 快照函式隔離呼叫端的原始資料。具名事件保留建立時的事實，建立事件不觸發投遞。 |
| `domain-policy` | Domain Layer | `src/contexts/example/domain/policies/business-name.ts` | `type BusinessName` | 一組領域事實需要經過具名政策得出業務判斷。 | 相同事實與同一政策得到相同決策，拒絕原因可由結果型別表達。 |
| `specification` | Domain Layer | `src/contexts/example/domain/specifications/business-name.ts` | `type BusinessName`、`allBusinessName` | 同一條業務選擇條件需要重用或組合。 | 多項條件全部成立時才接受候選者。 |
| `repository-interface` | Domain Layer | `src/contexts/example/domain/repositories/business-name.ts` | `type BusinessName` | 聚合需要在領域語言中表達依根識別載入及保存的能力。 | 替代實作均能重讀同一聚合，且缺少識別時有明確結果。 |
| `ui` | Driving Adapters · 可用於靜態展示 | `src/contexts/example/ui/business-name.tsx` | `BusinessName` | 由 Context 擁有領域互動，按需組合 src/shadcn 的官方元件，讓頁面傳入操作或顯示內容。 | 傳入不同的模型，從渲染結果讀到相應內容；呈現期間沒有提交命令。 |
| `http` | Driving Adapters | `src/contexts/example/adapters/in/business-name.server.ts` | `createBusinessName` | 對外 HTTP 契約需要解析 Request、呼叫現有用例並映射 Response 時使用。 | 原生 Route handler 收到的 Request 經解碼後傳給用例，回傳 presenter 產生的狀態碼與本文。 |
| `rest` | Driving Adapters | `src/contexts/example/adapters/in/business-name.server.ts` | `createBusinessName` | 對外 HTTP 契約包含資源路徑參數時，將參數與請求轉譯為現有用例輸入。 | 資源 ID 取自路由 params；解碼失敗時用例沒有被呼叫，成功時回傳協定定義的 Response。 |
| `graphql` | Driving Adapters | `src/contexts/example/adapters/in/business-name.server.ts` | `createBusinessName` | GraphQL 欄位需要將參數與可信的請求 Context 轉譯成用例輸入時使用。 | 不同請求各自傳入 resolver context；參數驗證失敗時不呼叫用例。 |
| `line` | Driving Adapters | `src/contexts/example/adapters/in/business-name.server.ts` | `createBusinessName` | LINE 事件已驗簽、分派後，將事件 Context 轉譯給操作用例。 | 事件 ID 與可信會話資料保留在轉譯輸入，處理失敗回到既有投遞機制。 |
| `cli` | Driving Adapters | `src/contexts/example/adapters/in/business-name.server.ts` | `createBusinessName` | CLI 提供獨立的參數解析與輸出格式，沿用同一操作用例。 | 傳入引數陣列即可執行；輸入錯誤與用例錯誤向命令入口傳遞。 |
| `controller` | Driving Adapters | `src/contexts/example/adapters/in/business-name.ts` | `createBusinessName` | 入口需要把傳輸輸入轉譯並交給用例時使用。 | 只把解碼通過的輸入交給一次用例呼叫，保留用例結果。 |
| `presenter` | Driving Adapters · 可用於靜態展示 | `src/contexts/example/adapters/in/business-name.ts` | `type BusinessName` | 用例結果有協定或畫面專屬的表示方式時使用。 | 對相同用例結果產生預期的輸出表示，轉譯期間不修改結果。 |
| `event-consumer` | Driving Adapters | `src/contexts/example/adapters/in/business-name.server.ts` | `createBusinessName` | 收到上游事件時，解碼訊息並等待用例完成後才確認。 | 用例拒絕時不確認訊息；成功時才依收到的 delivery 確認一次。 |
| `transport-dto` | Driving Adapters · 可發布型別 · 可用於靜態展示 | `src/contexts/example/adapters/in/business-name.ts` | `type BusinessName` | 傳輸格式具有自己的欄位名稱或版本時明定邊界資料型別。 | 呼叫端以具名欄位型別編譯；輸入驗證由對應的傳輸 parser 負責。 |
| `transport-mapper` | Driving Adapters · 可用於靜態展示 | `src/contexts/example/adapters/in/business-name.ts` | `type BusinessName` | 外部欄位與本地用例語彙不同，需要明確轉譯。 | 測試以一筆外部資料確認本地輸入的欄位、單位與識別。 |
| `repository` | Outbound Ports · 可發布型別 | `src/contexts/example/application/ports/out/business-name.ts` | `type BusinessName` | 用例需要依聚合識別讀回或保存同一來源模型時定義輸出埠。 | 依 ID 能讀回剛保存的聚合；缺少資料可與儲存失敗區分。 |
| `gateway` | Outbound Ports · 可發布型別 | `src/contexts/example/application/ports/out/business-name.ts` | `type BusinessName` | 用例需要對外請求並取得具型別的結果時定義輸出埠。 | 以符合簽章的替代實作執行用例，錯誤可傳回呼叫端。 |
| `publisher` | Outbound Ports · 可發布型別 | `src/contexts/example/application/ports/out/business-name.ts` | `type BusinessName` | 用例需要將已決定的事件交付給外界時定義發布契約。 | 發布回傳值能區分成功交付與遭拒；投遞策略由具體實作提供。 |
| `clock` | Outbound Ports · 可發布型別 | `src/contexts/example/application/ports/out/business-name.ts` | `type BusinessName` | 業務行為取決於目前時刻，且需要可控制的時間來源。 | 注入固定時刻後，同樣的用例輸入產生可重複結果。 |
| `persistence` | Driven Adapters / Infrastructure | `src/contexts/example/adapters/out/business-name.server.ts` | `createBusinessName` | 儲存表示與聚合不同，需要用具體讀寫及 mapper 實作用例的 Repository 埠。 可用 `--implements repository`。 | 保存、重讀後得到相同識別及狀態；找不到的資料保持缺失。 |
| `integration` | Driven Adapters / Infrastructure | `src/contexts/example/adapters/out/business-name.server.ts` | `createBusinessName` | 本地用例使用外部能力，需要把請求與結果在兩套契約之間轉譯。 可用 `--implements gateway`。 | 具名 Integration 收到轉譯後請求，用例收到本地結果型別。 |
| `data-mapper` | Driven Adapters / Infrastructure | `src/contexts/example/adapters/out/business-name.ts` | `type BusinessName` | 持久化格式與本地模型演進方式不同，需要集中還原與序列化。 | 一次 serialize 和 restore 保留模型識別、值與版本。 |
| `api-client` | Driven Adapters / Infrastructure | `src/integrations/example/business-name.server.ts` | `createBusinessName` | 具名外部 API 需要共享傳輸及回應解碼時使用。 | 請求、取消訊號及 HTTP 狀態保留給呼叫方的解碼器，傳輸失敗會拒絕。 |
| `event-publisher` | Driven Adapters / Infrastructure | `src/contexts/example/adapters/out/business-name.server.ts` | `createBusinessName` | 將所屬 Context 的事件轉為外部訊息，透過具名傳輸服務交付。 可用 `--implements publisher`。 | 訊息保留事件的必要資訊；傳輸拒絕時發布者也回報拒絕。 |
| `queue` | Driven Adapters / Infrastructure | `src/integrations/example/business-name.server.ts` | `createBusinessName` | 具名佇列保存等待交付的訊息，確認交付由傳輸層提供。 | enqueue 成功代表訊息已交由提供者接收；遭拒時呼叫端可辨識。 |
| `outbox` | Driven Adapters / Infrastructure | `src/contexts/example/adapters/out/business-name.server.ts` | `createBusinessName` | 同一筆業務提交需要可靠紀錄待送事件時，在原交易內附加 outbox 紀錄。 | 傳入原交易與事件，寫入失敗可隨交易回滾；重送依事件識別去重。 |
| `object-storage` | Driven Adapters / Infrastructure | `src/integrations/example/business-name.server.ts` | `createBusinessName` | 具名儲存平台以鍵持久化不透明位元組。 | 寫入後依鍵讀回相同位元組；缺失與儲存服務故障可辨識。 |
| `logging` | Driven Adapters / Infrastructure | `src/integrations/example/business-name.server.ts` | `createBusinessName` | 具名觀測平台接收具層級的診斷訊息。 | 紀錄一次事件時保留層級與訊息，敏感業務資料由呼叫端排除。 |
| `metrics` | Driven Adapters / Infrastructure | `src/integrations/example/business-name.server.ts` | `createBusinessName` | 具名觀測平台記錄量測數值及指標名稱。 | 儀表接收具名指標與實際量測值。 |
| `tracing` | Driven Adapters / Infrastructure | `src/integrations/example/business-name.server.ts` | `createBusinessName` | 具名觀測平台需要追蹤一段非同步操作的範圍。 | 成功時回傳原值，失敗時保留原錯誤，兩者都結束追蹤。 |
| `composition-root` | Composition Root | `src/contexts/example/composition/business-name.server.ts` | `createBusinessName` | 入口需要把外部實作接到用例，再將已組裝的用例交給 adapter。 | 替換依賴後，透過同一入口操作可觀察到替換的實作。 |
| `dependency-injection` | Composition Root | `src/contexts/example/composition/business-name.server.ts` | `createBusinessName` | 在組裝邊界將具體依賴綁定到函式，讓內層只接受它需要的型別。 | 綁定後呼叫者只傳入業務參數，結果與直接注入相同。 |
| `bootstrap` | Composition Root | `src/contexts/example/composition/business-name.server.ts` | `createBusinessName` | 可執行入口需要建立應用、啟動服務並交回生命週期控制。 | 啟動依序組裝及開啟服務，將啟動結果（例如停止函式）交給宿主。 |
