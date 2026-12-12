# Content

- **MUST** Validate references against fixed revisions; verify access revocation separately from physical deletion.
- **MUST NOT** Publish download locations without authorization or hard-delete under active retention constraints.
- **MUST** Check current read and action eligibility against actual User Repository or Organization Repository ownership.
- **SHOULD NOT** Duplicate original attachments for transient LINE parsing.
- **MAY** Use native Storage for named revision retention after approval of an independent retention purpose.
- **MUST** Allocate responsibilities to existing announcement and file modules. Content owns fixed File revisions; authorize against actual full Repository read access, Owner eligibility and archival state. Preserve originals and fixed revisions. [Handover decision](../../../docs/decisions/README.md#decision-0023) · [Model](model.md) · [Ports](ports.md)
- **MUST** Apply source authorization and ownership generations per aggregate item; verify deduplication, revocation and invalidation. Remove withdrawn announcements from collections immediately.
