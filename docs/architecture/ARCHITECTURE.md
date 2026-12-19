# DDD × Hexagonal Architecture · V3

**Choose boundaries before components.** This reference architecture uses a single Order Bounded Context to illustrate how business decisions connect to code and tests. The seven sections are navigational, not seven mandatory modules. Select from the [component catalog](COMPONENTS.md), change the [configuration](architecture.yaml), and verify against the [traceability matrix](TRACEABILITY.md). Preserve existing project rules before consulting the [implementation rules](AGENTS.md).

<a id="01　戰略設計哪些決策值得自行建模"></a>

## 01 Strategic design | Which decisions are worth modeling ourselves?

The example assumes that the store's competitive advantage lies in order acceptance rules. Classification depends on business strategy. A subdomain describes a problem; a Bounded Context defines where a model applies. There is no fixed one-to-one relationship.

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Market["Store · Business problem"] --> Core["Core · Order acceptance"]
    Market --> Support["Supporting · Fulfillment coordination"]
    Market --> Generic["Generic · Identity"]
    Core -.-> Orders["Order Context"]
    Support -.-> Ship["Fulfillment Context"]
    Generic -.-> Auth["Identity Context"]
```

<a id="02　context-map誰擁有哪個詞"></a>

## 02 Context Map | Who owns each term?

This diagram depicts the target integration scenario. Arrows point from upstream contract owners to downstream consumers; the example does not deploy cross-service integration. Order owns order status and Fulfillment owns shipment status. Translate external identifiers at the boundary; do not share writable order tables.

<a id="diagram-02"></a>

```mermaid
flowchart TD
    I["Identity · Upstream"] -->|Subject| ACL["Order · Anticorruption Layer"]
    ACL --> O["Order · Order management"]
    O -->|Published Language| F["Fulfillment · Shipping"]
```

| Ubiquitous language | Order definition                                       | Boundary and acceptance                                                 |
| ------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------- |
| OrderId             | Nonempty identifier of an existing draft               | Not a ShipmentId                                                        |
| Draft               | An order eligible for submission; quantity may be zero | Empty drafts cannot be submitted                                        |
| Submitted           | Accepted, with a positive integer quantity             | Does not imply payment or shipment                                      |
| OrderSubmitted      | Domain fact of successful submission                   | This example returns the fact without publishing an integration message |

If integration is enabled, define OrderAcceptedV1 separately, carrying only eventId, orderId and quantity. Agree on version compatibility, redelivery deduplication and failure recovery. Both parties review the external contract.

<a id="03　分層選用總圖保留-v2-原圖"></a>

## 03 Layer selection overview | Original V2 diagram retained

Solid lines indicate conceptual adjacency only. Each group of terms can be selected independently. Section 07 is outside the boundary. See 06 for code dependencies.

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

<a id="04　領域模型誰維護一致性"></a>

## 04 Domain model | Who maintains consistency?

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

Order is the sole aggregate root and is also an Entity. OrderId is a Value Object. submit returns the new state; the submission use case returns OrderSubmitted after successful persistence. One operation modifies only one aggregate. Only identifiers cross aggregate boundaries. The example uses one quantity for the total number of items.

<a id="05　ports--adapters什麼可被替換"></a>

## 05 Ports & Adapters | What can be replaced?

<a id="diagram-05"></a>

```mermaid
flowchart TD
    CLI["CLI"] --> IN
    Test["Test driver"] --> IN
    subgraph Core["Application Core"]
        IN["SubmitOrder · Inbound Port"] --> UC["Submit · Use Case"]
        UC --> D["Order.submit"]
        UC --> OUT["Orders · Outbound Port"]
    end
    OUT --> M["Memory"]
    OUT --> S["SQLite"]
```

The diagram shows possible execution paths. Inject only one storage implementation at a time. Both ends can be replaced; Domain need not know about SQL or the CLI.

<a id="06　程式依賴箭頭指向被引用的模組"></a>

## 06 Code dependencies | Arrows point to referenced modules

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
    M -.->|Conforms to Orders| P
    S -.->|Conforms to Orders| P
```

Dashed lines indicate structural compatibility with Python Protocol. Submit also provides SubmitOrder through structural compatibility. Here the application layer owns Orders. If the contract moves to Domain, update dependency checks accordingly; do not duplicate the interface.

<a id="07　執行互動提交已有草稿"></a>

## 07 Runtime interaction | Submit an existing draft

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
    alt Valid draft
        D-->>U: submitted
        U->>P: save(submitted)
        P-->>U: committed
        U-->>C: OrderSubmitted
    else Empty draft or duplicate submission
        D-->>U: ValueError
        U-->>C: Rejected, no write
    end
```

An unknown order raises KeyError. Failed persistence returns no event. This example has a single writer; reads and writes are not enclosed in one transaction. Multiple writers require version checks or appropriate locking. Evaluate a transactional Outbox, retries and consumer deduplication if reliable external publication is required.

<a id="08　生命週期不允許的操作"></a>

## 08 Lifecycle | Disallowed operations

<a id="diagram-08"></a>

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> Submitted : submit [quantity > 0]
    Draft --> Draft : reject empty order
    Submitted --> Submitted : reject duplicate submission
```

Self-loops indicate that rejection leaves the state unchanged. Duplicate submission raises an error; replaying the same request is not guaranteed to return the successful result.

<a id="橫切責任與上線前提"></a>

## Cross-cutting responsibilities and production prerequisites

| Location                 | This example                 | Before production adoption                                        |
| ------------------------ | ---------------------------- | ----------------------------------------------------------------- |
| Input                    | Local CLI                    | Verify identity, parse format, limit input size                   |
| Use case                 | Submit draft                 | Check resource authorization, transactions and retry semantics    |
| Domain                   | Validate status and quantity | Confirm actual rules with domain experts                          |
| External implementation  | Memory and SQLite            | Contract, concurrency, failure, recovery and data migration tests |
| Bootstrap and operations | Inject storage instance      | Secret management, log redaction, metrics, tracing and alerts     |

## Strategic decision

Keep modular-monolith transaction scope independent of path depth. Consumer ports name upstream facts. No sibling domain imports. [ADR-0003](adr/0003-strategic-boundaries.md) · [Current and target map](../../src/contexts/domain-map.md)
