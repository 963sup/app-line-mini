# DDD × Hexagonal Architecture · V3

**先選邊界，再選元件。** 本參考架構以單一 Order 限界上下文示範如何把業務決策連到程式與測試。七區是導覽方式，並非七個必建模組。以 [元件目錄](COMPONENTS.md) 選型，修改 [設定](architecture.yaml)，依 [追溯矩陣](TRACEABILITY.md) 驗收。查閱 [實作規則](AGENTS.md) 前先保留專案既有規則。

## 01　戰略設計｜哪些決策值得自行建模？

示例假設商城的競爭優勢在訂單受理規則。分類取決於商業策略。子領域描述問題，Bounded Context 界定一套模型的適用範圍，兩者沒有固定的一對一關係。

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Market["商城 · 業務問題"] --> Core["核心 · 訂單受理"]
    Market --> Support["支援 · 出貨協調"]
    Market --> Generic["通用 · 身分識別"]
    Core -.-> Orders["Order Context"]
    Support -.-> Ship["Fulfillment Context"]
    Generic -.-> Auth["Identity Context"]
```

## 02　Context Map｜誰擁有哪個詞？

此圖是目標整合情境。箭頭由契約上游指向下游，並未在範例中部署跨服務整合。Order 團隊擁有訂單狀態，Fulfillment 團隊擁有出貨狀態。外部識別碼須在邊界轉譯，禁止共用可寫入的訂單資料表。

<a id="diagram-02"></a>

```mermaid
flowchart TD
    I["Identity · 上游"] -->|Subject| ACL["Order · 防腐層"]
    ACL --> O["Order · 訂單"]
    O -->|Published Language| F["Fulfillment · 出貨"]
```

| 共通語言       | Order 的定義                     | 邊界及驗收                     |
| -------------- | -------------------------------- | ------------------------------ |
| OrderId        | 既有草稿的非空識別碼             | 不等於 ShipmentId              |
| Draft          | 尚可提交的訂單，允許商品數量為零 | 空草稿不得提交                 |
| Submitted      | 已受理，數量為正整數             | 不代表已付款或已出貨           |
| OrderSubmitted | 提交成功的領域事實               | 本例只回傳事實，不發布整合訊息 |

若啟用整合，另訂 OrderAcceptedV1，僅傳 eventId、orderId、quantity，約定版本相容性、重送去重與失敗復原。對外契約由雙方審查。

## 03　分層選用總圖｜保留 V2 原圖

實線只表示概念相鄰。每組詞彙可分開選用。第 07 區在邊界外。程式依賴見 06。

<a id="diagram-03"></a>

```mermaid
flowchart TD
    subgraph BC["Bounded Context"]
        direction TB

        UL["Ubiquitous Language"]

        subgraph DA["01 · Driving Adapters"]
            direction TB
            DA1["UI · HTTP · REST · GraphQL · LINE · CLI"]
            DA2["Controller · Presenter · Event Consumer"]
            DA3["Transport DTO · Mapper"]
        end

        subgraph IP["02 · Inbound Ports"]
            direction TB
            IP1["Use Case Interface"]
            IP2["Command Port · Query Port"]
            IP3["Input Contract"]
        end

        subgraph APP["03 · Application Layer"]
            direction TB
            A1["Application Service · Use Case"]
            A2["Command · Query · Handler"]
            A3["DTO · Mapper · Authorization · Validation"]
            A4["Unit of Work · Transaction Boundary"]
            A5["Process Manager · Saga · Idempotency"]
            A6["Read Model · Projection · Event Handler"]
        end

        subgraph DOM["04 · Domain Layer"]
            direction TB
            subgraph AGG["Aggregate"]
                AR["Aggregate Root"]
                EN["Entity"]
                VO["Value Object"]
                INV["Invariant"]
            end

            D1["Factory · Domain Service"]
            D2["Domain Event · Domain Policy"]
            D3["Specification · Repository Interface"]
        end

        subgraph OP["05 · Outbound Ports"]
            direction TB
            O1["Repository · Gateway"]
            O2["Event Publisher · Message Publisher"]
            O3["Clock · ID Generator"]
            O4["Unit of Work · External Service Interface"]
        end

        subgraph INF["06 · Driven Adapters / Infrastructure"]
            direction TB
            I1["Persistence · Integration · Data Mapper"]
            I2["Database Client · API Client"]
            I3["Event Publisher · Message Broker"]
            I4["Cache · Queue · Outbox · Object Storage"]
            I5["Logging · Metrics · Tracing"]
        end

        UL ~~~ DA
        DA --- IP
        IP --- APP
        APP --- DOM
        DOM --- OP
        OP --- INF
    end

    subgraph CR["07 · Composition Root"]
        C1["Dependency Injection · Bootstrap"]
        C2["Configuration · Wiring · Lifecycle"]
    end

    BC ~~~ CR
```

## 04　領域模型｜誰維護一致性？

<a id="diagram-04"></a>

```mermaid
classDiagram
    class Order {
        +OrderId order_id
        +int quantity
        +Status status
        +submit() Order
    }
    class OrderId {
        +str value
    }
    class OrderSubmitted {
        +OrderId order_id
        +int quantity
    }
    Order "1" *-- "1" OrderId
    Order ..> OrderSubmitted : successful transition
```

Order 是唯一聚合根，也是 Entity。OrderId 是值物件。submit 回傳新狀態，提交用例於成功儲存後回傳 OrderSubmitted。一次操作只修改一個聚合。跨聚合只傳識別碼。範例以單一數量代表商品總件數。

## 05　Ports & Adapters｜什麼可被替換？

<a id="diagram-05"></a>

```mermaid
flowchart TD
    CLI["CLI"] --> IN
    Test["測試驅動"] --> IN
    subgraph Core["Application Core"]
        IN["SubmitOrder · Inbound Port"] --> UC["Submit · Use Case"]
        UC --> D["Order.submit"]
        UC --> OUT["Orders · Outbound Port"]
    end
    OUT --> M["Memory"]
    OUT --> S["SQLite"]
```

上圖表示可行的執行路徑。一次只注入一個儲存實作。兩端皆能替換，Domain 無需知道 SQL 或命令列。

## 06　程式依賴｜箭頭指向被引用的模組

<a id="diagram-06"></a>

```mermaid
flowchart TD
    R["bootstrap.py"] --> CLI["cli.py"]
    R --> A["application.py"]
    R --> M["memory.py"]
    R --> S["sqlite_store.py"]
    CLI --> P["ports.py"]
    A --> P
    A --> D["domain.py"]
    P --> D
    M --> D
    S --> D
    M -.->|符合 Orders| P
    S -.->|符合 Orders| P
```

虛線是 Python Protocol 的結構相容關係。Submit 也以結構相容方式提供 SubmitOrder。此例由應用層擁有 Orders。若將契約移至 Domain，須同步改動依賴檢查，不可複製第二份介面。

## 07　執行互動｜提交已有草稿

<a id="diagram-07"></a>

```mermaid
sequenceDiagram
    participant C as CLI
    participant U as Submit
    participant P as Orders
    participant D as Order
    C->>U: submit(order_id)
    U->>P: get(order_id)
    P-->>U: draft
    U->>D: submit()
    alt 合法草稿
        D-->>U: submitted
        U->>P: save(submitted)
        P-->>U: committed
        U-->>C: OrderSubmitted
    else 空草稿或重複提交
        D-->>U: ValueError
        U-->>C: 拒絕，無寫入
    end
```

找不到訂單拋出 KeyError。儲存失敗時不回傳事件。此範例為單一寫入者，讀取與寫入未包在同一交易。多寫入者需加版本檢查或適當鎖定。需可靠對外發布時再評估同交易 Outbox、重試與消費端去重。

## 08　生命週期｜不允許的操作

<a id="diagram-08"></a>

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Submitted : submit [quantity > 0]
    Draft --> Draft : empty rejected
    Submitted --> Submitted : duplicate rejected
```

自迴圈表示拒絕後狀態維持原樣。重複提交會報錯，沒有提供同一請求重播成功結果的保證。

## 橫切責任與上線前提

| 位置       | 本例            | 導入正式系統前                       |
| ---------- | --------------- | ------------------------------------ |
| 輸入端     | 本機 CLI        | 驗證身分、解析格式、限制輸入大小     |
| 用例       | 提交草稿        | 檢查資源授權、交易及重試語意         |
| 領域       | 驗證狀態、數量  | 與領域專家確認實際規則               |
| 外部實作   | 記憶體與 SQLite | 契約、併發、故障、復原及資料遷移測試 |
| 啟動與維運 | 注入儲存實例    | 機密管理、記錄遮罩、指標、追蹤與告警 |
