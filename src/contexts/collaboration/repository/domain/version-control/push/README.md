<a id="repository--push--推送變更--readme"></a>

# repository / push · Push changes · README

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

- Note (request A, request B): C2 and C3 are both valid descendants of C1
- Request A → Branch HEAD: Expect C1, advance to C2
- Branch HEAD → Request A: Success, HEAD is C2
- Request B → Branch HEAD: Expect C1, advance to C3
- Branch HEAD → Request B: Recheck fails, HEAD remains C2
- Note (request A, request B): Reversing the order still accepts only the first valid push

[Responsibility boundary](#architecture) · [push.ts](../../../../domain/repository-version-control-push.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/version-control/version-control.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Check handling of a stale base revision, including operation and test paths.
