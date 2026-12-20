<a id="project--project-view--已儲存視圖--readme"></a>

# project / project-view · Saved views · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [list-my-projects.ts](../../../application/project-list-my-projects.out-port.ts), [manage-views.ts](../../../application/project-manage-views.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Three authorized records, preserving source order and set → Filter by title fragment; Filter by title fragment (matches ignoring case) → List matching Items in original order; Filter by title fragment (no match) → Return empty set; List matching Items in original order & return empty set (clear criteria) → Three authorized records with source order and set preserved.

[Responsibility boundary](#architecture) · [select-project-items.ts](../../../../../app/features/project/views/project-select-project-items.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/project-view-selection.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Compare the original set of included Items after filtering, including operation and test paths.
