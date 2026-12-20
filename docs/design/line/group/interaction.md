<a id="line-群組交互與資源範圍"></a>

# LINE group interaction and resource scope

[Current architecture · LINE integration and runtime constraints](../../../development/architecture.md#line-整合與執行環境約束)

LINE groups provide a resource operation entry point for users with linked LINE identities. Account owns group bindings and capability switches and resolves Firebase UID. IAM supplies eligibility. Resource.Human selects the participation target and owns the interaction receipt. Repository supplies source access and records accepted Activity and events. See [decision owners and collection checks](boundaries.md#root-collections-and-handover-conditions). LINE SDK Adapter verifies platform signatures and replies.

## Resource Scope

Each scope is located by `{ kind, id }`. The server resolves management permission using existing resource and ownership relationships.

| Resource     | ID                      | Binding management permission                                                          |
| ------------ | ----------------------- | -------------------------------------------------------------------------------------- |
| User         | Firebase UID            | Self                                                                                   |
| Enterprise   | Enterprise account ID   | Active Owner of account                                                                |
| Organization | Organization account ID | Active Owner of account                                                                |
| Team         | Existing named Team ID  | Active Owner of Enterprise or Organization owning the Team                             |
| Project      | Stable Project ID       | Current manager of personal or organization project                                    |
| Repository   | Stable Repository ID    | Self for personal repository, or active Organization Owner for organization repository |

Team identity follows owning account and instance. Repository uses existing Owner and `ownerGeneration`, ensuring that a transfer and transfer back still require rebinding. Enterprise/Organization relationships and Team assignments follow source models. Capabilities and bindings are configured independently in their own scopes.

Administrators configure binding and capabilities. Members must still pass current source authorization and geofence checks.

<a id="綁定與能力"></a>

## Bindings and capabilities

A resource may bind multiple groups, and a group may bind multiple resources. Each pairing has one record. First send the literal command "綁定" after a single native Bot mention at the start of the group message; the same Firebase account consumes the one-time proof within ten minutes. Until a valid pairing exists, only a native mention with exactly “綁定” may receive a reply. Other messages, including guest registration, remain silent. The link opens the project, existing repository or new repository choice. Help lists only currently authorized actions. Personal preferences remain private. Proof must explicitly identify the bind operation and be unused. Legacy group ID lookup records cannot authorize a binding. Binding enables the group; administrators enable required capabilities individually.

After the bot leaves, departure time invalidates all earlier lookups. Settings can show departure status; rejoin and perform lookup before rebinding. Disablement retains settings; unbinding deletes the pairing. After disablement, departure, transfer or public eligibility changes, pending Issue closure notifications recheck before sending.

Capability Registry limits capabilities by supported resource types. Current capabilities include check-in and checkout for organization Repositories, plus Issue closure notification for public, unarchived organization Repositories. Check-in/out follows source permissions and location geofences. Other resources can manage bindings; their capability lists are empty for now.

<a id="執行與一致性"></a>

## Execution and consistency

<a id="diagram-01"></a>

```mermaid
flowchart TD
  UI[Resource settings] --> Binding[Group binding and capabilities]
  LINE[LINE events] --> Webhook[Signature verification and event parsing]
  Webhook --> Identity[Resolve LINE identity]
  Identity --> Scope[Check group and binding]
  Binding --> Scope
  Scope --> Human{Eligible target?}
  Human -->|None or ambiguous| Deny[Safe prompt]
  Human -->|Check in or out| Link[MINI App link]
  Human -->|Break| Source[Request break decision]
  Deny --> Audit[Record outcome and stage reply]
  Link --> Audit
  Source --> Audit
  Audit --> Reply[Send after commit]
```

The literal commands "簽到" (check-in) or "簽退" (checkout) locate Repositories in the source group that were effective at event time, remain usable now, and are authorized for the actor. With one candidate, reply with a MINI App link for location capture and confirmation. If multiple candidates exist, append Repository ID to the command. Chat alone never writes attendance. Movement selects a permitted destination before location-based check-out and ends on location-based check-in there. The 取消移動 shortcut opens a private confirmation for the current actor. Cancellation keeps the departure check-out and creates no check-in. Missing identity, inactive bindings and denied access are silent. A denial during the source transaction retains the audit outcome without staging a reply. Pending attendance replies pin authorized binding revisions and recheck the LINE identity, presence and current repository eligibility before each send. Unscoped legacy pending jobs expire without delivery.

### Interaction outcomes

| Input after verification                                             | Committed with the interaction receipt                                   | Separate decision                                                                                    |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| Authenticated check-in or check-out with one permitted target        | `open-app` and pending reply                                             | MINI App rechecks identity, source eligibility, location and pairing before a new attendance commit. |
| Eligible break request                                               | Source result and pending reply, including any accepted break transition | Delivery cannot change the result.                                                                   |
| Missing identity or no eligible target | No reply. A source receipt is retained only if the transaction ran                                   | No participation change.                                                                             |
| Ambiguous targets | Ask for a repository ID only while multiple authorized targets remain. | No participation change. |
| Duplicate destination and event                                      | No second receipt, reply or participation effect                         | Delivery retries use the existing delivery state.                                                    |

A failed transaction leaves no partial writes. The LINE inbox tracks the pending reply independently of the later MINI App operation. Deduplicate by LINE destination and `webhookEventId`. Audits retain source group, Firebase UID, resolved resource, capability, action, event time and outcome. Fields stay empty when unresolved or no unique target. Existing inbox tracks LINE reply status subject to reply token expiry.

[Account charter](../../../domain/iam.model.md#scope) · [Integration guide](../../../development/integrations/line/group.md)

<a id="責任與資料所有權"></a>

## Responsibilities and data ownership

| Boundary                 | Authoritative data and responsibility                                                                                                                                                                                      |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account                  | `lineGroupBindings`, `lineGroupBindingChanges`, `lineGroupLookups`, `lineGroupDepartures`. Binding and capability windows.                                                                                                 |
| Repository inbox         | `notificationThreads`, `repositorySubscriptions`. Personal inbox, subscriptions and group delivery policy for Issue closure.                                                                                               |
| Account/IAM              | Account supplies LINE-to-Firebase UID mapping and account facts; IAM evaluates source permission under existing policy.                                                                                                    |
| Resource.Human           | Own `lineGroupInteractions` and decide participation eligibility. Select unique actionable target by current binding, Bot presence and source eligibility; coordinate atomic commit of interaction receipt and reply work. |
| Repository               | Source access, accepted Activity and Repository events.                                                                                                                                                                    |
| Bootstrap/Infrastructure | Bootstrap places operations, authorization and Ports in the same transaction; Infrastructure implements Firestore and LINE signature verification, parsing, formatting and delivery.                                       |

Group binding and interaction collections retain original names and document keys. Binding settings are written in the transaction consuming lookup proof; source operations and external LINE reply delivery are tracked separately. Repository emits Issue closure events, reads bindings through Account and rechecks eligibility before scheduling and sending.

<a id="diagram-02"></a>

```mermaid
flowchart TD
  Route[HTTP and LINE webhooks] --> Bootstrap
  Bootstrap --> Account
  Bootstrap --> IAM
  Bootstrap --> Repository
  Store[Firestore binding Adapter] -->|Persistence contract| Account
  Bootstrap --> Human[Resource.Human]
  Line[LINE messaging Adapter] -->|Pure check-in intent contract| Human
  Human -->|Binding facts contract| Account
  Repository -->|Read binding contract| Account
```

| Interface                  | Existing connection                                                                                                                                                                                  |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LINE Group Chat            | Check-in/checkout text maps to `GroupCheckInIntent`; Resource.Human resolves unique actionable resource using bindings and Repository source eligibility. Check-in and check-out return an app link. |
| MINI App                   | Manage bindings. Confirm location and participation through the authorized Activity entry.                                                                                                           |
| LINE 1:1 Chat/Postback     | Existing account-linking entry integrates independently with Account.                                                                                                                                |
| Rich Menu/Quick Reply/Flex | LINE messaging interface carries URI or Postback and enters MINI App or Webhook by actual action.                                                                                                    |

[LINE Webhook event and action specifications](https://developers.line.biz/en/reference/messaging-api/)

<a id="六邊形橋接現行接線與驗收目標"></a>

### Hexagonal bridge: current wiring and acceptance targets

Distinguish control flow and static dependency with [hexagonal dependency rules](../../../development/architecture.md#bridgeinbound-port-與-outbound-port). Group Binding is not a new Interaction Context. Binding has a sole write authority, one-time lookup, capability window and invalidation history, not merely technical routing. LINE group presence is required channel evidence, not a source Grant.

| Named stage              | Current authority or implementation (actual entry points)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Inbound Adapter          | [Webhook receive](../../../../src/interfaces/webhooks/line/line-receive.server.ts) verifies signatures before parsing; [group-events](../../../../src/contexts/communication/adapters/inbound/line/line-group-events.adapter.ts) and [group-command](../../../../src/contexts/communication/adapters/inbound/line/line-group-command.adapter.ts) normalize source, event and check-in intent; RPC/HTTP parses [Account Operation](../../../../src/contexts/communication/contracts/channel-ownership-manage-group-binding.contract.ts).                                                                                                                |
| Inbound Port/Application | [Account settings use case](../../../../src/contexts/communication/application/channel-manage-line-group.command.ts) manages scoped bindings; [Resource.Human interaction use case](../../../../src/contexts/operations/application/workforce-group-check-in.command.ts) selects a unique actionable target and records the outcome. Repository records Activity only after an accepted source operation and decides [group notifications](../../../../src/contexts/collaboration/application/repository-line-group-issue-closed.handler.ts). |
| Consumer Outbound Port   | [GroupBindingSettings](../../../../src/contexts/communication/ports/outbound/channel-group-binding-settings.out-port.ts) defines settings reads/writes; Resource.Human named use case callbacks define required deduplication, binding, source authorization, execution, receipts and reply work; [GroupNotificationSources](../../../../src/contexts/collaboration/ports/outbound/repository-group-notification-sources.out-port.ts) defines source facts needed for delivery.                                                                                   |
| Bootstrap                | [Settings](../../../../src/bootstrap/operations/line-messaging/line-messaging-line-group-notifications.server.ts), [group check-in](../../../../src/bootstrap/operations/line-messaging/line-messaging-line-group-interaction.server.ts), [Conversation](../../../../src/bootstrap/operations/line-messaging/line-messaging-line-conversation.server.ts) and [Issue notification](../../../../src/bootstrap/operations/repository/repository-line-group-delivery.server.ts) compose source authorization, data and the same transaction.                                                                 |
| Outbound Adapter         | [Account binding persistence](../../../../src/contexts/communication/adapters/outbound/persistence/channel/firestore/channel-line-group-bindings.server.ts) performs conditional writes and joint consumption; [Resource.Human receipt persistence](../../../../src/contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-group-check-in.server.ts) persist results; LINE Inbox/Outbox and Messaging runtime client implement transport and reliable delivery.                                                                                                                               |

<a id="交易與交付邊界"></a>

### Transaction and delivery boundaries

Group settings, check-in, Conversation batch collection and Issue delivery pass only opaque TransactionScope. Binding, receipts, conversation, Inbox and Outbox Adapters resolve native transactions within that attempt. Management use case passes one decision time to bind for lookup expiration, enablement and change records. Retries obtain time again; event time is stored separately. Account decides initial state and capabilities; Adapter performs conditional consumption and creates technical revisions.

Resource.Intangible collectAuthorizedBatch reads, authorizes and removes invalid snapshots or persists batch results in one transaction. LINE acknowledgeRead handles read protocol and failure diagnostics; read-ack failure does not change committed business outcomes. The [interaction outcome](#interaction-outcomes) determines which effects commit with the receipt and reply. Business rejection leaves only interaction outcome and corresponding prompt. Transaction failure rolls everything back; external delivery is post-commit.

Current lookup, departure and binding keys omit destination. Before expanding to multiple Bots, verify lookup, departure and redelivery isolation and existing key compatibility. Attachment archiving, digest scheduling and tool queries share source transaction scope; persistence obtains native transactions.

<a id="交互入口與驗收"></a>

## Interaction entry points and acceptance

Conversation Scope is chat origin (group or 1:1). Interaction Surface is the visible interface, including Rich Menu, Quick Reply, Flex and MINI App. Interaction Trigger is text, URI or Postback. Transport Adapter handles signature, HTTP or RPC boundaries. Message appearance does not change the business identity of actions.

| Entry                                    | Assessment                          | Execution and local acceptance                                                                                                                                                                                                                                                                                        |
| ---------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LINE Group Chat                          | Converged                           | Verify signature, parse text into Intent, filter by group and capability, confirm source authorization, then verify the handoff or break outcome. Integration tests cover success, redelivery, concurrency, revocation, capability disablement, unbinding, invalid resources, isolation and outcomes.                 |
| LINE 1:1 Chat                            | Appropriately independent           | Private registration obtains identity from the verified LINE event and profile. Firebase tests cover concurrency and redelivery.                                                                                                                                                         |
| Quick Reply                              | Appropriately independent           | Registration buttons carry the current draft identifier. The webhook and command worker share the [entry registry](../../../../src/bootstrap/operations/line-messaging/line-messaging-line-entries.server.ts).                                                                                                                                                                                                                                     |
| Postback                                 | Appropriately independent           | Only a verified confirmation or cancellation for a specific draft may change registration. Group check-in Postback is not implemented; current entry uses group text.                                                                                                                                                                                  |
| Rich Menu                                | Appropriately independent           | URI opens MINI App, text cells send text, switch cells switch menus through LINE. Render tests verify menus and action configurations.                                                                                                                                                                                |
| Flex Message                             | Appropriately independent           | LINE Adapter manages message format. Webhook tests verify Flex content preservation from inbox to worker.                                                                                                                                                                                                             |
| Webhook                                  | Converged                           | Transport Adapter verifies signatures and identifies events; participation intents go to Resource.Human. Webhooks partition delivery by destination and event ID.                                                                                                                                                     |
| MINI App                                 | Converged/appropriately independent | Binding settings go to Account. The location-confirmed Activity operation retains HTTP/RPC contracts and requestId. Recheck source eligibility even after a successful handoff. Authentication and general operations follow original Contexts. Playwright verifies activity-page reread after MINI App confirmation. |
| Production LINE, deployment and map keys | External environment blocker        | Local evidence covers simulation and rendering. Real-device actions, production deployment and cases requiring map test keys are separately accepted.                                                                                                                                                                 |

Group activity integration · Group activity journey · Webhook · Firebase identity · Rich Menu

Resource.Human defines `GroupCheckInIntent` and `GroupCheckInResult`. Even if binding lookup returns another group's candidates incorrectly, the use case checks event group first and then presence and participation eligibility. Event time gates the capability window. The subsequent confirmation independently checks the active session. LINE Adapter converts group results to text; MINI App returns business results per source Operation with its own login and request contract.

[Webhook and action specification](https://developers.line.biz/en/reference/messaging-api/) · [LINE event entry point](../../../../src/bootstrap/operations/line-messaging/line-messaging-line-webhook.server.ts) · [Repository activity](../../../../src/bootstrap/operations/repository/repository-activity.server.ts)

Group command results and message bodies are distinct data. Conversation determines scope, processing and deletion under [group message governance contract](message-policy.md). A manual opt-in summary entry exists; chat history browsing is not provided.

<a id="六種資源的綁定契約"></a>

## Binding contracts for six resource types

User is managed by self; Enterprise, Organization and Team use owning account management eligibility. Repository retains personal or organization management eligibility. Project contract identifies by Project ID, Project provides current Owner and creation generation, and IAM decides project management permissions in the same transaction. All six resource types share settings entry.

| Resource                                      | Configurable capabilities                                                        |
| --------------------------------------------- | -------------------------------------------------------------------------------- |
| User, Enterprise, Organization, Team, Project | Manage group pairing only                                                        |
| Repository                                    | check-in-out, issue-closed, further filtered by activity and notification policy |

Pairing is identified by group and full ResourceScope. Queries require reauthorization; additions consume time-limited lookup proof, disablement retains pairing, and rebinding after removal creates a new revision. Capability effective time and binding generation limit stale events. Dispatch stops and requires explicit target when multiple eligible targets exist. Binding, presence and capability switches cannot grant source operation permissions. Conversation policies separately determine group collection.

Dependencies: App → Account public contracts; Bootstrap → Account, source Context and IAM; Firestore Adapter implements Account Port. Settings pages share Query, Mutation and operation input. New types extend only identification, source resolution and authorization; register capabilities and source operations on demand.

Binding, unbinding and actual setting changes create lineGroupBindingChanges in the same transaction, with resource, group, Owner, actor, time and action. Queries, rejections and redelivery without state change create no change record.

<a id="設定入口與相容契約"></a>

### Settings entry and compatibility contracts

Settings pages for six resource types compose Interaction's `LineGroupNotifications`. Enterprise and Organization share account pages; Team opens the panel from team page or enterprise team list, depending on ownership. Component owns the single binding Query and Mutation, partitioning cache by actor, kind and ID. Same HTTP route parses `LineBindingInput`; all pairing reads and writes use `manageLineGroup` and the same Firestore Port. All binding commands require a resource scope. An enabled notification requires an explicit capability change. Conversation decides commands received at the same URL using its own policies.

New types must register identity in Core, provide source lookup and same-transaction authorization, specify supported capabilities in Capability Matrix and mount the shared panel on the resource settings page. Resolver denies unknown kinds, and type checks identify uncovered branches. Any new source operation remains owned by the source Context.
