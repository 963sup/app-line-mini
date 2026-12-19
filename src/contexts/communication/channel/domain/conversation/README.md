<a id="repository--conversation--群聊證據--readme"></a>

# Channel / conversation · Group conversation evidence · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

[Operation use cases](../../application/commands/conversation-services/conversation/operate-conversation.ts) select a snapshot or write transaction and recheck source after the model returns. Private messaging verifies recipient using a second identity query; do not deliver content after rebinding or revocation.

Direct references: [archive-attachment.ts](../../application/commands/conversation-services/conversation/archive-attachment.ts), [deliver-conversation-response.ts](../../application/commands/conversation-services/conversation/deliver-conversation-response.ts), [operate-confirmed-tool.ts](../../application/commands/conversation-services/conversation/operate-confirmed-tool.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Candidate revisions from the same source snapshot → Targets all exist and are unique within batch?; Targets all exist and are unique within batch? (No: missing target or duplicate revision) → Reject whole batch; Targets all exist and are unique within batch? (Yes) → Apply candidate revisions, still pending human confirmation; Apply candidate revisions, still pending human confirmation → Recheck policy and source before using evidence.

[Responsibility boundary](#architecture) · [review-candidates.ts](review-candidates.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/conversation/candidate.test.ts)

<a id="來源與可見範圍"></a>

### Source and visibility scope

[Background processing and personal queries](../../application/queries/conversation-services/conversation/permits-conversation-policy.ts) match policy generation and actor respectively; both recheck expiry and current binding. Check attachments before downloading and before publishing. [Attachment cases (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/application/conversation/digest-recipient.test.ts) and [summary cases (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/application/conversation/scheduled-digest.test.ts) cover withdrawal, version changes, and invalid recipients.
