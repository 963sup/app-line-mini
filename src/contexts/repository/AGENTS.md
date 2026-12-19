# Repository

## Boundary review

- **MUST** Identify the collaboration fact that changes and apply the [Repository domain decisions](domain/AGENTS.md). Distinguish work state, source relationships, publication and accepted observations from their downstream uses.
- **MUST NOT** Treat a source reference as ownership of the plan, evidence or resource it identifies.
- **SHOULD** Compare two independent consumers of one source fact. Changing one consumer's decision should leave the source and the other consumer intact unless a joint invariant requires otherwise.

## Ownership and containment

- **MUST** Own collaboration, grants, Issue state, announcements and the decision to adopt evidence. Obtain group message evidence from Resource.Intangible under the [Domain Map](../domain-map.md). Consume IAM eligibility and Resource file revisions through admitted contracts. Never copy roster or file authority.

- **MUST** Distinguish stable identity, container, Owner and eligibility. Define how creation, transfer, archival, restoration and deletion affect references, grants and historical reads. Verify stale generations after handover.
- **MUST NOT** Use a name or location as permanent identity or acquire related resources through containment.
- **MUST** Test actual Owner, current read eligibility, archival and reread after transfer when changing repository resources; resolve repository-local numbers in the correct namespace.

## Workflow and deferred operations

- **MUST** Separate definitions, triggers, runs, attempts, operation intents and source outcomes. Specify retry, cancellation, failure and compensation behavior. Verify partial completion when a later source refuses an operation.
- **SHOULD** Trace each attempt to its own result and the independent source result.
- **MUST** Reuse source events and consumer transactions for new cross-context reactions; verify atomic business commit and pending work, and no duplicate effect from replay of the same event.
- **MUST** Recheck owner generation, source access and receipt identity on deferred work. Preserve the current scope through task creation and terminal writes. [Scheduled operations](application/commands/actions/appointment.ts)
- **MUST** Keep Workflow, Run and Attempt in [Actions](domain/actions/README.md). A trigger or Run result cannot authorize or replace a source Operation.

## Work, relationships and collaboration

- **MUST** Separate work intent, execution, assignment, labels, discussion and completion criteria. Specify when closure, cancellation and reopening are legal. For each parent, dependency, duplicate, reference or derivation link, define direction, cardinality, uniqueness, cycle policy and loss of either endpoint.
- **MUST** Distinguish participation, proposal, review, decision and adoption. Record the deciding actor, subject, source and conditions. Verify that removing a reference leaves the source intact.
- **MUST NOT** Infer management rights from participation, adoption from discussion, staffing from assignment, or settlement or acceptance from closure. Relationships cannot transfer ownership or grant read access.
- **MUST** Keep graph commands and Ports in issue-relation-graph and individual Issue state in issue; preserve named direction, authorization and graph version when changing cross-repository endpoints.
- **MUST** Allocate destination Issues and repository-local numbers through existing Repository creation transactions; cross-context use cases independently determine eligibility and commit outcomes.
- **MUST NOT** Duplicate source writes or permission evaluation.

## Content and revision

- **MUST** Define revision, publication, withdrawal and historical access separately. Verify fixed references after edits and access changes. **MUST NOT** Substitute the latest content for a decision's fixed revision.
- **MUST** Keep evidence relationships in Issue; obtain files, fixed revisions and file existence through named Resource.Information entry points.
- **MUST** Separate Issue content revision from work-state and comment versions; preserve original creation intent across later edits, and record actual accepted changes without reconstructing history.

## Activity, observation and subscription

- **MUST** Distinguish requests, results, events, Activity records and evidence. Trace evidence to its subject, origin and scope. Separate occurrence time from recording time.
- **MUST** Separate subscription intent, delivery eligibility, delivery result and read state. Recheck disclosure at delivery and read time. Verify that revocation prevents disclosure through notifications and statistics.
- **MUST NOT** Grant access through subscription or undo a source decision because an Activity projection failed.
- **SHOULD** Define the effect of late, duplicate and out-of-order events on counts and delivery.
- **MUST** Leave planning to Project, principal eligibility to IAM and operational input decisions to Resource. Verify each source result independently of the Repository entry point.
- **MUST** Route Repository.Action intents through named source operations. Map authorized results into Repository.Activity and aggregate only facts visible to the current viewer.
- **MUST NOT** Reimplement resource decisions in Repository or treat a request, projection or Workflow Run as proof of resource use.

## Scoped collaboration constraints

- **MUST** Read and apply [Issue follow-up and Activity constraints](model.md#scoped-collaboration-constraints) for relevant operations and consumers regardless of edit location.

<a id="協作收件匣與群組派送"></a>
<a id="collaboration-inbox-and-group-delivery"></a>

- **MUST** Apply [inbox and group delivery constraints](model.md#collaboration-inbox-and-group-delivery) for notification changes.

<a id="content"></a>
<a id="群聊與證據"></a>
<a id="group-conversations-and-evidence"></a>

- **MUST** Apply [Content](model.md#content) and [group evidence constraints](model.md#group-conversations-and-evidence) to relevant collection, disclosure and retention decisions.

<a id="cross-repository-issue-follow-up"></a>
<a id="activity"></a>

## L3 authority review

- **MUST** Apply [Collaboration](../collaboration/AGENTS.md) alongside the current charter. Retain repository visibility, issue graph integrity and immutable source occurrences.
- **MUST NOT** Derive recipient preferences from publication or move pending source deliveries independently.
- **SHOULD** Replay a closed issue after the observer loses access.
