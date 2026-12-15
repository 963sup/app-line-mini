# Content

- **MUST** Validate references against fixed revisions; verify access revocation separately from physical deletion.
- **MUST NOT** Publish download locations without authorization or hard-delete under active retention constraints.
- **MUST** Check current read and action eligibility against actual User Repository or Organization Repository ownership.
- **SHOULD NOT** Duplicate original attachments for transient LINE parsing.
- **MAY** Use native Storage for named revision retention after approval of an independent retention purpose.
- **MUST** Keep announcements, files, conversation evidence and [knowledge entries](model.md#knowledge-entry) in their own modules. Content owns fixed File revisions; authorize against actual full Repository read access, Owner eligibility and archival state. Preserve originals and fixed revisions. [Model](model.md) · [Ports](ports.md)
- **MUST** Apply source authorization and ownership generations per aggregate item; verify deduplication, revocation and invalidation. Remove withdrawn announcements from collections immediately.

## 群聊與證據

- **MUST** Match policy generation and source revision for parsing writeback, human decisions and source withdrawal. Locate attachments by message identity and source time; recheck authorization between download and provider calls.
- **MUST NOT** Substitute group membership for resource authorization or treat confirmation as downstream fact creation.
- **SHOULD** First verify edits, replay, rescheduling and withdrawal in a single-group case preserving source identity.
- **SHOULD NOT** Guess authors during historical backfill or retain original transcripts downstream.
- **MAY** Provide minimal invalidation facts by source revision when named invalidation consumers exist.
- **MUST** Apply source permissions to group collection, review, tools and summaries. Keep current and legacy conversation writes in the conversation module under the source charter; check binding and resource generations through Account group binding within the transaction. [Model](model.md) · [Ports](ports.md)

- **MUST** Select daily digest items from reauthorized rows at commit using the slot in the current group policy time zone (UTC fallback). Verify local midnight independently of the UTC dispatch schedule.

## Knowledge entries

- **MUST** Check valid revisions and required sources during publication and reads; verify withdrawal or invalidation stops associated disclosure.
- **MUST NOT** Complete knowledge verification directly from summaries, model confidence, Wiki edits or announcement confirmation.
- **SHOULD** First verify curation and publication using fixed evidence in one scope.
- **MUST NOT** Replace source and publication permissions with global categories or indexes.
- **MAY** Provide minimal publication events when actual consumers and safe invalidation delivery exist.
- **MUST** Apply [knowledge entry eligibility](CONTEXT.md#知識條目) independently of file retention. [Ports](ports.md#知識條目)
