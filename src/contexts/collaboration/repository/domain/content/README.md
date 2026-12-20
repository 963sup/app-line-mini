<a id="repository--announcement--文字公告--readme"></a>

# repository / announcement · Text announcements · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-announcement.ts](../../../application/repository-manage-announcement.command.ts), [manage-restricted-announcement.ts](../../../application/repository-manage-restricted-announcement.command.ts), [announcement-store.ts](../../../application/repository-announcement-store.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

Verify announcement read eligibility for restricted sources.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Announcement published at version v (withdraw) → withdrawn, increment version; withdrawn, increment version (operate with old version) → Reject overwrite; withdrawn, increment version (reread with old ID) → Recheck current read access; Recheck current read access (recipient revoked) → Cannot obtain content.

[Responsibility boundary](#architecture) · [announcement.ts](../../../domain/repository-content-announcement.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)

<a id="個人收件與已讀"></a>

### Personal inbox and read state

[Announcement queries](../../../application/repository-read-announcement-feed.query.ts) first combine candidates from personal, organization, and direct grants and recheck read access in the same snapshot. Withdrawn content cannot enter the inbox. Read state applies only to the specified version of the source generation. [HTTP cases (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts) verify edits, withdrawal, revocation, and rejection when the full-read limit is exceeded.
