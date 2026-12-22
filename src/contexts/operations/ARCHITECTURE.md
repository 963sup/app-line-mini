# Operations 實作邊界與命名

本頁供 Codex 在 Operations 定位責任、選擇檔案和規劃重構。
一般功能與修復沿用「現行」規則。只有明確授權的架構遷移才使用「目標」章節。
新增一個資源類別、改檔名、移交業務決策是三個可以分開驗收的變更。

## 現行決策與權威

先讀適用的 AGENTS.md，再查[領域地圖](../domain-map.md)與[啟用登錄](../strategy.json)。
Operations 是 L2 子領域。以誰能拒絕一次狀態轉換判斷 L3 所有者。

- [Resource](../../../docs/domain/resource.model.md) 管理資產與容量。
  現行分類為 Human、Financial、Physical、Information、Intangible。
  人力容量與某人實際工作多久是不同事實。各類資源分別維護計量、版本及證據。
- [Workforce](../../../docs/domain/workforce.model.md) 判定出勤、移動與工時。
  已有排班、已配置人力或已簽到，都不足以單獨推導應付薪資。
- Payroll 仍為 planned。未啟用前不新增 payroll 前綴、公開 API 或薪資結算寫入。
- Governance 提供治理資格與授權事實。Collaboration 的 Repository 是使用場域，
  負責儲存庫及地點設定。持有 Repository ID 不代表有權使用其資源。
  依操作取得有效資格，依[集合登錄](../collections.json)確認每一筆寫入的權威。

跨界先查[依賴矩陣](../../../docs/development/architecture.md)與公開契約。
同一目錄內的兩個所有者仍有邊界。禁止以直接匯入對方私有模型或讀寫對方集合代替契約。

## 現行分層與依賴

從使用者意圖找已發布的 operation ID，再找接收請求的 Adapter、正式用例、
決定結果的模型與負責寫入的 Port。執行順序和原始碼匯入方向分開檢查。

### domain

純業務決策，無 SDK、HTTP、資料庫或呈現相依。按需要選擇 aggregate、entity、
vo、policy、specification、service、factory、repository、event。
以必須同時成立的規則劃分聚合。領域事件描述所有者已接受的事實。
不因多種類別都能「配置」就建立共用 Resource 聚合。

### application

command 協調授權、讀取、領域決策、交易與重送。query 取得授權範圍內的讀取結果，
read-model 表達查詢投影。handler 消費事件。只有多個用例確實共用流程才抽 service。
交易嘗試內重新讀取會影響寫入的事實，使用同一交易範圍完成條件寫入。
不要跨重試保存交易物件、開巢狀交易或在可能重跑的回呼內送訊息。

### contracts

以 contract 定義穩定操作和輸入輸出，以 schema 表達可驗證結構。
對外發布的 integration-event 與內部 event 分開演進。檔案改名不改 operation ID。
依消費者選取既有 API，僅匯出有使用者的具名符號。

- [public](contracts/resource-public.api.ts) 提供公開的業務契約。
- [client](contracts/resource-client.api.ts) 提供客戶端可用的介面，避免帶入伺服器實作。
- [application](contracts/resource-application.api.ts) 提供正式用例給組裝端。
- [persistence](contracts/resource-persistence.api.ts) 提供持久化整合所需介面。

Workforce 沿用自身同名角色的入口。四種 API 用 owner 命名，不為每個分類再建一套。

### ports

- inbound 的 in-port 表達意圖、可信任的執行者、輸入、結果與拒絕條件。
  簡單入口直接重用具名用例。多個入口共用同一用例時，先檢查是否已有足夠的契約。
- outbound 的 out-port 由需要外部能力的消費者定義。說明讀寫範圍、版本、
  排序、游標、原子性及重送語意中適用的項目。先複用既有 repository 契約。
  以 BudgetStore 等能力命名，避免將 Firestore 型別暴露給用例。

### adapters

- inbound 將 HTTP、TanStack Server Functions 或訊息入口轉為正式操作。
  在入口驗證協定與身分來源，解析輸入，映射結果。路由保留 URL 註冊。
  LINE 與 Telegram 的平台意圖由各自入口轉換，共用業務決策，分別驗證投遞。
- outbound 實作消費者要求的 Port，處理紀錄映射、條件寫入、供應商錯誤與逾時。
  外部寫入結果未知時，先確認能安全重送。共用 SDK 留在 Infrastructure，
  Bootstrap 注入實作。Application 與 Domain 不直接建構 Adapter。

## 現行路徑與追蹤範例

[路徑解析器](../../../scripts/operation/operation-context-path.tool.ts)要求 domain、
application、contracts 及各方向 ports 的檔案直接放在該層。
使用小寫 kebab-case 的 `<owner>-<concept>.<role>.ts`。分類可包含在 concept 中。
[命名檢查](../../../scripts/check/check-naming.tool.ts)目前要求 Adapter 保留分組目錄。

以預算調整為例，依下列線索追蹤同一操作。每一步先查既有符號與引用。

1. [Server Function](adapters/inbound/functions/resource/financial/budget/budget.functions.ts)
   用[預算契約](contracts/resource-budget-budget.contract.ts)解析資料並帶入可信任身分。
2. 經 Bootstrap 找到[預算用例](application/resource-operate-budget.command.ts)，
   查[預算聚合](domain/resource-financial-budget.aggregate.ts)如何決定調整。
3. 對照[依賴契約](ports/outbound/resource-budget-dependencies.out-port.ts)與
   [Firestore 實作](adapters/outbound/persistence/resource/firestore/resource-budget.server.ts)，
   驗證版本、收據與交易。查詢另見[預算治理](application/resource-budget-governance.query.ts)。
4. 驗收時給定有效資格、足夠容量及正確版本，確認父子預算一致。
   再以超額或過期版本請求，確認沒有部分寫入。重送同一成功請求不得再次扣減。

出勤從[場次用例](application/workforce-operate-participation.command.ts)與
[場次模型](domain/workforce-attendance-participation.aggregate.ts)追蹤。
驗證有效定位簽到後只有一個進行中場次，無有效場次時簽退遭拒。
調整 Repository 地點時回到 Collaboration，圍欄判斷留在 Workforce。

## 目標方案（尚未啟用）

將企業資源分類作為跨層搜尋詞。先區分業務對象，再決定所有者。
以下前綴只適用於已完成相應治理變更的 Resource 能力。

- `resource-workforce-` 表達人力供給、資格與可用容量。出勤裁決仍用 workforce，
  直到領域地圖與正式契約完成移交。
- `resource-finance-` 表達資金、預算及費用。由 financial 統一詞彙時保留金額與版本語意。
- `resource-physical-` 表達實體設備、材料、保管及預約。
- `resource-information-` 表達文件、固定版次、知識與引用證據。
- `resource-technology-` 候選範圍為可配置的運算、模型與代理執行能力。
  先釐清與現行 Intangible、Channel 的額度與採用決策，避免兩處扣抵。
- `resource-intangible-` 目標聚焦授權、使用權益及智慧財產。
  同一 AI 服務的運算能力、內容、授權與費用可分別引用同一服務識別碼。

只有跨類別共享同一決策、拒絕條件與生命週期，才考慮省略分類。
不得按清單預建空模型、目錄或一對一包裝。

### 目標扁平化範例

以預算為例，保留分層與方向，移除 Adapter 內的業務和技術子目錄。
以下是命名示例，不是現有檔案清冊。API 入口仍維持 owner 層級。

```text
domain/resource-finance-budget.aggregate.ts
application/resource-finance-adjust-budget.command.ts
application/resource-finance-budget.query.ts
contracts/resource-finance-budget.contract.ts
contracts/resource-finance-budget.schema.ts
ports/inbound/resource-finance-budget.in-port.ts
ports/outbound/resource-finance-budget-store.out-port.ts
adapters/inbound/resource-finance-budget.functions.ts
adapters/inbound/resource-finance-budget.http.server.ts
adapters/outbound/resource-finance-budget-firestore.server.ts
```

Command 使用動詞與對象。Query 表達讀取目的。Port 使用業務能力。
入口以協定後綴區別，出口在需要辨別實作時加入供應商，保留執行環境後綴。
不同操作若會同名，加入有業務意義的動詞或限定詞。保留原子操作邊界，
不因示例名稱拆分既有交易。

### 遷移與驗收順序

1. 先以[資源規則](../../../docs/domain/resource.invariants.md)和
   [工時規則](../../../docs/domain/workforce.invariants.md)確認預期結果。
   涉及行為變更時先建立可重現反例與獨立 Oracle，涵蓋允許、拒絕、衝突與重送。
2. 依 TypeScript 符號引用盤點公開入口、Bootstrap、消費端、集合、測試與路徑工具。
   若移交所有權，先確認決策、資料與事件的唯一寫入者，再同步調整登錄、模型和規則。
3. 先為新舊路徑、錯誤方向、非法角色及未啟用 owner 建立命名回歸案例。
   同步更新解析器、產生器、依賴規則和清冊。不可放寬檢查來容納任意路徑。
4. 逐一遷移完整用例及引用，移除舊入口與重複實作。確認 URL、operation ID、
   授權、版本及重送結果符合契約。更新本頁現行路徑與導覽。
5. 執行 `pnpm check:docs`、`pnpm check:dependencies` 與受影響的契約、行為測試。
   依變更風險補做型別檢查、Oracle 校準與變異驗證。靜態命名通過不能證明交易正確。
