<a id="finance--budget--預算--readme"></a>

# finance / budget · Budgets · README

[Charter](../governance.md) · [Domain model](../model.md) · [Operations and verification](../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [operate-budget.ts](../../../../application/resource-operate-budget.command.ts), [operate-disbursement.ts](../../../../application/resource-operate-disbursement.command.ts), [receive-checkout.ts](../../../../application/resource-receive-checkout.handler.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

Verify budget generation, allocation, and available allowance.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Verify budget period and generation for an expense → Capacity 100: allocated 30, consumed 20; Capacity 100: allocated 30, consumed 20 (query available allowance) → 100 − 30 − 20 = 50; Capacity 100: allocated 30, consumed 20 (reduce capacity to 49, below total allocation and consumption) → Reject, original allowance unchanged; Verify budget period and generation for an expense (affiliation or ownership generation changes) → Do not reuse original allowance.

[Responsibility boundary](#architecture) · [budget.ts](../../../../domain/resource-financial-budget.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/finance-budget.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify budget period to which an expense belongs, including operation and test paths.
