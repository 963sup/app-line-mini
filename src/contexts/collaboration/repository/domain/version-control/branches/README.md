<a id="repository--branches--分支--readme"></a>

# repository / branches · Branches · README

[Charter](../../../CONTEXT.md) · [Domain model](../../../model.md) · [Operations and verification](../../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-version-control.ts](../../../../application/repository-manage-version-control.command.ts), [store.ts](../../../../application/repository-store.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

main and review both point to C1 (fast-forward main to descendant C2) → main points to C2; review still points to C1; main points to C2; review still points to C1 (use C1 again as expected HEAD of main) → Reject; no new branch value, snapshot unchanged.

[Responsibility boundary](#architecture) · [push.ts](../../../../domain/repository-version-control-push.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/version-control/version-control.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify referenced commits before and after moving a branch, including operation and test paths.
