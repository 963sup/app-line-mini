<a id="project-item-領域契約"></a>

# Project Item domain contract

[Current architecture · Domain module development baseline](../../../../../../docs/development/architecture.md#領域模組的開發基線)

- Formal inclusion is unique by (projectId, issueId); writes must prevent duplicate concurrent inclusion atomically.
- Project defines fields; Item holds field values and a stable reference to the source Issue. Project maintains draft content. Conversion creates an Issue in the destination Repository and binds original Item in the same transaction, preserving order and field values. Repository subsequently supplies source content.
- Inclusion requires Project management and source Issue read permissions. Reads, searches, counts, notifications, exports, and caches must respect effective permissions at both ends. Modification of source fields requires source write authorization.
- Removing Items affects only inclusion and Project fields. Cross-Repository inclusion does not require first creating a Project link on the Repository page. Removing navigation links preserves existing Items.

Listed → Archived: Remove from normal views, retain inclusion and field values; Archived → Listed: Restore; Listed → Removed: Delete inclusion independently, retain original Issue.

[GitHub archiving items](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-items-in-your-project/archiving-items-from-your-project)

- Project managers can remove inclusions whose source read access was lost. Handle through operation identity within Project scope, without disclosing source information in response.

- Creation receipt identifies replay by original title; retain original Item identity after rename or conversion. Draft title and body may be edited independently by content version; conversion preserves latest content and Project fields. Deleted drafts cannot be converted, restored, or have fields written again; replay of creation cannot revive them.

<a id="規劃狀態與來源狀態"></a>

## Planning status and source status

- Current Status is a Project-owned single-select field. Changing Item planning status does not rewrite Issue open/closed state or closure reason. [Field and status verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project-field/manage-fields.test.ts)

<a id="尚未啟用的狀態同步"></a>

### Status synchronization not yet enabled

- The following is target design. Issue status synchronization is disabled by default. When enabled, match status names only for same-Owner sources, ignoring case, extra spaces, and emoji. When source change has no matching option, preserve Item value. Moving to unmatched or Duplicate options does not change source; Duplicate requires source operation to specify duplicate target. If source write is rejected, return to source-matching option. Built-in status workflows prefer matching options, otherwise use workflow configuration. Editing through synchronized field changes Issue via source command and authorization. Independent fields are updated only by Project use cases or configured workflows.

<a id="驗收"></a>

## Verification

- Verify cross-Owner inclusion, the same resource in different Projects, replay and concurrent inclusion in one Project, source revocation, and preservation of source Issue after removal of inclusion or deletion of Project.

[Corresponding verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/application/project-item/manage-issue-items.test.ts)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

The following compares decisions before draft use cases call write Ports. Both use cases return `forbidden` on failed permission checks.

- Authorized draft operation (create) → Valid title?; Valid title? (No) → invalid; Valid title? (Yes) → Create with trimmed title.
- Authorized draft operation (edit) → Valid title and body length no more than 8192?; Valid title and body length no more than 8192? (No) → conflict; Valid title and body length no more than 8192? (Yes) → Pass original command and expected version.
- Authorized draft operation (delete) → Pass original command and expected version; Create with trimmed title (obtain Item ID) → ok; Pass original command and expected version (write succeeds) → ok.
- Create with trimmed title (no Item ID obtained) → conflict; Pass original command and expected version (write Port returns false) → conflict.

After trimming leading and trailing whitespace, title must be 1 to 512 UTF-16 code units. Item ID is returned only on successful creation. See [comparison cases](#spec-對照案例) for identity and source reference on conversion.

[Create draft](../../../application/project-create-draft-issue.command.ts) · [Edit and delete](../../../application/project-manage-draft.command.ts)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

Verify Item identity and source reference after converting draft to Issue.

[Operations and eligibility](../../ports.md) · [Model](../../model.md)

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Convert draft to Issue: check inclusion and target (first conversion) → Draft → Linked, retain Item identity, order, and field values; Convert draft to Issue: check inclusion and target (already references same Issue) → Plan replay; destination still must confirm; Convert draft to Issue: check inclusion and target (different Issue or inclusion absent) → reject; do not change source reference.

[Charter: scope and delivery stage](../../CONTEXT.md) · [Responsibility boundary](#architecture) · [project-item.ts](../../../domain/project-planning-project-item.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project-item/convert-draft-issue.test.ts)

[Conversion and query verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/application/project-item/manage-issue-items.test.ts) covers changing to different Issue, Owner transfer, destination Repository mismatch, source rejection, and revocation across pages. Replay only checks source; allow creation and binding only on first conversion.
