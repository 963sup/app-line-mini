<a id="repository--pull--拉取變更--readme"></a>

# repository / pull · Pull changes · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-version-control.ts](../../../application/repository-manage-version-control.command.ts), [store.ts](../../../application/repository-store.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Create Pull Request: Both HEADs equal? (Yes) → Reject creation; Create Pull Request: Both HEADs equal? (No) → Record source and target HEADs; Record source and target HEADs → Both endpoints still match snapshot at merge time?; Both endpoints still match snapshot at merge time? (Yes) → Continue merge checks; Both endpoints still match snapshot at merge time? (No, even if only target advances) → Reject advancing target with stale snapshot.

[Responsibility boundary](#architecture) · [pull-request.ts](../../../domain/repository-review-pull-request.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/version-control/version-control.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Compare source and target revisions, including operation and test paths.
