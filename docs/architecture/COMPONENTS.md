<a id="架構元件選用目錄"></a>

# Architecture component selection catalog

Enter the case-sensitive identifiers from the tables below in the corresponding fields of [architecture.yaml](architecture.yaml). Select each item independently, from zero to many per layer. Selecting a type does not prescribe an instance count. All seven section fields are required; an empty list means no selection.

## 00 · Bounded Context

Use name for the boundary name and ubiquitous_language to enable ubiquitous language rules. Put other patterns in bounded_context.patterns.

| When to select                                            | Identifier                                              |
| --------------------------------------------------------- | ------------------------------------------------------- |
| Describe collaboration among multiple boundaries          | ContextMap, ContextMappingPattern                       |
| Isolate external models or offer a stable public protocol | AntiCorruptionLayer, PublishedLanguage, OpenHostService |

## 01 · Driving Adapters — driving_adapters

| When to select                              | Identifier                                                    |
| ------------------------------------------- | ------------------------------------------------------------- |
| Receive interactions, requests or schedules | UI, HTTP, CLI, Webhook, Scheduler                             |
| Specify external communication methods      | REST, GraphQL, gRPC, WebSocket, LINE                          |
| Receive events or messages                  | EventConsumer, MessageConsumer                                |
| Handle presentation and request dispatch    | Controller, Presenter, Resolver                               |
| Isolate transport formats                   | TransportDTO, Mapper, Serializer                              |
| Check identity and input format             | Authentication, Middleware, SchemaValidation, InputValidation |

## 02 · Inbound Ports — inbound_ports

| When to select                             | Identifier                                     |
| ------------------------------------------ | ---------------------------------------------- |
| Provide use case or service entry points   | UseCaseInterface, ApplicationServiceInterface  |
| Separate read, write or event entry points | CommandPort, QueryPort, EventHandlingInterface |
| Specify input and output types             | InputContract, OutputContract                  |

## 03 · Application Layer — application

| When to select                                               | Identifier                                                |
| ------------------------------------------------------------ | --------------------------------------------------------- |
| Coordinate one or more use cases                             | ApplicationService, UseCase                               |
| Explicitly model commands, queries and handlers              | Command, Query, Handler, CommandHandler, QueryHandler     |
| Map use case inputs and outputs                              | DTO, Mapper                                               |
| Verify use case preconditions and permissions                | Authorization, PermissionCheck, Validation                |
| Coordinate multiple changes or define atomic operation scope | UnitOfWork, TransactionBoundary                           |
| Manage long-running processes or compensation                | ProcessManager, Saga                                      |
| Handle retries or duplicate deliveries                       | Idempotency, Deduplication                                |
| Provide dedicated query data                                 | ReadModel, Projection                                     |
| Respond to domain or integration events                      | EventHandler, DomainEventHandler, IntegrationEventHandler |
| Create external events or dispatch messages                  | IntegrationEvent, Mediator, Dispatcher                    |

## 04 · Domain Layer — domain

| When to select                                                   | Identifier                                               |
| ---------------------------------------------------------------- | -------------------------------------------------------- |
| Define domain concepts by identity or value                      | Entity, ValueObject                                      |
| Maintain consistency within a transaction                        | Aggregate, AggregateRoot, Invariant                      |
| Encapsulate complex creation rules                               | Factory, FactoryMethod                                   |
| Express cross-object behavior and decision criteria              | DomainService, DomainPolicy, Specification, BusinessRule |
| Record business facts and failures                               | DomainEvent, DomainError, DomainException                |
| Domain owns aggregate access contracts                           | RepositoryInterface                                      |
| Restrict state transitions or reconstruct aggregates from events | StateMachine, DomainState, EventSourcedAggregate         |

## 05 · Outbound Ports — outbound_ports

| When to select                          | Identifier                                               |
| --------------------------------------- | -------------------------------------------------------- |
| Persist aggregates or access query data | Repository, QueryRepository                              |
| Invoke external capabilities            | Gateway, ExternalServiceInterface, NotificationInterface |
| Publish events or messages              | EventPublisher, MessagePublisher                         |
| Abstract transaction control            | UnitOfWork, TransactionManager                           |
| Control sources of time and identifiers | Clock, IDGenerator                                       |
| Abstract storage and caching            | ObjectStorageInterface, CacheInterface                   |
| Isolate identity security services      | PasswordHasher, TokenProvider                            |

## 06 · Driven Adapters / Infrastructure — driven_adapters

| When to select                                   | Identifier                                                           |
| ------------------------------------------------ | -------------------------------------------------------------------- |
| Implement persistence and model conversion       | RepositoryImplementation, ORM, DAO, DataMapper, PersistenceModel     |
| Select a database or cache                       | DatabaseClient, PostgreSQL, Firestore, MongoDB, Redis, InMemoryCache |
| Integrate external systems                       | HTTPClient, APIClient, SDK                                           |
| Implement message delivery                       | EventPublisher, MessageBroker, Queue, PubSub                         |
| Handle delivery consistency and failures         | Outbox, Inbox, Retry, CircuitBreaker                                 |
| Store files                                      | ObjectStorage, FileSystem                                            |
| Observe system behavior                          | Logging, Metrics, Tracing                                            |
| Integrate secret management or identity services | SecretManager, IdentityProvider                                      |
| Implement transactions, time and identifiers     | UnitOfWorkImplementation, SystemClock, UUIDGenerator                 |

## 07 · Composition Root — composition_root

| When to select                                | Identifier                                                         |
| --------------------------------------------- | ------------------------------------------------------------------ |
| Assemble instances and inject dependencies    | DependencyInjection, DependencyWiring, DIContainer                 |
| Configure startup                             | Bootstrap, Configuration, EnvironmentVariables, ModuleRegistration |
| Manage startup, shutdown and resource release | LifecycleManagement, GracefulShutdown                              |

<a id="搭配檢查"></a>

## Compatibility checks

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["Aggregate"] <-->|Pair| B["AggregateRoot is also an Entity"]
    C["EventSourcedAggregate"] --> A
    C --> D["EventStore"]
    E["RepositoryImplementation"] -->|Requires| F["outbound_ports.Repository"]
    G["domain.RepositoryInterface"] -->|Same contract| F
```

The root does not require a separate child entity. Distinguish identical names by layer, such as the EventPublisher Port and Adapter. A single atomic operation can provide a TransactionBoundary; evaluate UnitOfWork when coordinating multiple changes. Command and Query can be selected independently without implying separate databases or event sourcing.

<a id="v3-選型與分類"></a>

## V3 selection and classification

Component names are selection vocabulary, not a file list. The seven lists in architecture.yaml specify the capabilities selected for this example. The additional entries below are also included in the Schema.

| Field                    | Additional options                                                                  |
| ------------------------ | ----------------------------------------------------------------------------------- |
| bounded_context.patterns | Partnership, SharedKernel, CustomerSupplier, Conformist, SeparateWays, BigBallOfMud |
| driving_adapters         | TestAdapter                                                                         |
| domain                   | AggregateRoot, Entity, ValueObject                                                  |
| driven_adapters          | InMemoryRepository, SQLite, EventStore                                              |

BigBallOfMud only records existing boundary risks. The domain row reiterates common aggregate members and adds no new types. See TRACEABILITY.md for strategic pattern applicability.

| Category                   | Examples                              | Implementation                                                    |
| -------------------------- | ------------------------------------- | ----------------------------------------------------------------- |
| Model roles                | AggregateRoot, Entity                 | The same Order may fulfill both roles                             |
| Behavior and constraints   | Invariant, Idempotency, Authorization | Verify behavior in tests; similarly named classes are unnecessary |
| Contracts                  | UseCaseInterface, Repository          | Specify owners, operations, errors and compatibility tests        |
| Technologies and protocols | HTTP, SQLite, Firestore               | Place at the boundary and verify separation from the core         |
| Design patterns            | Saga, Outbox, Projection              | Document needs, failure recovery and costs first                  |
| Assembly techniques        | DependencyInjection                   | Explicit constructor parameters suffice                           |

<a id="參考方案的約束"></a>

### Reference solution constraints

The [compatibility checks](#搭配檢查) diagram shows the Schema's selection constraints. Both storage Adapters can coexist; select one at startup.

Manually review Saga compensation and failure strategies, Projection reconstruction sources, Outbox atomicity, and Idempotency keys and retention periods. Domain experts must confirm business semantics.

## Strategic decision

The L2 partition has no runtime entry point. Only registered L3 roots expose contracts. [ADR-0003](adr/0003-strategic-boundaries.md) · [Current and target map](../../src/contexts/domain-map.md)
