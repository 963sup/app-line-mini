<a id="finance--expense-claim--費用核銷--readme"></a>

# finance / expense-claim · Expense claims · README

[Charter](../governance.md) · [Domain model](../model.md) · [Operations and verification](../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-conversation-expense.ts](../../../../application/resource-manage-conversation-expense.command.ts), [manage-expense-claim.ts](../../../../application/resource-manage-expense-claim.command.ts), [manage-personal-expense.ts](../../../../application/resource-manage-personal-expense.command.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Draft retains original input → Valid currency, amount, and other claim data complete?; Valid currency, amount, and other claim data complete? (No) → Keep draft, do not create formal claim; Valid currency, amount, and other claim data complete? (Yes) → Verify liable organization, fixed receipt, and source eligibility; Verify liable organization, fixed receipt, and source eligibility → Send to another effective Owner for review.

[Responsibility boundary](#architecture) · [expense-draft.ts](../../../../domain/resource-financial-expense-draft.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)

<a id="spec-圖解"></a>

<a id="圖解"></a>

### Diagram guide

Claimant retains draft and completes amount and currency; Expense governance verifies organization, fixed receipt, and source eligibility; Another effective Owner reviews the claim.

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Check whether a draft awaiting supplementary evidence can enter approval, including operation and test paths.
