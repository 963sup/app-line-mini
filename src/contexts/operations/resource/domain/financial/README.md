<a id="finance-開發導覽"></a>

# Finance development guide

Resource.Financial is the sole source for budgets, financial intents, expense claims, Points programs, and ledger. Existing Finance and Points Operation IDs are compatibility names only. Models, use cases, contracts, and collection ownership belong to Resource; transaction Adapters preserve existing data paths.

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Approval, budget consumption, and required points transactions succeed together according to source contracts; estimates are not payments.

<a id="financial-overview"></a>

[Authoritative Resource overview](../../README.md#diagram-overview)

[Current architecture · Domain module development baseline](../../../../../../docs/development/architecture.md#領域模組的開發基線)

Resource.Information fixed receipt revisions → Finance personal expense drafts, claims, and manual review; Finance budgets, payment requests, rewards, and checkout review → Sole Points ledger; Group conversation expense reporting → Does not establish approval or settlement; External payment → Not implemented in this domain.

<a id="程式安置"></a>

## Code placement

- For claims and review, consult `expense-claim`. Verify original currency amount and receipt revision fixed at submission.
- For budget adjustment, allocation, consumption, and deduction reversal, see [Budget](../../../domain/resource-financial-budget.model.ts). [Checkout events](../../../application/resource-receive-checkout.handler.ts) create pending review intents only. For approval, see [Disbursement](../../../application/resource-operate-disbursement.command.ts); trace Points transaction receipts when balances are involved.

<a id="公開入口"></a>

## Public entry points

[Financial vocabulary](language.md) · [Points](points/README.md) · [Public contracts](../../../contracts/resource-application.api.ts) · [Operations and verification](ports.md) · [Expense drafts, fixed receipts, and manual review (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts).

<a id="依驗收目標選模組"></a>

## Select modules by verification goal

- [budget](budget/README.md) — Verify budget generation, allocation, and available allowance.
- [disbursement](disbursement/README.md) — Verify payment requests, checkout review, and points transactions.
- [expense-claim](expense-claim/README.md) — Check whether drafts awaiting supplementary evidence can enter approval.

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任邊界"></a>

### Responsibility boundary

[Charter](governance.md) · [Domain Map](../../../../domain-map.md)

<a id="領域模組"></a>

### Domain modules

- [Expense claims](expense-claim/README.md)
- [Budgets](budget/README.md)
- [Disbursement intent](disbursement/README.md)

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

Verify authorization and evidence scope for manual expense approval.

[Delivery stages](governance.md) · [Operations and eligibility](ports.md) · [Decision criteria](model.md) · [Responsibility boundary](#architecture)

<a id="分別核對核准與實付的證據"></a>

#### Verify approval and actual payment evidence separately

Inspect expense case → Confirm approval from decision record; Inspect expense case → Confirm actual payment from payment evidence; Confirm approval from decision record (approval only) → Actual payment remains unverified.

<a id="對照案例"></a>

### Comparison cases

Reviewer (claimant) → Prohibit self-approval; Reviewer (another eligible direct Owner in the same organization) → Independent review; Independent review → Reread original currency, amount, and receipt revision unchanged; Independent review (approved) → Does not prove actual payment; payment evidence and settlement responsibility remain undecided.

[Charter](governance.md) · [expense-claim.ts](../../../domain/resource-financial-expense-claim.model.ts)

<a id="施工順序"></a>

## Implementation sequence

Verify evidence for approval and actual payment separately.

<a id="待核對"></a>

## Pending verification

- [ ] Verify evidence for approval and actual payment separately, including operation and test paths.
