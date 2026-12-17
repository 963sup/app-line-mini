# Operation Contract

## 路徑責任總覽

來源維護契約，HTTP／RPC 共用；入口身分驗證不替代來源資格。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Operation Contract"]
    Root --> N1["OperationContract · ID／authentication／input／output"]
    Root --> N2["OperationDispatch · 具名輸入輸出"]
    Root --> N3["operationOutputFor · 結果映射"]
    Root --> N4["HTTP Metadata · 方法及路徑（適用時）"]
```

[現行架構 · 服務端 Query 與 Command](../../../docs/development/architecture.md#服務端-query-與-command)

- Context 的 contracts/operations → operationId 與 Standard Schema v1 輸入輸出；operationId 與 Standard Schema v1 輸入輸出 → Context 及 Adapter 沿用 Valibot；Context 及 Adapter 沿用 Valibot → v.InferInput 原始資料。
- Context 及 Adapter 沿用 Valibot → v.InferOutput 轉換結果；HTTP 的 method、path、status 描述成功回應 → 共用 Composition 與用例；RPC → 共用 Composition 與用例。
- 共用 Composition 與用例 → 回傳前驗證 output。

Application 與 Domain 不依賴傳輸契約。既有授權與錯誤狀態由原入口及用例維護。

範例見 [Repository 契約](../../contexts/repository/contracts/operations/repository/read-public-container.contract.ts)、[HTTP](../../routes/api/handlers/repository/repository/read-public-container.http.server.ts) 與 [RPC](../../routes/functions/repository/repository/read-public-container.functions.ts)。

從專案根目錄執行：

```sh
pnpm scaffold:operation repository list-labels --id=repository.label.list --authentication=required --status=200 --transport=both --method=GET --rpc-method=GET --path=/api/repositories/labels --dry-run
```

Context 與 operation 使用 kebab-case。支援 http、rpc、both。移除 --dry-run 後建立檔案。初始 Schema 拒絕所有輸入，HTTP 回傳 404。接入正式用例之前須完成授權、輸入與輸出驗證及驗收測試。

### 依呼叫者選擇方法

伺服器驗證身分與資源授權。

- 外部呼叫用 Server Route 資源路徑。GET 讀取、POST 建立或提交、PATCH 局部更新、PUT 完整替換、DELETE 刪除。
- TanStack Server Function 用原生 POST，純讀取亦可選 GET。

`--method` 指定 HTTP 方法，`--rpc-method` 指定 RPC 方法（預設 POST）。同一路徑已有具名 handlers 時，CLI 在同一 Route 追加新方法；方法衝突時停止。路徑參數使用 TanStack 的 `$name`，在 shell 中以單引號保留字面值。

```sh
pnpm scaffold:operation repository read-label --id=repository.label.read --authentication=required --status=200 --transport=both --method=GET --rpc-method=GET --path='/api/repositories/$repositoryId/labels/$labelId' --dry-run
pnpm scaffold:operation repository rename-label --id=repository.label.rename --authentication=required --status=200 --transport=both --method=PATCH --rpc-method=POST --path='/api/repositories/$repositoryId/labels/$labelId' --dry-run
```

HTTP Adapter 應從 TanStack 的 params、query 或 body 組成契約輸入。資源識別以 URL 為準，完成操作時依用例設定成功狀態碼。RPC Adapter 以相同 Schema 驗證 data。兩者均須在回傳前驗證用例輸出。具名分派與固定回應共用 `operationOutputFor` 的 Schema 選擇規則，解析與執行由 Adapter 負責。

Scaffold 使用 `--module=<業務模組>` 指定入站位置。省略時使用 Context 名稱，適用於容器本身的操作。HTTP 路徑及方法獨立指定。

### 操作識別、存取與驗收

新 ID 使用 `context.resource.action`，resource 與 action 使用業務詞彙及 lowerCamelCase。明確傳入 `--id`；同名檔案位於不同模組時可描述不同資源。ID 跟隨用例，移動檔案或改名時保留字面值。已發布的既有 ID 保留原拼法。HTTP method + path 識別端點，同一資源路徑由一個 TanStack Route 接線，可登記多個方法。檔案路徑僅用於定位來源。

`--authentication=required` 表示伺服器從請求驗證身分後交給用例執行資源授權。`anonymous-allowed` 表示用例允許匿名操作者，仍須驗證資源是否可見。Contract 的宣告記錄政策；實際權限由可信憑證與用例決定。Scaffold 的兩個 never Schema 與拒絕回應代表尚未接線。

HTTP 的 `--status` 必須明確指定；純 RPC 省略。使用 contractJsonEndpoint 的 JSON 入口由 Schema 驗證請求與結果，以 http.status 回傳成功，204 清空 body，既有拒絕結果保留其錯誤碼。RPC 使用原生 Server Function 並驗證相同業務結果。

`pnpm check:contracts` 核對具名契約 ID、端點與接線。`pnpm check:api-docs` 核對索引同步。兩者都不能證明用例允許或拒絕某一個操作者，授權與實際回應須由操作入口測試覆蓋。

擴充已實作的操作時使用同一個 ID、業務模組與身分政策，指定新增的 transport。Scaffold 由原傳輸的實際 handler 追到具名 Composition，預覽和寫入使用同一份計畫；錯誤契約、不同用例或需要手動映射的輸入會產生診斷。新增傳輸的依據與協定例外記錄於[操作清冊](../../../docs/development/operations.md#傳輸入口與意圖的雙向對照)。

已發布的分派端點可用同一份契約檔案維護多個 Operation ID。以 [Project 收錄與解除 Issue](../../contexts/project/contracts/operations/project-item/manage-issue-items.contract.ts) 為例，每個 action 有自己的 input 與 output，HTTP 與 RPC 以原請求選擇結果 Schema。兩個 ID 共用一次 HTTP method／path 登記。以任一 ID 重跑 Scaffold 都會核對既有接線；擴充需要自訂分派的傳輸時須明確實作映射。

### 業務操作粒度

- MUST 由來源 Context 以 Resource、Action、適用 Scope、Authorization、Policy 與可觀察結果定義具名意圖。Command 保持完整業務交易；Query 不改變業務事實。
- MUST 將「與」「或」、manage、handle 等複合名稱視為審查訊號，而非機械式拆檔規則。同一交易不變量可包含多個狀態變更；合法同域分派可以共用 transport，但須逐一驗證輸入及結果。
- MUST NOT 以跨 Context 的通用 CRUD 或 kind/action 交叉乘積作為新業務契約。既有相容分派需先拒絕無效組合，並按實際用例遷回來源契約；保留已發布行為。
- MUST 明確區分已可執行的操作、僅有正式頁面的入口、API-only 與尚未實作。
- MUST NOT 以名稱合併或共用傳輸掩蓋未接線的操作；逐一核對具名 ID 的實際執行入口。

### 既有解析器遷移

仍有消費者的舊解析器可經 `parsedResourceInput`（`core/resource/input.ts`） 組成具名 Schema。各資源／意圖先宣告自己的輸入欄位，再由來源解析器執行既有正規化與拒絕規則，Adapter 必須驗證同一具名契約的結果。此純技術橋接不持有業務分派、資源歸屬或授權政策；新操作優先直接使用來源 Schema。已發布別名不得為同一業務意圖建立重複權威 ID。

資源欄位的 Valibot 接線限既有 `core/resource/input.ts` 的准入範圍，來源操作的正規化由 Context 提供；`core/operation` 保持框架中立，不擴大 Core 的套件白名單。

### 操作清冊防退化

全庫操作清冊（包含 Project）須對應來源具名契約或明確登記的相容協定。已發布的平台協定與相容轉接由 `check:contracts` 逐項核對。每項保留協定須交代傳輸責任及來源；新增業務意圖須登記來源具名契約。

[輸入形狀檢查](record.ts) 只排除非物件、陣列與 null。欄位檢查、平台驗證與業務授權仍由各自的入口與來源負責。
