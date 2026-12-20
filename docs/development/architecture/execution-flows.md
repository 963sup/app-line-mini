# Execution flows

<a id="執行流程"></a>

Before choosing a collaboration pattern, decide whether the current operation can report success while another effect is still pending.

| Required outcome                                                         | Collaboration pattern                                           | Failure semantics                                                                              |
| ------------------------------------------------------------------------ | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Only source-defined types or pure decisions are needed                   | Use an approved pure contract                                   | No remote calls or data access rights.                                                         |
| A decision or operation result from another source is needed immediately | [Synchronous call](#同步呼叫)                                   | Decide whether to proceed based on the source’s rejection, conflict, or unknown outcome.       |
| If either side fails, neither change may persist                         | [Shared transaction](#共同交易)                                 | Commit together or roll back everything. Never send two sequential commands from the frontend. |
| Other capabilities react independently after the source commits          | [Integration events and reliable delivery](#整合事件與可靠投遞) | Preserve the source fact. Retry delivery to unfinished subscriptions.                          |
| Users can complete steps separately and handle partial success           | [UI Workflow](../architecture.md#職責與驗收矩陣)                | Show confirmed results for each step. Reread before deciding whether to retry.                 |

<a id="服務端-query-與-command"></a>

## Server-side Queries and Commands

Transport entry points validate input and check identity requirements against the [operation contract](../../../src/core/operation/README.md). Anonymous queries expose only the public scope explicitly defined by the contract.

<a id="diagram-09"></a>

```mermaid
flowchart TD
    A["Inbound Adapter verifies identity evidence"] --> B["Bootstrap injects Principal and source capabilities"]
    B --> S{"Source use case checks principal, permissions, and state"}
    S -->|Failed| R["Reject without writing changes or success events"]
    S -->|Query approved| Q["Limit results and coverage to permitted disclosures"]
    S -->|Command approved| C{"Recheck eligibility and version before commit"}
    C -->|Failed| R
    C -->|Passed| W["Commit under the source contract"]
    Q --> T["Transport entry point validates output and maps the response"]
    W --> T
    R --> T
```

`Principal` represents a server-verified identity. `Actor` describes who performs the operation in the use case and whom they represent. Transport fields `subject` and `expectedSubject` only check the session and cannot designate a trusted identity. Operation authentication metadata describes entry requirements. The source retains resource authorization decisions. Maintain existing Valibot schemas, Standard Schema interfaces, and compatible response formats according to the [operations guide](../operations.md).

Queries never write business facts. On conflict, commands reread according to the source contract. For example, [invitation redemption](../../../src/contexts/governance/iam/model.md#邀請與核銷) has several conflict states. A timeout or lost response leaves the outcome unconfirmed. Reconcile using the original intent identifier. Never report success or retry with a new identifier without reconciliation.

**Targeting and revisions.** First confirm the record targeted by the operation. Different IDs, ownership generations, or group sources can share a revision. Matching versions only allow transition checks to proceed. Before incrementing an integer revision, use [canAdvanceVersion](../../../src/core/resource/resource-version.core.ts) to confirm the next version is safely representable or validate the complete new state. All linked records must pass together. The source determines initial versions, identical retries, historical receipts, and rejection outcomes. For example, points authorization allows resubmitting the same settings, while a closed expense review accepts no further review commands.

The [expense list](../../../src/contexts/operations/application/resource-read-expense-claims.query.ts) illustrates these responsibilities. Bootstrap binds current organization eligibility, data queries, and receipt checks. Finance determines which claims are visible and uses the same [independent review rule](../../../src/contexts/operations/domain/resource-financial-expense-claim.model.ts) for lists and commands. The Feature consumes review eligibility, and the command rechecks it inside the transaction. The data layer paginates by scan position, so an empty filtered page can still have a next page.

<a id="跨-context-協作方式"></a>

## Cross-Context collaboration patterns

<a id="同步呼叫"></a>

### Synchronous calls

The consumer expresses its needs through a Port. Bootstrap injects the provider’s public use case or a named collaboration Adapter. The provider returns disclosable results under its own authorization rules and policies. The consumer then makes its own decision. When that decision depends on mutable source eligibility or versions, recheck them in the same transaction scope at commit. Waiting synchronously alone cannot guarantee atomicity.

In [group tool wiring](../../../src/bootstrap/operations/line-messaging/line-messaging-conversation-tools.server.ts), Resource.Intangible provides the [confirmed source](../../../src/contexts/communication/domain/channel-confirmed-item-confirmed-tools.model.ts) and Bootstrap injects destination use cases. Resource.Intangible manages confirmed dates and reminders. Project decides task adoption, Repository.Content decides announcement publication and Resource.Financial decides expense claims.

When confirmation and adoption form one commitment, pass the source reference within one transaction. If the destination rejects the operation, neither write survives. A later, independent refusal leaves previously committed evidence intact.

<a id="共同交易"></a>

### Shared transactions

[Project draft conversion (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project-item/convert-draft-issue.test.ts) illustrates a single intent with two fact owners. The [Feature](../../../src/app/features/project/project-item/project-convert-draft-issue.view.tsx) calls a [named RPC](../../../src/routes/functions/project/project-item/convert-draft-issue.functions.ts). After authentication and [composition shown in the static graph](../architecture.md#context-內部依賴), both owners participate in the same transaction attempt.

The transaction first checks ownership, version, draft, and existing inclusion. If conversion has already occurred, verify the original Issue and target repository, then return the original result or reject the request. Otherwise, Repository first checks eligibility to create an Issue in the target repository. Creating the Issue, updating the Project Item, and creating the link must all commit together or abort together.

Choose one transaction runner per consistency boundary. Bootstrap assembles dependencies, Infrastructure runs the transaction, and each source accesses data through Ports. Complete all required reads before any writes. On retry, the runner obtains fresh facts and preserves the original intent. [TransactionScope](../../../src/core/transaction/transaction-scope.core.ts) is valid only for the current attempt. Never nest transactions, retain transaction objects across attempts, or perform external platform side effects inside retryable callbacks.

The repository shares a single [Firestore runner](../../../src/infrastructure/integrations/firebase-admin/firestore/firebase-admin-native-transaction.server.ts). Bootstrap uses `firestoreUnitOfWork(db).run` for writable commands and `readFirestoreSnapshot` for read-only queries. Infrastructure Adapters, event delivery, and platform jobs use `runFirestoreTransaction` to obtain the transaction and Scope for the same attempt. Define separate completion and recovery conditions for effects spanning Firestore and external storage.

All Bootstrap transaction wiring passes only the TransactionScope for the current attempt. The respective persistence Adapters unwrap it for account and membership eligibility, project associations, personal expenses, Repository collaboration, and inboxes. This also applies to injected callbacks for Wiki permissions, Issue credentials, and retention checks before repository deletion. Deferred writes must execute while the original transaction remains valid. Named technical implementations obtain transactions internally for attachment writes, pinned revision queries, summary cursors and caches, dispatch jobs, and confirmed tasks, schedules, announcements, and expenses. The [announcement inbox](../../../src/contexts/collaboration/application/repository-read-announcement-feed.query.ts) limits candidates in Repository, verifies read access for each repository in the same snapshot, then compares personal receipts against the source generation and version. Keep downloads, model inference, and platform pushes outside retryable transactions. Recheck the source and version before commit. [Architecture tests](../verification/ast.md) cover direct calls, aliases, re-exports, and inferred transaction parameters.

<a id="整合事件與可靠投遞"></a>

### Integration events and reliable delivery

<a id="diagram-10"></a>

```mermaid
sequenceDiagram
    participant S as Source use case
    participant T as Source storage
    participant D as Dispatcher
    participant H as Named subscriber
    S->>T: Commit facts, integration events<br/>and pending deliveries atomically
    alt Source fails
        T-->>S: Roll back without success events
    else Source commits
        T-->>S: Source changes committed
        D->>T: Read pending delivery records
        D->>H: Deliver using the same event ID for retries
        H->>H: In a separate transaction, read the event<br/>and progress, deduplicate and recheck eligibility
        alt Success
            H->>H: Commit effects or queued jobs together<br/>with the acknowledgment or next-page cursor
        else Failure
            H->>H: Roll back the attempt.<br/>Keep progress and source facts.
        end
        H-->>D: Commit once across concurrent attempts<br/>and report the result
    end
```

Domain Events stay with the source. When independent reactions are needed, the publisher defines an integration event. [Bootstrap](../../../src/bootstrap/events/bootstrap-repository-event-bus.server.ts) connects named handlers, and the [Event Bus](../../../src/infrastructure/messaging/event-bus/repository/event-bus-repository-event-bus.server.ts) tracks delivery per subscription. If an external service accepts a request but its response is lost, use an idempotency key or reconcile according to the protocol. Keep unconfirmed outcomes pending reconciliation. [Redelivery verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/retry-repository-events.test.ts)
