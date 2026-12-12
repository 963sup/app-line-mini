# Conversation

- **MUST** Match policy generation and source revision for parsing writeback, human decisions and source withdrawal. Locate attachments by message identity and source time; recheck authorization between download and provider calls.
- **MUST NOT** Substitute group membership for resource authorization or treat confirmation as downstream fact creation.
- **SHOULD** First verify edits, replay, rescheduling and withdrawal in a single-group case preserving source identity.
- **SHOULD NOT** Guess authors during historical backfill or retain original transcripts downstream.
- **MAY** Provide minimal invalidation facts by source revision when named invalidation consumers exist.
- **MUST** Let Conversation take over current and legacy-generation writes under the source charter; check binding and resource generations through Interaction within the transaction. [Model](model.md) · [Ports](ports.md)
