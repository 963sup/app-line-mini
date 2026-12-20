<a id="共用核心層"></a>

# Shared Core Layer

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Carries only stable shared contracts with existing consumers; owns neither source business policies nor technical SDKs.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Thin Core · Shared pure contracts"]
    Root --> N1["authorization · subject binding"]
    Root --> N2["identity · Principal"]
    Root --> N3["event · Fact / Subscription"]
    Root --> N4["operation · Named contracts"]
    Root --> N5["query · Cursor / Title"]
    Root --> N6["resource · Ref / Scope / Version / Coordinates"]
    Root --> N7["time · UTC / Calendar Day"]
    Root --> N8["transaction · Scope / Unit of Work"]
```

Subpaths: [authorization](authorization/README.md#diagram-overview) · [event](event/README.md#diagram-overview) · [identity](identity/README.md#diagram-overview) · [operation](operation/README.md#diagram-overview) · [query](query/README.md#diagram-overview) · [resource](resource/README.md#diagram-overview) · [time](time/README.md#diagram-overview) · [transaction](transaction/README.md#diagram-overview).

Core provides shared types, protocols, and pure functions separated from execution frameworks. Source Contexts own business semantics and invariants, Infrastructure provides technical implementation, and Bootstrap assembles dependencies. Locate shared protocols and their consumers through the public entry points below.

<a id="開發基線"></a>

## Development Baseline

Start with one verifiable behavior: who requests what, and what can be observed when the request succeeds or is rejected? Select the following capabilities by use case.

| Development Question                            | Reusable Core Capability                                                                                           | Who Decides or Executes                                                                                                                                    |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who is operating? What does the request target? | Verified `Principal`, shared resource field parsing; use `ResourceScope` when existing scope terminology is needed | Server establishes trusted identity, source Context resolves resources, IAM and source policies determine permissions                                      |
| What can callers rely on?                       | External operations retain `OperationContract` to describe inputs, outputs, and authentication needs               | Source Context determines visible Query results, legal Command state transitions, and business-significant Events                                          |
| Which changes must succeed together?            | Use `UnitOfWork.run` to open a shared transaction; pass `TransactionScope` across Ports                            | Use case defines commit boundaries, Adapter executes transactions; verify rejections, rollback, and applicable retry outcomes from production entry points |

For example, opening All issues is a read. The entry point provides the verified viewer, and Repository defines which Issues concern the viewer and are readable. Developers can first define a case in which a direct invitee sees the Issue and no longer sees it on requery after revocation, then design the query. This capability can reuse identity and operation contracts without first implementing a generic Query.

When evaluating a new abstraction, try writing the same boundary case for each consumer. With `expectedVersion`, if one contract accepts zero as the initial version and another starts counting at one, they cannot directly share the same input constraint. Only behavior that can be verified jointly is a candidate for extraction; ownership still follows the placement decision tree below. This can be decided within existing use cases or tests.

Named commands belong to source use cases, while cross-transport contracts use OperationContract.

<a id="職責矩陣"></a>

## Responsibility Matrix

| Directory     | Ownership                                                                      | Not Responsible For                                                              |
| ------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| authorization | Compare request binding against verified subject                               | IAM roles, permissions, and specific resource authorization decisions            |
| event         | Source event identity, occurrence time, and version in the same stream         | Ownership of domain and integration events, reliable delivery implementation     |
| identity      | Principal and shared identity semantics                                        | LINE/Firebase credential verification, account mapping, Session                  |
| operation     | Cross-transport operation contract shape                                       | Named Operation ID, Schema, HTTP wiring, and business use cases                  |
| query         | Cursor input and continuation shapes                                           | Specific resource queries, projections, visibility, and UI cache                 |
| resource      | ResourceRef, shared resource field parsing, existing ResourceScope terminology | Actual resource ownership, lifecycle, and authorization                          |
| time          | Date validation, UTC day boundaries, and comparison coordinates                | Date ownership, timezone policies, and schedule or reminder lifecycle            |
| transaction   | Shared UnitOfWork and transaction scope protocols                              | Firestore Transaction, transaction lifecycle, and cross-domain business policies |

<a id="靜態依賴"></a>

## Static Dependencies

Verify against the [Cross-boundary Dependency Matrix](../../docs/development/architecture.md#跨邊界依賴矩陣), `AGENTS.md`, and [Architecture Check Guide](../../docs/development/verification/ast.md). Trace consumers with the same semantics from the named public files below. Existing Valibot usage resides in [Resource Input Parsing](resource/resource-input.core.ts).

<a id="內部構件分類"></a>

## Internal Component Classification

| Component       | Placement Rule                                                                                                                          |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Type / Value    | Types for already-shared semantics such as identity and resource scope; do not duplicate Domain Models                                  |
| Contract        | Stable protocol shapes shared across transports and Ports; named business contracts remain with Contexts                                |
| Schema / Parser | Shared format validation and deterministic conversion; does not determine identity authenticity, business eligibility, or authorization |
| Port            | Only proven cross-domain, technology-neutral protocols; default to actual consuming Context definition                                  |
| Pure Function   | Shared computation without I/O or specific policies                                                                                     |
| Shared Kernel   | Controlled exception for existing shared product semantics; must not become a collection of ownerless business models                   |

Prefer named files; do not create root types, utils, helpers, services, bus, or domain directories based on forms such as Type, Schema, or Port. result, error, pagination, idempotency, and concurrency are only possible capability categories; do not create them before actual need. Do not implement generic Command Bus, Query Bus, or Aggregate bases merely for CQRS or DDD formal completeness.

<a id="程式安置決策樹"></a>

## Code Placement Decision Tree

Specific business facts, policies, and invariants remain with source Contexts or named cross-domain contracts. First exclude SDKs, I/O, environment configuration, transaction wiring, subscription registration, routing, and presentation responsibilities.

- Existing cross-domain consumers or explicit repository-wide protocol? (No) → Retain original owner; Existing cross-domain consumers or explicit repository-wide protocol? (Yes) → Stable, pure shared semantics meeting admission criteria?; Stable, pure shared semantics meeting admission criteria? (No) → Retain original owner or redefine contract.
- Stable, pure shared semantics meeting admission criteria? (Yes) → Existing applicable Core capability?; Existing applicable Core capability? (Yes) → Use existing capability; Existing applicable Core capability? (No) → Review a new named Core protocol.

New or extracted Core components MUST have locatable actual cross-domain consumers or an explicit repository-wide protocol requirement; explain original owner, shared semantics, lawful consumers, public entry points, dependencies, and tests. MUST NOT extract solely because code is similar or anticipated to be reused. Prefer available source Context public contracts; if common product semantics genuinely require a Shared Kernel, jointly review under the governance rules below.

<a id="公開入口"></a>

## Public Entry Points

| File                                                                   | Existing Exports                                                                                                                | Semantics                                                                                                                                                                               |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [identity/principal.ts](identity/identity-principal.core.ts)                         | Principal                                                                                                                       | Representation of verified principal; subject is the current Firebase UID                                                                                                               |
| [operation/contract.ts](operation/operation-contract.core.ts)                         | OperationContract, OperationDispatch, OperationOutput, operationOutputFor                                                       | Generic operation contracts and published dispatch shapes                                                                                                                               |
| [resource/input.ts](resource/resource-input.core.ts)                                 | publicSearch, isResourceField, resourceFieldSchema, resourceSegmentSchema, asciiResourceIdSchema, resourceFields, expectedActor | Shared field, search, and session consistency input parsing                                                                                                                             |
| [resource/scope.ts](resource/resource-scope.core.ts)                                 | resourceKinds, ResourceScope                                                                                                    | Existing shared resource scope terminology                                                                                                                                              |
| [resource/version.ts](resource/resource-version.core.ts)                             | canAdvanceVersion, isImmediateVersionSuccessor                                                                                  | Whether a nonnegative integer version can safely increment and whether it is exactly the next version. Initial version, retry, and authorization rules are determined by source Context |
| [resource/ref.ts](resource/resource-ref.core.ts)                                     | ResourceRef, sameResourceRef, resourceRefKey                                                                                    | Precise identification, matching, and tuple keys within the source namespace                                                                                                            |
| [resource/namespace.ts](resource/resource-namespace.core.ts)                         | Namespace, NameBindings, parseUsername, parseSlug, namespaceEntry, planNameChange, resolveName                                  | Public names, scoped keys, name reservation, and single-redirect decisions                                                                                                              |
| [resource/location.ts](resource/resource-location.core.ts)                           | RepositoryItemLocation, parseResourceNumber, repositoryPath                                                                     | Resource locations and URL number parsing                                                                                                                                               |
| [authorization/expected-subject.ts](authorization/authorization-expected-subject.core.ts) | matchesExpectedSubject, matchesRequiredSubject                                                                                  | Check optional or required request binding against verified subject                                                                                                                     |
| [query/cursor.ts](query/query-cursor.core.ts)                                     | CursorInput, CursorContinuation                                                                                                 | Query owner defines cursors; null denotes end of traversal for this query                                                                                                               |
| [event/fact.ts](event/event-fact.core.ts)                                         | EventFact, VersionedOccurrence, isSupersededVersion, EventSubscription                                                          | Event identity, source time, and version comparison within the same stream                                                                                                              |
| [time/calendar-day.ts](time/time-calendar-day.core.ts)                           | calendarDayTimestamp, isCalendarDay, utcDayMs, utcDayStart, utcDayKey, nextUtcHourOfDay                                         | Shared date formats for Project, Repository milestones and contributions, Account, Content, and LINE import; do not represent time-window commitments                                   |
| [transaction/scope.ts](transaction/transaction-scope.core.ts)                           | transactionScopeBrand, TransactionScope                                                                                         | Transaction scope protocol without Firestore implementation                                                                                                                             |
| [transaction/unit-of-work.ts](transaction/transaction-unit-of-work.core.ts)             | UnitOfWork                                                                                                                      | Technology-neutral joint commit, rerun, and failure propagation contract                                                                                                                |

Use public capabilities through existing named files; do not add root barrels exposing all components. Check consumers and compatibility before adding exports. Named business operation schema, ID, and HTTP metadata belong to source Context contracts/*.contract.ts; see [Operation Contract](operation/README.md) for detailed operation rules.

<a id="命名規範"></a>

## Naming Conventions

Use kebab-case directories and filenames, PascalCase types and interfaces, and camelCase functions and values. Names reflect protocol responsibility without vague capability names such as generic, common, or helper. Retain established semantics of Principal, Subject, Actor, ResourceScope, TransactionScope, and OperationContract; standardizing names must not change published Operation IDs or transport formats. Specific business terminology follows source Context language.md.

<a id="協定狀態與一致性管理"></a>

## Protocol State and Consistency Management

Core owns no application state, caches, Sessions, transaction execution, or event delivery records. Each protocol only describes responsibility boundaries.

| Protocol                | Actual State or Behavior Owner                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Principal               | Server authentication establishes trusted identity; Account manages account facts, IAM authorizes using trusted Principal |
| ResourceScope           | Source Context resolves actual ownership, state, and authorization                                                        |
| OperationContract       | Source Context maintains named operations; Routes validates transport and Bootstrap composes                              |
| TransactionScope        | Bootstrap wires, technical Adapter manages transactions, and source Context maintains business invariants                 |
| Command / Query / Event | Source Context manages named use cases and events; Infrastructure manages technical delivery                              |

The TransactionScope branded type only describes scope; it does not prove a transaction is committed or atomic. Actual transactions and rollback are verified by integration tests. Do not create global mutable registries, caches, Bus instances, or service locators in Core.

<a id="共用身分與資源shared-kernel"></a>

## Shared Identity and Resources (Shared Kernel)

Principal represents verified identity and is not a function that performs verification; TypeScript types alone cannot prove source trust. expectedActor only parses expectedSubject, which must be compared with a verified Principal at a production server entry point and must not be considered login or authorization. isResourceField, resourceFieldSchema, and resourceFields only validate field formats; resourceSegmentSchema accepts 1–128 UTF-16 code units, excluding slashes and standalone `.` and `..`. asciiResourceIdSchema accepts only ASCII alphanumerics and the four symbols `_ : . -`, also excluding those two path segments. Both preserve original values. publicSearch parses query values only by specified fields and grants no resource access.

Existing resourceKinds include User, Enterprise, Organization, Team, Project, and Repository, which are specific shared product terms, not completely neutral technical abstractions. This document identifies resource/scope.ts as an existing Shared Kernel candidate/controlled exception without moving it or redefining business ownership. Before adding or changing kinds, MUST inventory actual consumers, review source Context charters (including relevant Account, IAM, Repository, etc.) and named cross-domain contracts, verify compatibility and authorization semantics, and record joint governance decisions. The resource-kind list is not a comprehensive product resource inventory and must not be expanded independently to cover every business entity.

<a id="全域資源契約所有權"></a>

## Global Resource Contract Ownership

The following names describe responsibilities. Prove new shared shapes individually using this document's Core admission rules; retain compatibility of existing public contracts.

| Contract      | Current Location and Shared Boundaries                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ResourceRef   | Each source public contract owns stable identifiers and resolution rules; Account directory hits are query outputs. Existing ResourceScope identifies resource kinds and IDs in existing operations. Sources interpret current governance scope by current parent resources or ownership. [Governance Terminology](../contexts/domain-map.md#resource-scope-與-business-capability) Core ResourceRef is shared by ResourceScope and Repository LabelTarget; sources determine kind, ID, and required identification scope. Names, routing, current Owner, visibility, versions, and SDK document references are handled by their actual contracts. |
| ActorRef      | Retain Core Principal to convey verified subject. If events or audits need actor references, the reference itself only identifies the actor, with service or delegation semantics defined by source contracts. Trust comes from server authentication entry points.                                                                                                                                                                                                                                                                                                                                                                                |
| Authorization | IAM handles effective eligibility; sources define Action, disclosure surface, and business policies. Repository Issue reads/writes and Project lists retain matchesExpectedSubject; roles, authorization snapshots, rejection criteria, and audits belong to original owners.                                                                                                                                                                                                                                                                                                                                                                      |
| Query         | Reuse OperationContract and named query Ports. Query owners define filtering, sorting, authorization scope, and results. Inbox URL filters, query Ports, and outputs retain Core cursor protocols; Account directory global lists also use CursorContinuation. TanStack Query options stay in App.                                                                                                                                                                                                                                                                                                                                                 |
| Pagination    | Named queries own sorting, cursor encoding/decoding, query binding, expiration, and consistency. CursorContinuation carries only continuation positions; Firestore cursors and cross-source continuation state remain in their respective layers.                                                                                                                                                                                                                                                                                                                                                                                                  |
| Event         | Named events such as RepositoryEvent are published and versioned by producers. Repository assignment, closure, activity events, and Repository inbox consumption use Core's fact and version contracts; event content, subscriptions, transaction acknowledgment, and retries belong to sources and technical delivery respectively.                                                                                                                                                                                                                                                                                                               |
| Projection    | Consumers own material selection, output, coverage, and lifecycle; sources own original facts and versions. Extract Core contracts only when different consumers need the same pure watermark or version shape with equivalent semantics. Repository inbox already uses same-stream version comparisons. Cross-source coverage status, index generations, and watermarks await named consumers proving common semantics; external indexes, warehouse tables, and TanStack Collections stay in their own Ports/Adapters or App.                                                                                                                     |

<a id="既有消費者的共用語意"></a>

## Shared Semantics of Existing Consumers

- Conversation matches policy targets by source kind and ID, and Account bindings use the same resource reference tuple key. Keys retain existing serialization formats. Owner, ownership generation, group, and authorization are still individually verified by the source or caller.
- HTTP and RPC select fixed or dispatched operation output Schemas according to original validated requests. Core only selects the Schema. Adapters retain parsing, authentication, invocation, and status mapping; Contexts retain output and error terminology. Roles, Scope, and resource authorization remain use case decisions.
- Repository derives subscription parameter types from the event union. Publication and consumption acknowledgment still use existing reliable delivery mechanisms. Event IDs identify established source facts; consumer names identify delivery targets; source aggregate versions alone determine ordering within the same stream. Repository inbox correlates delivery by source event ID; ConversationEvent ID instead identifies editable or retractable messages and retains its source contract. Extract cross-Context causal fields only when named producers and consumers exist.
- Required and optional principal bindings have separate pure comparison functions. A Query cursor's endpoint indicates only completion of the current traversal. When calculating completeness or projection watermarks is needed, actual queries must define the source, scope, and evidence before evaluating shared abstraction.

<a id="開發範例"></a>

## Development Examples

| Requirement                                      | Placement                                        |
| ------------------------------------------------ | ------------------------------------------------ |
| Shared representation of verified principal      | core/identity/principal.ts                       |
| Shared HTTP/RPC contract shape                   | core/operation/contract.ts                       |
| Issue creation input/output schema               | contexts/collaboration/contracts/*.contract.ts        |
| Issue creation business command                  | contexts/collaboration/application/                 |
| IssueClosed domain and integration events        | Source Repository Domain/public event contract   |
| Role policy or resource authorization            | IAM and source Context                           |
| LINE Token verification                          | infrastructure/integrations/line/authentication/ |
| Firebase Transaction execution                   | Infrastructure; Bootstrap composes transactions  |
| Transaction scope type used by multiple Contexts | core/transaction/scope.ts                        |
| Frontend Query Keys and error feedback           | Source App Feature, app/feedback/                |

These placements describe responsibilities, not requirements to create new files or assertions that unimplemented capabilities are finished. Prefer existing protocols to new generic abstractions.

<a id="驗收"></a>

## Verification

Check formats, invalid input, and compatibility from public functions and actual consumers. For Operation changes, verify transport according to the [Operation Contract Guide](operation/README.md#操作識別存取與驗收). Transaction, event, or identity protocol changes also require corresponding use case and integration test review.

<a id="資源網址定位契約"></a>

## Resource URL Location Contract

[resource/location.ts](resource/resource-location.core.ts) only handles location data and number syntax with existing cross-source consumers. Repository IssueRelation and Repository inbox AssignmentNotice share RepositoryItemLocation. Repository and Project inputs share parseResourceNumber.

- **MUST** locate using source-provided current ownerId, repositoryId, resource collection, and number within the collection. Identical numbers can occur in different repositories or collections. After transfers, sources provide new locations, while persistent references retain stable source identifiers.
- **MUST** use decoded numbers as positive decimal safe integers without leading zeros. Return undefined on parsing failure, with the entry point retaining existing error or notFound behavior. Sources may set additional upper bounds.
- **MUST** compose shared cross-page destinations using App public navigation entry points, retaining existing path, query, and fragment contracts. Pass unencoded parameters; TanStack Router handles encoding. Select only necessary fields, avoiding notification or search content in URLs.
- **MUST NOT** infer stable identity, existence, or access rights from location. Sources reevaluate using current eligibility on reads and writes.

Issue and Discussion currently use their respective detail paths; Pull Request retains the list's pull query and pull-{number} anchor. This contract provides neither cross-source queries, historical URL redirects, nor new route registration.

<a id="公開名稱與轉址規格"></a>

## Public Name and Redirect Specification

[Name Contract](resource/resource-namespace.core.ts) determines names, reservation, and redirects from source-provided snapshots. Core does not read or write databases. [Account](../contexts/governance/iam/CONTEXT.md) handles personal and organization Usernames, including reservation during LINE private chat registration, filling existing account names, renaming, and resolution. Each source determines activation and authorization for other namespaces.

<a id="名稱與唯一範圍"></a>

### Names and Uniqueness Scope

| Name     | Input and Normalization                                                                                                   | Uniqueness Scope                                                                                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Username | 1–39 ASCII alphanumeric characters, with single hyphens permitted between alphanumerics; total length includes separators | User and Organization share one platform-wide key, without account kind, LINE Channel, or workspace                                                                                                         |
| Slug     | 1–100 ASCII alphanumeric characters; separators may be single hyphens or underscores; total length includes separators    | Repository is partitioned by User or Organization; Team by owning Organization or Enterprise; Enterprise is unique in the platform enterprises collection. Different collections and Owners may share names |

- **MUST** pass a single path segment decoded once. Validate syntax before lowercasing; reject whitespace, leading/trailing or adjacent separators, non-ASCII characters, and remaining encodings. Invalid values return `undefined` rather than being automatically rewritten from display names.
- **MUST** obtain canonical names and logical unique keys with `namespaceEntry`. Root names avoid system reserved words, including existing pages, APIs, static assets, and planned users, orgs, and settings. Check existing reservations and historical bindings before adding root routes. Reserved words restrict only root names.
- **MUST** include the Owner's stable kind, ID, collection, and Slug in child resource keys. Owner renaming does not change child resource keys. Logical-key JSON tuples are only for exact comparisons; Adapters choose safe persistence representations.
- **MUST NOT** replace UID, LINE bindings, ResourceRef, or source authorization with public names. Existing Repository display names, Wiki Unicode paths, and within-collection numbers remain managed by their original contracts.

<a id="占名與改名"></a>

### Name Reservation and Renaming

`planNameChange` receives namespace, stable target, source current name, requested value, and same-transaction snapshot. On initial configuration, current name is `null`. Snapshots only need to read affected keys; a stable ResourceRef value means reserved, `null` means confirmed unreserved, and unread keys must not be assumed empty.

| Result         | Source Application Behavior                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `bind`         | Bind new key to the same target, update the sole current name, and retain old binding. Original target may change back to its own old name |
| `unchanged`    | Current name binding is correct and normalized request value matches; create no alias or event                                             |
| `invalid`      | Reject writes for invalid names, reserved words, target, or scope                                                                          |
| `conflict`     | Another target holds the current or historical name; reject writes                                                                         |
| `inconsistent` | Required reads missing or source contradicts binding; stop and reverify, no overwrite                                                      |

- **MUST** verify actor, current target, name version, and affected unique keys in the same transaction when Account handles Username, then commit current name and bindings. Competing same-name requests allow one target only to succeed. Failure leaves neither reservations nor success events; unknown outcomes are reconciled using source intent and committed state.
- **MUST NOT** release historical keys to other targets. After deletion, old keys remain reserved and stop resolving. Child resources transferred across Owners must not automatically redirect across scopes before a source transfer contract exists.

<a id="單次轉址"></a>

### Single Redirect

- **MUST** have source first look up the stable target by input key, verify its existence, current scope, and read eligibility, then provide current name and bindings to `resolveName`. Both current name and input key must point to that target. Missing, invalid, conflicting, or unauthorized requests do not reveal destinations.
- **MUST** return `current` for exact current-name matches. Case differences or historical names return `redirect` and the latest segment. For example, if ming becomes ming-wang and then wang, both historical keys resolve directly to wang. Changing back to ming creates no redirect loop.
- **MUST** have routing verify Owner and child resource at each level, then compose one in-app destination retaining only query parameters and anchors allowed by the page. Avoid permanently caching mutable names. Core accepts no arbitrary redirect URLs and does not execute HTTP responses.

[Core Contract Tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/resource-namespace.test.ts) verify only decisions on snapshots. See [Account Consistency Boundaries](../contexts/governance/iam/model.md#username-一致性邊界) for atomic Username reservation, versions, historical bindings, and retry receipts. For new namespaces, sources must still verify races, retries, initial configuration, and routing and LINE sharing compatibility.

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任與依賴"></a>

### Responsibilities and Dependencies

Operation defines inputs and outputs → Transport Adapter parses request; Transport Adapter parses request → Context determines business rules; Infrastructure (implementation) → Transaction protocol.

[Operation](operation/README.md)

[Cross-layer Dependencies](../../docs/development/architecture.md) · [Design Trade-offs](#spec-設計決策)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="使用需求"></a>

### Usage Requirements

Entry points can describe operations, identities, and transactions consistently through the same protocols, while source use cases still decide resource eligibility independently. See [Layer Responsibilities](#architecture) for scope.

<a id="驗收案例"></a>

### Verification cases

Select applicable entry points using the [Acceptance Guide](../../docs/development/workflow/pnpm.md).

Same source stream provides two ordered versions → Consumer identifies newer and older using that stream's order; Different source streams provide the same version number → Cannot conclude the facts are identical or overwrite each other.

<a id="延伸驗證"></a>

### Extended Verification

Use cases with verified identity but insufficient resource eligibility to ensure Operation validation information does not grant access.

<a id="spec-設計決策"></a>

<a id="設計決策"></a>

### Design Decisions

Pass references to the same transaction through opaque TransactionScope, avoiding binding source Ports to Firestore. Version ordering is meaningful only within the same source stream.

<a id="施工順序"></a>

## Implementation sequence

<a id="變更時的建議順序"></a>

### Recommended Change Sequence

Identify actual consumers of the shared protocol and their compatibility requirements → Compare public types, re-exports, and dynamic imports, checking dependency allowlists; Compare public types, re-exports, and dynamic imports, checking dependency allowlists → Compare before-and-after results using acceptance cases; Compare before-and-after results using acceptance cases (uncovered conditions) → Record in checklist.

<a id="待核對"></a>

## Pending verification

<a id="後續變更時核對"></a>

### Checks for Subsequent Changes

- [ ] Use cases with verified identity but insufficient resource eligibility to ensure Operation validation information does not grant access.
- [ ] Use [Acceptance Cases](#spec) to record reproduction steps, actual results, and evidence locations for different source streams providing the same version number.
