<a id="file-領域契約"></a>

# File domain contract

[Current architecture · Domain module development baseline](../../../../../../../docs/development/architecture.md#領域模組的開發基線)

- File belongs to Resource.Information within one Repository, responsible for original content, revisions, sources, and evidence location. Updating content adds an immutable revision, retaining identity of old revisions.

Same revision may be referenced by multiple documents and Issues → Fixed fileId and revisionId; Fixed fileId and revisionId → Record page or paragraph when needed; Fixed fileId and revisionId → Adding new revision preserves original reference.

- On creating references, verify reference owner and File are in the same Repository and check reference-side write access and evidence revision read access. Display and projections use source permissions. Preserve historical evidence and grant access separately.
- Reject hard deletion of revisions subject to retention obligations or still serving as valid evidence. Verification covers old references remaining traceable after updates and references no longer disclosing originals after revocation.

<a id="寫入與查詢"></a>

## Writes and queries

- Original file bytes are stored in Cloud Storage for Firebase; Firestore stores Repository, File, Revision, filename, size, and object location. Publish revision only after original file write succeeds; reverify source Repository read permission for download.

Verify full Repository read access and data in same snapshot (readable empty Repository) → Empty list; Verify full Repository read access and data in same snapshot (revoked or Repository absent) → not-found.

- Only effective source Owner may upload files to an active Repository to create files or append immutable revisions. Append carries expected revision; replay returns the same revision. Inputs and boundaries follow [write contract](../../../../application/resource-write-file.command.ts) and [query contract](../../../../application/resource-read-files.query.ts).

Issue details evidence selection, fixed revisions, and removal follow [reference contract](../../../../../collaboration/application/repository-manage-issue-evidence.command.ts).

[Corresponding verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/integration/information/write-file.test.ts) · [Corresponding verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-evidence.test.ts)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [commands/file/write-file.ts](../../../../application/resource-write-file.command.ts), [read-files.ts](../../../../application/resource-read-files.out-port.ts), [ports/out/file/write-file.ts](../../../../application/resource-write-file.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

[Operations and eligibility](../../../ports.md) · [Model](../model.md)

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

One File has zero or more Revisions → Logical key of fixed revision: fileId + revisionId; Logical key of fixed revision: fileId + revisionId (specify v1 then add v2) → Read only v1, original reference unchanged; Logical key of fixed revision: fileId + revisionId (reselect same file and revision) → Reject.

[Charter: scope and delivery stage](../../../CONTEXT.md) · [Responsibility boundary](#architecture) · [extraction-sources.ts](../../../../domain/resource-information-extraction-sources.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/integration/information/read-files.test.ts)

[Fixed reference verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/reference.test.ts) checks that existing references still point to the selected revision after source update.
