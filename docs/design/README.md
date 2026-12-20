<a id="設計索引"></a>

# Design index

[Decision, source fact and verification trace](../architecture/adr/0009-decision-trace.md)

[Decision identity, authority and evidence](../architecture/adr/0006-semantic-evidence.md)

[Current architecture baseline](../development/architecture.md#現行架構基準) · [Overall dependency graph](../development/architecture.md#整體依賴圖) · [Cross-boundary dependency matrix](../development/architecture.md#跨邊界依賴矩陣)

Start with the [Domain Map](../../src/contexts/domain-map.md) to identify who owns each business fact, then verify permitted architectural dependencies. Design documents explain rationale and activation conditions; consult the [source charters](../../src/contexts/README.md) and [acceptance evidence](../development/architecture.md#變更與驗收) for delivery status.

<a id="主題導覽"></a>

## Topics

For cross-domain work, start with the decision that changes a record. A shared page or LINE message can involve several independent decisions.

- **Work from a file.** [Resource.Information](../domain/resource.invariants.md#ports-8) supplies the fixed revision. [Work planning](collaboration/work-planning.md#責任與依賴) traces the Repository evidence link and Project inclusion.
- **Attendance from a group.** [Interaction outcomes](line/group-binding-and-capabilities.md#interaction-outcomes) distinguish a receipt from attendance. [Resource.Human](../domain/workforce.model.md#domain-attendance-model-2) decides pairing before Repository records Activity.
- **A message becomes work.** Follow [collection and confirmation](line/group-message-policy.md), then [destination acceptance](line/group-responsibilities-and-acceptance.md#模組與串接). [Inbox state](collaboration/notification-threads.md) is independent of both.

### Platform and channel designs

- [Firebase session recovery and LINE sign-in](platform/session-recovery.md)

- Platform vision: apply GitHub collaboration and governance semantics to no-code enterprise operations, integrating people, finances, physical, informational and intangible resources. Versioned representations do not replace source-domain transactions or authorization. Retain business-meaningful names, remove software-development-specific constraints, and extend only for concrete operational needs. See the [Domain Map](../../src/contexts/domain-map.md) for current responsibilities. [Candidate domain model](platform/domain-model.md) · [Platform review proposal](platform/review.md)
- [Cross-context collaboration](collaboration/) · [Repository views](repository/reactive-views/) · [Insights specification](repository/insights/ui-spec.md)
- [LINE interaction guides and feature matrix](line/README.md)
- [C4 architecture diagrams](diagrams/c4/)

| Question                                                   | Design reference                                                                                                                                                                                                      | Architecture reference                                                                   |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| How do documents become work and align progress?           | [Work planning, axioms and acceptance](collaboration/work-planning.md)                                                                                                                                                | [Domain boundaries](../../src/contexts/domain-map.md)                                    |
| How do cross-resource reads preserve source permissions?   | [Global resources](collaboration/global-resource-views.md), [Notification threads](collaboration/notification-threads.md)                                                                                             | [Cross-context collaboration](../development/architecture.md#context-內部構件與跨域協作) |
| When do Repository views share, reread or invalidate?      | [Result contracts](repository/reactive-views/README.md), [Implementation paths](repository/reactive-views/paths.md), [Acceptance laws](repository/reactive-views/laws.md), [Insights](repository/insights/ui-spec.md) | [Reads, cache and rereads](../development/architecture.md#讀取快取與重讀)                |
| Which resources can LINE groups operate on?                | [Responsibility boundaries](line/group-responsibilities-and-acceptance.md), [Group interactions](line/group-binding-and-capabilities.md)                                                                                                                | [LINE integration](../development/architecture.md#line-整合與執行環境約束)               |
| When may messages be collected, committed and redelivered? | [Message governance](line/group-message-policy.md), [Conversation transactions](line/conversation-transactions-and-delivery.md)                                                                                                    | [Webhook receipt](../development/architecture.md#line-webhook-接收)                      |

<a id="圖解導覽"></a>

## Diagram navigation

Start with the source specification for each question. Designated code paths maintain only one overview diagram in their README. Source text and tests govern detailed acceptance.

| Question                                                                      | Start with these sources                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What happens when someone arrives at site B without checking out from site A? | [Cross-repository example](../domain/repository.model.md#domain-activity-cases-4) · [Redelivery reconciliation](../domain/repository.model.md#domain-activity-cases-3) · [Rejection reasons](../domain/repository.model.md#domain-activity-cases) · [Current geofence decisions](../domain/workforce.model.md#domain-attendance-model-8) · [Candidate Repository policy](../domain/repository.model.md#domain-geofence-cases-3) |
| What can movement and breaks currently do?                                    | [Movement and break rules](../domain/workforce.model.md#domain-attendance-model-3) · [Activity session evidence](../domain/repository.model.md#domain-activity-cases-5) · [Operation intent](../domain/repository.model.md#domain-action-cases-4) · [Workflow](../domain/repository.model.md#domain-actions-cases-11)                                                                                                                        |
| How are points handled after checkout?                                        | [Calculation](../domain/resource.model.md#domain-financial-disbursement-cases) · [Approval and execution](../domain/resource.model.md#domain-financial-disbursement-cases) · [Budget](../domain/resource.model.md#domain-financial-budget-cases) · [Reversal](../domain/resource.model.md#domain-financial-points-account-cases-1)                                                                                                                                              |
| What operations are permitted after binding a group?                          | [Roles and operations](line/group-binding-and-capabilities.md) · [Event time](../domain/channel.model.md#domain-group-binding-cases) · [Authorization revalidation](../domain/iam.model.md#domain-authorization-access-cases)                                                                                                                                                                                                                                                                                                            |
| How can work be traced from conversations?                                    | [Unsend and late events](line/group-message-policy.md#生命週期) · [Evidence and candidates](../domain/channel.model.md#domain-conversation-cases) · [Work item scheduling and boards](collaboration/work-planning.md) · [Promotion of included items](../domain/project.model.md#domain-planning-project-item-3)                                                                                                                                                                                                            |
| How can the platform be traced to transactions?                               | [Entrypoints](../../src/README.md) · [Wiring](../../src/bootstrap/README.md#spec-設計決策) · [Queries](repository/insights/ui-spec.md) · [Isolated deployment](../../src/environments/README.md)                                                                                                                                                                                                                                                                                                                                                                                         |

The [single Domain Module Map](../../src/contexts/domain-map.md#domain-module-map) defines current and candidate module scope. Architecture verification checks actual directories directly, without maintaining a manual module-count diagram.

<a id="依業務與模組找圖"></a>

### Find diagrams by business area and module

[Context entry points and four Bounded Contexts](../../src/contexts/README.md#diagram-overview) · [Domain Module Map](../../src/contexts/domain-map.md#domain-module-map) · [Repository-wide diagram catalog](diagrams/catalog.md). Each source README overview links to its charter, model, Ports and acceptance; no duplicate navigation by diagram type.

<a id="依來源找圖"></a>

### Find diagrams by source

Use the [diagram catalog](diagrams/catalog.md) to locate architecture and design diagrams by source document.

<a id="候選設計與外部參考"></a>

## Candidate designs and external references

- The [domain model](platform/domain-model.md) distinguishes current rules, GitHub references and candidate concepts. Check [domain modules](../development/architecture.md#領域模組) before adding responsibilities.
- [Platform review](platform/review.md) retains workflows and policy options not yet enabled.
- [Conversation capability adoption boundaries](line/conversation-transactions-and-delivery.md#能力採用邊界) records inactive capabilities, costs and acceptance conditions; collection scope remains governed by group message policy.

## Design review across contexts

For each visible action identify the actor, source operation, denial outcome and read model. Show membership, granted access, paired channels and subscriptions separately. Test the same screen after revocation and transfer. A disabled button cannot enforce authorization. Label future journeys with the [ADR state](../architecture/adr/0003-strategic-boundaries.md).
