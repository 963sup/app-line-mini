<a id="repository--fork--資源分叉--readme"></a>

# repository / fork · Resource forks · README

[Charter](../../../CONTEXT.md) · [Domain model](../../../model.md) · [Operations and verification](../../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-version-control.ts](../../../../application/repository-manage-version-control.command.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Source R1 points to C1 (verify source and initial branch) → New identity R2 initially points to C1; New identity R2 initially points to C1 (update R2 independently) → R2 points to C2, R1 still points to C1; New identity R2 initially points to C1 (read or copy) → Caller separately verifies permission; lineage indicates source only.

[Responsibility boundary](#architecture) · [fork.ts](../../../../domain/repository-version-control-fork.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/version-control/version-control.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify fork source and new resource identity, including operation and test paths.
