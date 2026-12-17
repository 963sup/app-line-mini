# 架構元件選用目錄

在 [architecture.yaml](architecture.yaml) 對應欄位填入下表的識別碼，大小寫須一致。每列各項可分別選用，每層可選零到多種。選用某類型不限定實例數量。七個分區欄位均必填，空清單表示未選用。

## 00 · Bounded Context

以 name 指定邊界名稱，以 ubiquitous_language 開關共通語言規範。其餘模式放在 bounded_context.patterns。

| 選用時機 | 識別碼 |
|---|---|
| 描述多個邊界的合作關係 | ContextMap, ContextMappingPattern |
| 隔離外部模型或提供穩定的公開協定 | AntiCorruptionLayer, PublishedLanguage, OpenHostService |

## 01 · Driving Adapters — driving_adapters

| 選用時機 | 識別碼 |
|---|---|
| 接收互動、請求或排程 | UI, HTTP, CLI, Webhook, Scheduler |
| 指定對外通訊方式 | REST, GraphQL, gRPC, WebSocket, LINE |
| 接收事件或訊息 | EventConsumer, MessageConsumer |
| 處理呈現與請求分派 | Controller, Presenter, Resolver |
| 隔離傳輸格式 | TransportDTO, Mapper, Serializer |
| 檢查身分與輸入格式 | Authentication, Middleware, SchemaValidation, InputValidation |

## 02 · Inbound Ports — inbound_ports

| 選用時機 | 識別碼 |
|---|---|
| 提供用例或服務入口 | UseCaseInterface, ApplicationServiceInterface |
| 分離讀寫或事件入口 | CommandPort, QueryPort, EventHandlingInterface |
| 明訂輸入輸出型別 | InputContract, OutputContract |

## 03 · Application Layer — application

| 選用時機 | 識別碼 |
|---|---|
| 協調一個或多個用例 | ApplicationService, UseCase |
| 明確建模命令、查詢與處理者 | Command, Query, Handler, CommandHandler, QueryHandler |
| 轉換用例輸入輸出 | DTO, Mapper |
| 驗證用例前置條件與權限 | Authorization, PermissionCheck, Validation |
| 協調多筆變更或定義原子操作範圍 | UnitOfWork, TransactionBoundary |
| 管理長流程或補償 | ProcessManager, Saga |
| 處理重試或重複交付 | Idempotency, Deduplication |
| 提供查詢專用資料 | ReadModel, Projection |
| 回應領域事件或整合事件 | EventHandler, DomainEventHandler, IntegrationEventHandler |
| 建立對外事件或分派訊息 | IntegrationEvent, Mediator, Dispatcher |

## 04 · Domain Layer — domain

| 選用時機 | 識別碼 |
|---|---|
| 以身分或值定義領域概念 | Entity, ValueObject |
| 維護交易內的一致性 | Aggregate, AggregateRoot, Invariant |
| 封裝複雜建立規則 | Factory, FactoryMethod |
| 表達跨物件行為與判斷條件 | DomainService, DomainPolicy, Specification, BusinessRule |
| 記錄業務事實與失敗 | DomainEvent, DomainError, DomainException |
| 領域擁有聚合存取契約 | RepositoryInterface |
| 限制狀態轉移或以事件重建聚合 | StateMachine, DomainState, EventSourcedAggregate |

## 05 · Outbound Ports — outbound_ports

| 選用時機 | 識別碼 |
|---|---|
| 儲存聚合或存取查詢資料 | Repository, QueryRepository |
| 呼叫外部能力 | Gateway, ExternalServiceInterface, NotificationInterface |
| 發布事件或訊息 | EventPublisher, MessagePublisher |
| 抽象交易控制 | UnitOfWork, TransactionManager |
| 控制時間與識別碼來源 | Clock, IDGenerator |
| 抽象儲存與快取 | ObjectStorageInterface, CacheInterface |
| 隔離身分安全服務 | PasswordHasher, TokenProvider |

## 06 · Driven Adapters / Infrastructure — driven_adapters

| 選用時機 | 識別碼 |
|---|---|
| 實作儲存與模型轉換 | RepositoryImplementation, ORM, DAO, DataMapper, PersistenceModel |
| 選擇資料庫或快取 | DatabaseClient, PostgreSQL, Firestore, MongoDB, Redis, InMemoryCache |
| 串接外部系統 | HTTPClient, APIClient, SDK |
| 實作訊息傳遞 | EventPublisher, MessageBroker, Queue, PubSub |
| 處理交付一致性與故障 | Outbox, Inbox, Retry, CircuitBreaker |
| 儲存檔案 | ObjectStorage, FileSystem |
| 追蹤系統行為 | Logging, Metrics, Tracing |
| 整合祕密管理或身分服務 | SecretManager, IdentityProvider |
| 提供交易、時間與識別碼實作 | UnitOfWorkImplementation, SystemClock, UUIDGenerator |

## 07 · Composition Root — composition_root

| 選用時機 | 識別碼 |
|---|---|
| 組裝實例與注入依賴 | DependencyInjection, DependencyWiring, DIContainer |
| 設定啟動流程 | Bootstrap, Configuration, EnvironmentVariables, ModuleRegistration |
| 管理啟停與資源釋放 | LifecycleManagement, GracefulShutdown |

## 搭配檢查

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["Aggregate"] <-->|成對| B["AggregateRoot 兼 Entity"]
    C["EventSourcedAggregate"] --> A
    C --> D["EventStore"]
    E["RepositoryImplementation"] -->|需要| F["outbound_ports.Repository"]
    G["domain.RepositoryInterface"] -->|同一契約| F
```

根無須另建子實體。同名項按層區分，如 EventPublisher 的 Port 與 Adapter。單次原子操作可提供 TransactionBoundary，多筆協調再評估 UnitOfWork。Command、Query 可分別使用，不隱含分庫或事件溯源。

## V3 選型與分類

元件名稱是選用詞彙，並非檔案清單。以 architecture.yaml 的七個清單指定本案取用的能力。下表新增項目也納入 Schema。

| 欄位 | 額外選項 |
|---|---|
| bounded_context.patterns | Partnership, SharedKernel, CustomerSupplier, Conformist, SeparateWays, BigBallOfMud |
| driving_adapters | TestAdapter |
| domain | AggregateRoot, Entity, ValueObject |
| driven_adapters | InMemoryRepository, SQLite, EventStore |

BigBallOfMud 僅記錄既有邊界風險。domain 列重述聚合常見成員，無新增類型。戰略模式的適用問題見 TRACEABILITY.md。

| 分類 | 例子 | 如何落實 |
|---|---|---|
| 模型角色 | AggregateRoot、Entity | 同一個 Order 可同時承擔兩種角色 |
| 行為與約束 | Invariant、Idempotency、Authorization | 用行為測試驗收，無須同名類別 |
| 契約 | UseCaseInterface、Repository | 指定擁有者、操作、錯誤、相容性測試 |
| 技術與協定 | HTTP、SQLite、Firestore | 放在邊界，檢查實作與核心分離 |
| 設計模式 | Saga、Outbox、Projection | 先記錄需求、失敗恢復與成本 |
| 組裝技術 | DependencyInjection | 顯式傳入建構參數即可 |

### 參考方案的約束

[搭配檢查](#搭配檢查)圖示為 Schema 的選型限制。兩個儲存 Adapter 可並列，啟動時選一個。

人工審查 Saga 的補償與失敗策略、Projection 的重建來源、Outbox 的原子性、Idempotency 的鍵與保留期。是否符合業務語意須由領域專家確認。
