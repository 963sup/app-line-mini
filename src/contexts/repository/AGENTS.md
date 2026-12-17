# Repository

- **MUST** Own collaboration, grants, Issue state and Content including announcements and conversation evidence. Consume IAM eligibility and Resource file revisions through admitted contracts. Never copy roster or file authority. [Charter](CONTEXT.md) · [Ports](ports.md)

- **MUST** Test actual Owner, current read eligibility, archival and reread after transfer when changing repository resources; resolve repository-local numbers in the correct namespace.
- **MUST** Reuse source events and consumer transactions for new cross-context reactions; verify atomic business commit and pending work, and no duplicate effect from replay of the same event.
- **MUST** Recheck owner generation, source access and receipt identity on deferred work. Preserve the current scope through task creation and terminal writes. [Scheduled operations](application/commands/actions/appointment.ts)
- **MUST** Keep Workflow, Run and Attempt in [Actions](domain/actions/README.md). A trigger or Run result cannot authorize or replace a source Operation.
- **MUST** Keep graph commands and Ports in issue-relation-graph and individual Issue state in issue; preserve named direction, authorization and graph version when changing cross-repository endpoints.
- **MUST** Allocate destination Issues and repository-local numbers through existing Repository creation transactions; cross-context use cases independently determine eligibility and commit outcomes.
- **MUST NOT** Duplicate source writes or permission evaluation.
- **MUST** Keep evidence relationships in Issue; obtain files, fixed revisions and file existence through named Resource.Information entry points.
- **MUST** Separate Issue content revision from work-state and comment versions; preserve original creation intent across later edits, and record actual accepted changes without reconstructing history.

## Cross-repository Issue follow-up

- **MUST** On first execution or an uncommitted retry, verify same Owner, current management eligibility, full read access at both ends, closed source Issue and destination creation eligibility. Commit the [receipt](model.md#跨庫後續工作) and destination Issue exactly once in one transaction.
- **MUST** On receipt reads and successful replays, match the original actor, resources and both ownership generations with current full read access at both ends. Match the title on replay.
- **MUST NOT** Create Issues or change receipts on read or replay, or treat a workflow job claim as business success.

## Activity

- **MUST** Supply scope and read facts to [Human](../resource/ports.md#human-參與配對) for group resolution and participation decisions. Preserve [Activity](CONTEXT.md#repository-activity-與具名關係) Operation IDs, observation storage and event contracts. Commit accepted observations, pairing, receipts and required events in one attempt.
- **MUST** Map only source-authorized fields of linked Human, Financial, Physical or Information results into Activity through admitted contracts. Verify list, detail and totals after revocation, repeated delivery and missing source results. Exclude storage metadata and never write a second resource history or decide source status from the timeline.
- **MUST** Publish checkout times and the observed resource and affiliation generations without coordinates. Keep review decisions outside Activity and Workflow Runs.

## 協作收件匣與群組派送

- **MUST** Decide [IssueClosed group delivery](CONTEXT.md#line-群組通知) separately from inbox receipt. Recheck repository visibility, archival state, Account binding generation, capability and presence before sending.
- **MUST** Verify details and counts for different recipients of the same source and after revocation when changing inbox behavior.
- **MUST** Verify old events, resubscription, departure and loss of eligibility before delivery when changing event consumption or group delivery.
- **MUST** Restore notification threads using inbox flag-transition rules; Repository Watch and source Issue events retain their respective contracts. [Model](model.md#收件者的通知串) · [Ports](ports.md#協作通知與群組派送)
- **MUST** Keep Watch and notification threads as personal state; source assignments and resource read eligibility follow [Resource Relationship](../domain-map.md#resource-relationship).
- **MUST NOT** Treat delivery records as read eligibility.
- **MUST** Let the Repository inbox own recipient relevance, subscription policy, reason and personal Thread state. Merge effects for the same recipient and source resource; track independent source streams without comparing their versions. Recheck current source eligibility before consumption and disclosure.

## Content

- **MUST** Validate references against fixed revisions and check current read and action eligibility against actual User Repository or Organization Repository ownership. Verify access revocation separately from physical deletion.
- **MUST NOT** Publish download locations without authorization or hard-delete under active retention constraints.
- **SHOULD NOT** Duplicate original attachments for transient LINE parsing.
- **MAY** Use native Storage for named revision retention after approval of an independent retention purpose.
- **MUST** Keep announcements and conversations in Repository. Authorize source access, Owner eligibility and archival state. Preserve original evidence.
- **MUST** Apply source authorization and ownership generations per aggregate item; verify deduplication, revocation and invalidation. Remove withdrawn announcements from collections immediately.

## 群聊與證據

- **MUST** Match policy generation and source revision for parsing writeback, human decisions and source withdrawal. Locate attachments by message identity and source time; recheck authorization between download and provider calls.
- **MUST NOT** Substitute group membership for resource authorization or treat confirmation as downstream fact creation.
- **SHOULD** First verify edits, replay, rescheduling and withdrawal in a single-group case preserving source identity.
- **SHOULD NOT** Guess authors during historical backfill or retain original transcripts downstream.
- **MAY** Provide minimal invalidation facts by source revision when named invalidation consumers exist.
- **MUST** Apply source permissions to group collection, review, tools and summaries. Keep current and legacy writes in conversation. Verify IAM binding and resource generations in the transaction.
- **MUST** Select daily digest items from reauthorized rows at commit using the slot in the current group policy time zone (UTC fallback). Verify local midnight independently of the UTC dispatch schedule.
- **MUST** Use [Resource.Information](../resource/AGENTS.md#knowledge-entries) contracts for files, fixed revisions, knowledge, source authorization and retention.
