<a id="repository--label--標籤--readme"></a>

# repository / label · Labels · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-labels.ts](../../../application/repository-manage-labels.out-port.ts), [read-labels.ts](../../../application/repository-read-labels.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Two Repositories have same-name labels, target is R1 Issue (specify valid R1 label) → Create relationship in R1; Two Repositories have same-name labels, target is R1 Issue (specify R2 label) → Reject; no relationship or timeline write.

[Responsibility boundary](#architecture) · [classifications.server.ts](../../../../../infrastructure/persistence/repository/firestore/repository-classifications.server.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/label/manage-labels.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Check identities of same-name labels across Repositories, including operation and test paths.
