# contexts

## L1–L5 decision procedure

| Level              | MUST identify                                                             | MUST NOT infer                       |
| ------------------ | ------------------------------------------------------------------------- | ------------------------------------ |
| L1 Business Domain | Outcome for people coordinating work and resources                        | An application framework             |
| L2 Subdomain       | Coherent business problem and vocabulary                                  | A shared write authority             |
| L3 Bounded Context | Sole authority for each fact, rejection, lifecycle and published language | Ownership from storage or caller     |
| L4 Domain Module   | Related decisions with a common reason to change                          | A module per entity or transport     |
| L5 Domain Model    | Identity or value equality, valid transitions and invariant keeper        | Aggregate status from a type or file |

- **MUST** Use [strategy.json](strategy.json) for target membership. Apply the registered L2 charter even to a flat current root. Treat local rules as additions. Re-derive misclassified decisions from the business outcome, changing fact, counterexample and atomicity requirement. Repair the source and all consumers.
- **MUST NOT** Share domain internals across contexts, including peers under one L2. Do not instantiate dormant contexts. Preserve one writer and validate revocation, replay, failure and recovery.
- **SHOULD** Prefer a value or projection where independent identity is absent. Group entities only around an atomic invariant. Use a pure domain service only for a decision with no natural model owner. Keep orchestration in application use cases.

## Governance scope

- **MUST** Apply the shared rules to every Context. Keep local instructions incremental and retain one authoritative definition per rule.
  - **SHOULD** Promote a rule to the nearest common scope once it applies to every affected child.
- **MUST NOT** Treat a vocabulary list as a mandate to introduce modules, aggregates, directories, permissions or new product capabilities. Apply scenario-specific rules only where that behavior is in scope.

## GR-00 — Correct misalignment from first principles

- **MUST** Start with the business outcome, the facts that establish it, who can decide it, its lifecycle and the invariants that must survive change. When classification, granularity, meaning or ownership diverges, derive the boundary again from those answers. Identify the first incorrect decision and correct it at its source.
- **MUST** Check affected siblings, parents and consumers for the same cause. Preserve valid commitments during correction and verify any handover of authority.
- **MUST NOT** Treat existing code, directory layout, migration cost or precedent as proof of ownership. Do not hide a conflict behind a special case, duplicate model, wrapper or permanent compatibility layer.
- **SHOULD** Choose the simplest correction that removes the cause and can be verified independently.

<a id="classification-and-scope"></a>

## Semantic classification

Trace each decision through five conceptual levels. The bounded context defines meaning and authority. A domain module groups related business responsibilities. A capability names a business outcome. A domain model expresses the concepts and behavior needed for that outcome. Tactical building blocks implement the model and protect its rules. These distinctions describe responsibilities and do not prescribe directory depth.

- **GR-01** **MUST** Start with the outcome for an actor, the fact that would prove it and the decision that can accept or reject it. State one classification question for each sibling group. Every member must answer that question.
- **GR-02** **MUST NOT** List a category, a capability, its model and an internal component as peers.
- **GR-03** **MUST** Trace each concept to its capability, module and Context even when a single implementation covers several roles. Separate the requested change, the established fact and its projection.
  - **SHOULD** Compare a counterexample where the request succeeds but a downstream decision refuses it.

## Decision authority

- **GR-04** **MUST** Name one authoritative owner for each business fact and invariant. Distinguish custody, decision authority, permission to act and permission to read.
- **GR-05** **MUST** Distinguish what each peer decides from what it observes. Resolve overlapping decision rights before extending either peer.
- **GR-06** **MUST** Account for every in-scope responsibility.
  - **SHOULD** Describe exclusions by naming the responsible neighbor.

- **MUST** For a shared journey, identify each decision separately. Name who supplies eligibility, who can refuse the transition, who commits the result and who may disclose it. Identify the source contract and the evidence that expires on revocation or transfer.
- **MUST NOT** Transfer decision rights through a shared transaction, an event subscription, a caller's identity or custody of a record.
- **SHOULD** Test the same intent before and after one authority changes while holding other facts constant. Show which independent rights survive.

<a id="granularity"></a>

## Model granularity

- **GR-07** **MUST** Give each capability one cohesive business purpose and a recognizable outcome. Group capabilities into a Domain Module by the decisions that change together. Define each Domain Model by the identity or value, behavior and rules it contributes to that outcome.
- **GR-08** **MUST** Identify the business meaning that warrants a distinct model.
  - **MUST NOT** Promote a field, status or technical operation solely because it has a name.
- **GR-09** **SHOULD** Keep rules that change for the same business reason together. Separate decisions that can evolve independently when their invariants permit it.
- **GR-10** **MUST** Compare identity, creation, transitions, termination and history before drawing boundaries.
  - **SHOULD** Evaluate independent lifecycles separately. A storage record alone cannot justify an aggregate.
- **GR-11** **MUST** Derive aggregate boundaries from required consistency. Preserve atomic invariants across any split.
  - **MUST NOT** Merge independent lifecycles solely because one workflow uses both.
- **GR-12** **MUST** Test both directions. For a split, identify the independent decision gained. For a merge, identify the shared rule and demonstrate which responsibilities remain distinguishable.
  - **SHOULD** Prefer the smallest model that preserves the complete meaning.
- **GR-13** **MUST NOT** Infer granularity from line counts, file counts, tables, collections, endpoints, screens or framework constraints.

## Language and independent dimensions

- **GR-14** **MUST** Use the same business term across the model, contracts, documentation and behavioral examples within its context.
- **GR-15** **MUST** Qualify a term when its meaning changes across boundaries.
- **GR-16** **MUST** Consolidate synonyms or document the business distinction that requires both names.
- **GR-17** **SHOULD** Name a capability by the outcome a domain practitioner recognizes and a model by the concept it represents.
- **GR-18** **MUST** Separate independently varying kinds, roles, states, periods, eligibility, actions, policies and results.
  - **MUST NOT** Encode coexisting facts as mutually exclusive alternatives or enumerate their combinations as new types.
- **GR-19** **MUST NOT** Classify business concepts by SDK, cache, transport, storage or delivery platform.

<a id="facts-decisions-and-results"></a>

## Invariant ownership

- **MUST** State what must remain true before and after each relevant transition. Name the deciding aggregate or policy, its trusted inputs, the affected identity and version, and the writes that must succeed together. For a derived read, identify the source eligibility and which fields, rows and counts must remain hidden.
- **MUST NOT** Infer an invariant from a successful example, a passing schema check or an observed implementation. A model test alone cannot prove authorization, transaction rollback or external delivery.
- **SHOULD** Express each critical rule as a falsifiable example. Change one input, race two individually valid decisions or replay a prior intent. Compare the observed facts and forbidden effects against an expectation derived independently of the implementation.

- **GR-20** **MUST** Distinguish observations from the policies that interpret them. Preserve the original evidence when interpretation changes.
- **GR-21** **MUST** Distinguish policy definition, application and result. Retain the applicable version and decision inputs when historical reproduction is required.
- **GR-22** **MUST** Route every mutation through the authoritative invariant decision, including retries and alternate entry points.
- **GR-23** **MUST** Exchange only named facts across boundaries, preserving identity, units, versions, state meaning and source eligibility.
  - **MUST NOT** Mutate another owner’s private state or copy its authoritative rules.
- **GR-24** **MUST** Identify derived values, projections and historical snapshots. Define the source, validity and refresh or retention policy for each persisted result.
- **GR-25** **MUST** Demonstrate shared meaning, invariants, operations and compatible evolution before sharing a model. Similar fields alone are insufficient.
  - **SHOULD** Share at the narrowest applicable scope.

## Structure and model definitions

- **GR-26** **MUST** Make the owner and capability of each implementation traceable from its placement or documented mapping.
- **GR-27** **SHOULD** Apply consistent naming, contract and verification conventions to comparable capabilities. Explain differences through business needs.
- **GR-28** **MUST** Make purpose, owner, scope, exclusions, facts, behavior, invariants and dependencies discoverable in the owning definitions. Include legal transitions for stateful models.
  - **SHOULD** Reuse authoritative definitions and executable examples.
- **GR-29** **MUST NOT** Use generic containers such as `misc`, `common`, `utils`, `helpers` or `shared` to avoid assigning ownership.
- **GR-30** **MUST NOT** Manufacture empty layers, wrappers, equal model counts or matching directory depths for visual symmetry.

## Review and acceptance

- **GR-31** **MUST** Compare affected peers horizontally. Check that the same classification question and split or merge criteria apply to each.
- **GR-32** **MUST** Trace each affected child vertically to the parent outcome. Resolve missing, misplaced or out-of-scope decisions.
- **GR-33** **MUST** Check terms against definitions, examples, contracts and observable behavior for ambiguity and drift.
- **GR-34** **MUST** Trace each fact, transition and invariant to its deciding owner. Verify any transfer with the previous and new owner identified.
- **GR-35** **MUST** Verify cross-boundary rejection in both consistency modes. An independent downstream refusal preserves the established upstream fact. A failed joint commit leaves no partial result. For behavioral changes, trace the affected Operation, event, job or direct client action to its invariant and executable Oracle or acceptance case. Exercise the real decision with reproducible inputs and independent expectations. Record the tested boundary, substitutes and unverified effects separately.
  - **SHOULD** Include boundary cases, illegal transitions, denied access, replay and historical policy versions where relevant.
- **GR-36** **MUST** Apply GR-31 through GR-35 before adding, changing, splitting, merging, moving, renaming or removing a model. For an addition, explain why the existing owner cannot express the distinct concept.
  - **MUST NOT** Extend a known misclassification.
- **GR-37** **MUST** Apply GR-00 to every mismatch. Correct the cause within scope and align affected definitions, contracts, implementation and verification. For work outside authorization, record the cause, impact, owner, target and migration path.
  - **MUST NOT** Report unresolved alignment as complete.

- **MUST** Provide completion evidence of consistent peer and parent classification, justified granularity, unambiguous terms, complete ownership, protected invariants and verified boundary behavior. Identify any outstanding gaps separately.

## Tactical modeling and transitions

- **MUST** Use stable business identity for entities and immutable value equality for value objects. Let the aggregate root guard transitions and use pure policies for independently meaningful decisions.
  - **MUST NOT** Move an owner's rules to a service merely to simplify a caller.
- **MUST** Define the actor, preconditions, permitted next states, version checks, terminal behavior and effects of failure, concurrency and replay for each transition. Distinguish business state from delivery status.
  - **SHOULD** Keep decisions deterministic given explicit inputs.
- **MUST** Distinguish identity, type, role, state and relationship from intent, fact, policy, decision, result, evidence and projection. Publish domain events only for established facts. Use separate state machines when lifecycles differ.

## Business and persistence separation

- **MUST** Keep language, scope exclusions, upstream contracts, published operations/events and invariant evidence in charters and maps. Hide aggregates and storage. Distinguish domain and integration events.
- **MUST** Domain protects invariants and legal transitions through aggregate roots, value objects and pure policies as needed. Keep external I/O out.
- **MUST** Application implements named use cases, coordinates current source authorization, idempotency and transaction boundaries and delegates transitions to Domain.
- **MUST** Inbound Ports define intent, trusted actor requirements, input, result and failures. Keep signatures, payload parsing and platform intent mapping in driving Adapters.
- **MUST** Consumers define minimal replaceable Outbound Ports for facts, ordering, cursors, atomicity and replay. Reuse repository contracts. Providers retain authority and private data.
- **MUST NOT** Expose transport types, SDKs, native handles, Adapters, Bootstrap or environment configuration in Domain, Application or business contracts. Domain cannot depend on Application.
- **MUST** Define each aggregate's consistency boundary. Apply the shared-scope rule in `src/AGENTS.md` to strongly consistent cross-Context reads and writes regardless of edit location.
- **MUST NOT** Split required atomicity into independent transactions or asynchronous compensation without an architecture decision.
- **MUST** Derive ledgers, projections, versions and idempotency from source invariants; keep concrete data models source-owned, not imposed by technology reuse.

## Context ownership

- **MUST** Follow the [current ownership boundaries](domain-map.md#bounded-contexts界限上下文) and [unified governance](domain-map.md#統一治理模型). Recheck both endpoints at commit. Preserve existing transport names without creating new owners.
- **MUST** Respect [IAM boundaries](../../docs/domain/iam.model.md#scope-6). Preserve module-specific invariants, data keys and source permissions across internal changes.
- **MUST** Resolve resources by [governance scope](domain-map.md#resource-scope-與-business-capability) and stable source identity; use named source Operations internally and [public contracts](README.md#具名跨域契約) across Contexts. Verify both relationship endpoints' eligibility; reauthorize cross-scope reads and both Owners independently.
- **MUST NOT** Admit cross-resource relationships without a source contract, grant permission through events/search, or grant dependencies from candidate operations or empty collection inventories.
- **MUST** Keep source links, module maps and collection ownership accurate. Register new direct consumers in [direct mappings](context-mapping.json). Update only affected entries when ownership or activation changes.
- **MUST** Locate the owner, charter, model and Ports through the [Context index](README.md#從需求找到修改點). Follow the domain index to the affected modules and apply the [module baseline](../../docs/development/architecture.md#領域模組的開發基線).
- **MUST** Read each affected module’s model and invariant cases even for external consumers or implementations outside the module directory. Reuse public contracts and follow the [acceptance flow](README.md#變更與驗收流程) to verify invariants, authorization, transactions and contracts at official entry points.
- **MUST** Apply [Context evolution decisions](domain-map.md#evolution演進決策) when adding, splitting or merging Contexts. Follow [active wiring](../../docs/development/architecture.md) and complete [handover verification](../../docs/development/architecture.md#變更與驗收) before transferring authority.
- **MUST** Use named sources for [Resource Relationships](domain-map.md#resource-relationship); projections own derived outputs/reconstruction, sources own facts, relationship writes and disclosure eligibility.

## Operation and resource boundaries

- **MUST** Apply the inherited product authority at the decision owner identified in the domain map. Preserve accepted, denied and replayed outcomes across adapters. An API category does not create a Context or transfer ownership.

- **MUST** Apply [operation and resource constraints](../../docs/development/operations/development.md#operation-and-resource-boundaries) to named operations and their consumers regardless of edit location.

<a id="repository-and-resource-responsibilities"></a>

## Context-specific decisions

- **MUST** Apply [IAM rules](../../docs/domain/iam.invariants.md#rules) to principal and eligibility decisions and [Project rules](../../docs/domain/project.invariants.md#rules) to planning decisions, including consumers outside those directories.

- **MUST** Apply [Repository collaboration rules](../../docs/domain/repository.invariants.md#rules) to Action, Activity and their source consumers.
- **MUST** Apply the [Resource rules](../../docs/domain/resource.invariants.md#rules) to all five resource categories and their cross-context consumers.

## Source facts and independent consumers

- **MUST** Apply [shared source invariants](INVARIANTS.md#source-facts-and-independent-consumers) and the applicable source model before changing source facts, events or independent consumers.

## Documentation authority

- **DG-01** **MUST** Assign each claim a canonical home. Strategy belongs in the Domain Map, implementation boundaries in ARCHITECTURE, transfer evidence in the transfer register and open gaps in [the verification checklist](../TODO.md#contexts).
- **DG-02** **MUST** Use the same roles across Contexts. The model defines mandate, exclusions, vocabulary and lifecycle. The invariant guide defines contracts and acceptance. Keep shared constraints in INVARIANTS.md and local engineering instructions in the area AGENTS.md.
- **DG-03** **MUST** Place knowledge by the question it answers, regardless of which team or adapter produced it.
- **DG-04** **MUST NOT** Maintain parallel authoritative definitions. Link summaries and examples to the deciding source.
- **DG-05** **MUST NOT** Infer authority from imports, paths, prefixes or historical operation names.
- **DG-06** **MUST** Distinguish strategic boundaries from local aggregates, transitions and consistency rules.
- **DG-07** **SHOULD** Keep implementation evidence adjacent to its verification route and express business outcomes independently of technology.
- **DG-08** **MUST** Label current, proposed, migrating and retired behavior separately. Examples cannot activate a capability.
- **DG-09** **MUST** Verify relative links and preserve referenced anchors or update incoming references.
- **DG-10** **MUST** Reconcile both ends of a conflicting ownership claim before declaring alignment.
- **DG-11** **MUST** Distinguish decision authority, data stewardship and storage location. Register each collection once with the accountable source, including retained historical data.
- **DG-12** **SHOULD** Derive inventories from the source tree instead of maintaining parallel file lists.
- **DG-13** **MUST** Update affected canonical definitions, consumer routes and acceptance evidence with a contract or model change.
- **DG-14** **SHOULD** Automate repeatable checks for stale references, duplicate ownership and missing dependency edges.
- **DG-15** **MUST** Apply GR-00 at the first conflicting definition and verify downstream references. Record unresolved external discrepancies in TODO.

## Semantic review contract

### Semantic Identity

- **MUST** Name the L1 outcome, L2 problem and L3 deciding language. Use one term for synonyms within that language. Qualify homonyms by the fact and lifetime they denote. Distinguish Established (live authority), Candidate (hypothesis), Planned (accepted direction without a writer), Migrating (named old and new owners with one writer per fact and a cutover test), and Historical (retained evidence only).
- **MUST** Admit an L4 module for a coherent capability. Record its purpose, changing facts, vocabulary, deciding authority, lifecycle, invariants, consistency boundary and reason to change. State one sibling classification axis and compare the nearest peer and a counterexample. An exception needs an ADR explaining independent decisions.
- **MUST NOT** Mix resource kind, algorithm, data structure, screen, vendor, action and business concept on one axis by default. A table, transport, type, function, CRUD operation or equal directory size cannot justify a peer.
- **SHOULD** Split independently changing decisions, merge synonymous decisions sharing a lifetime and downgrade projections or mechanisms to their consuming layer. Transfer authority with contract, revocation, replay, version and rollback evidence. Retire a module or model only after checking static, dynamic and external consumers, retained data, delayed messages and the compatibility sunset.

### Decision Authority

- **MUST** Assign one decision maker per fact and rejection. State the L5 model's identity or equality, admissible inputs, transition, failure and owner. Reuse the same decision at every entry. A Policy chooses an outcome, a Specification expresses a composable predicate, a Factory guarantees valid creation. Admit a Domain Service only for an independent decision without a natural entity or value owner.
- **MUST NOT** Infer a model from a declaration. An Application Service sequences work, a Command requests change, a Query requests facts, a Repository Port constrains access, a Read Model serves a query and a Projection derives it. DTOs carry values, Contracts define interchange, Adapters translate and Technical Types support execution. None gains decision authority by copying data.
- **SHOULD** Use the simplest representation preserving the rule, including pure functions, immutable values, discriminated unions or branded types. Require a distinct change reason or counterexample for an abstraction. Do not mirror role names in folders or class hierarchies.

### Consistency Ownership

- **MUST** Derive the Aggregate Root from facts that must commit or fail together under competition. Keep Entity identity through transitions. Compare a Value Object by its validated contents. A Domain Event records an accepted occurrence. Publish only the admitted external representation as an Integration Event. Check version, generation, time, retry identity and failure recovery at the deciding boundary.
- **MUST NOT** Split a joint commit simply because two contexts contribute decisions. Do not promote a command, asynchronous delivery or UI state to an authoritative event.

### Verification Ownership

- **MUST** Follow [ADR-0006](../../docs/architecture/adr/0006-semantic-evidence.md). Identify the counterexample and observable refusal before adding an invariant. Use the existing owner and law when the same decision is consumed again. Register independent proof at the narrowest boundary that can fail.
- **MUST NOT** Count a condition, import, successful build, static mapping or shared route as a passing behavior. Keep uncertainty explicit. Reproduce before changing an evidence claim.
- **SHOULD** Prefer a discriminating negative case and a positive control over duplicate examples. Compare neighboring consumers when correcting a classification.

- **MUST** Distinguish the owner of a composite HTTP contract from the authority for each command. [Platform](platform/AGENTS.md) has the same dependency restrictions as every other L2.

## Four dimensions of alignment

- **MUST** Trace each scoped decision to one deciding authority, its model or boundary, the facts and consistency window it relies on, and an observable verification requirement. Include workers and event consumers. Follow [ADR-0009](../../docs/architecture/adr/0009-decision-trace.md).
- **MUST** Check writers and projections separately from custody. Identify the input version, revocation window and joint commit participants before changing ownership.
- **MUST NOT** Assign authority from a reviewer, route, provider, physical collection or Law location. A technical check remains at its boundary. Keep unsupported links open.
- **SHOULD** Reuse a rule across questions when its scope is unchanged. Narrow the affected intents where observations differ. Prefer existing values and behaviors over one model per question.

## Source layout

- Use `<subdomain>/<layer>/<module>-<concept>.<role>.ts` in domain, application and contracts. Group ports and adapters by direction. Read the [module model and invariants](../../docs/domain/README.md) and applicable area rules.
- Register the owner and domain feature before adding code. Use [placement rules](ARCHITECTURE.md#現行目錄). Run `pnpm check:dependencies` and `pnpm check:contracts` for placement, consumers, authority and published IDs.
- Keep only audience-specific public exports with named consumers. Do not use ports to forward domain types. Framework routes and generated artifacts retain their required names.

## Tactical roles and transaction ownership

Use a registered role for each Domain file. A type alone does not establish an aggregate. Name the business identity, allowed transitions, invariants and atomic writes before choosing a boundary.

| Role          | Decision and constraint                                                                                         |
| ------------- | --------------------------------------------------------------------------------------------------------------- |
| aggregate     | Decide a transition on a snapshot. Return the next state or refusal. Preserve identity on an idempotent replay. |
| entity        | Track an identity through its lifecycle. Its owning root controls updates.                                      |
| vo            | Validate at creation and compare by value. Expose immutable fields and no independent identity.                 |
| factory       | Validate construction or reconstitution before exposing an instance.                                            |
| policy        | Decide eligibility or a rule from explicit facts.                                                               |
| specification | Evaluate a reusable predicate without effects.                                                                  |
| service       | Compute a domain result that spans multiple objects.                                                            |
| event         | Describe an immutable fact that has occurred. Keep dispatch outside the transaction decision.                   |
| repository    | Declare persistence of domain snapshots, using domain types and identifiers only. Implement in Infrastructure.  |

Use readonly state and replacement updates. Protect nested collections and mutable children separately. TypeScript Readonly alone is shallow. Check each aggregate for state changes that bypass the deciding function. Keep time, entropy, persistence, remote calls, transaction execution and retry orchestration outside Domain. Application supplies current facts and commits effects using the same transaction. Keep external providers, cross-context queries and transaction capabilities in application ports.

Run pnpm check:domain and pnpm check:dependencies. Review all repeated decisions, including ones with different syntax. Distinct published contracts may intentionally use the same local validation, as with Project titles and Repository names. Keep independent tests for each contract. Record before and after impact on decision branches, repeated functions and touched files.

## Application responsibilities

Use the existing file roles for these responsibilities. A named function can be the input port. Keep a local DTO or mapper with its consumer when it needs no independent contract.

- **MUST** Validate command shape and primitive types at each trust boundary before invoking the use case. Keep invariants and transition logic out of input DTOs.
- **MUST** Keep a command or application service focused on one workflow. Load current facts and aggregates, enforce the authorization result and delegate business decisions, including cross-aggregate rules, to the owning Domain.
- **MUST** Keep queries and read models independent of write aggregate construction. Use authorized projections or direct reads where appropriate and preserve visibility checks on derived results.
- **MUST** Express input ports in application terms. Translate HTTP, webhook and scheduler inputs in driving adapters.
- **MUST** Define output ports in terms of the capabilities the caller needs, including time, identity generation and delivery. Keep provider protocols and SDK types in adapters.
- **MUST** Initiate the unit of work in Application and specify what commits together. Bind required writes, event records and replay receipts to one attempt. Let the adapter run the physical transaction and retries. Dispatch externally only after commit.
- **MUST** Make event handlers safe under redelivery. Verify repeated and interrupted processing against the resulting state and downstream effects. Reuse a stable effect identity where a retry could duplicate delivery.
- **MUST NOT** Change aggregate state or decide eligibility, transitions or business defaults in an assembler or mapper. Keep protocol mapping at the adapter boundary.

Check the public operation on refusal, failed commit and replay. Separate a committed event record from evidence of external delivery.

## Context-local boundaries

- **MUST** Place explicit input and output contracts in ports/inbound and ports/outbound under the consuming Context. Reuse a named use case for a simple input boundary.
- **MUST** Place source-specific translations in adapters/inbound or adapters/outbound. Apply the applicable protocol rules and the [persistence rules](../infrastructure/persistence/AGENTS.md) to their implementations. Keep shared SDKs in Infrastructure and composition in Bootstrap.
- **MUST NOT** Import adapters from Domain, Application, Ports or public Contracts. Reach another business owner through its published contract.

## Adapter boundaries

### Adapters

- **MUST** Classify by caller. Driving code enters a named use case through an Inbound Port. Driven code implements a consumer-owned Outbound Port. Keep technical models local and inject dependencies through Bootstrap.
- **MUST NOT** Import the opposite direction, another Context’s private adapters, routes or concrete use cases. Parse channel intent and map consumer responses here. Leave provider wire decoding to Infrastructure. Never invoke Domain code or decide permissions, business transitions or recipients.
- **MUST** Use named Bootstrap entries and HTTP mechanisms for Server Functions and HTTP handlers. Keep Firestore access in outbound persistence adapters. Inject providers into protocol translators.
- **MUST** Verify callback targets and failure handling at the adapter boundary.

### Driving Adapters

- **MUST** Validate origin and input for the channel, map trusted identity and intent, call the injected named operation and map results to protocol responses. Test rejection before dispatch.
- **MUST NOT** Accept client identity claims as proof, access persistence, call delivery directly or issue grants.

### Driven Adapters

- **MUST** Implement the minimum consumer Port. Map technical failures to contract outcomes and prove observable equivalence on success, rejection and replay.
- **MUST NOT** Invoke an Inbound Port, initiate business workflows or leak SDK types and native handles across the Port.

### Persistence

- **MUST** Implement existing Rules-authorized direct-client persistence in the owning Context's
  named browser persistence Adapter. Limit its callers to App Features and its provider to Web
  Firestore. Keep native references and SDK error types within the Adapter.
- **MUST NOT** Connect browser persistence Adapters to Admin SDK, server storage, private
  cross-Context Adapters or server use cases.
- **MUST** Map records and enforce source-defined versions and conditional writes within the same opaque transaction attempt. Test rollback, conflicts and rereads.
- **MUST NOT** Open nested transactions, retain a scope across retries or invent eligibility rules. Native Firestore handling remains in the registered Infrastructure executor and storage adapters under the shared executor contract.

### Provider integrations

- **MUST** Implement the consumer Port once. Map authorized data to task instructions and business schemas. Translate decoded provider results and classified failures to consumer outcomes. Preserve deadlines, cancellation, rate limits and unknown outcomes. Use injected technical capabilities.
- **MUST NOT** Retry an unconfirmed write without replay safety or choose recipients. Keep SDK clients and secrets at their registered provider boundary.
