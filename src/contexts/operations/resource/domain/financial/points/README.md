<a id="points-開發導覽"></a>

# Points development guide

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Verify balances within the same program against version and immutable transactions; expense governance belongs to Finance.

<a id="financial-overview"></a>

[Authoritative Resource overview](../../../README.md#diagram-overview)

[Current architecture · Domain module development baseline](../../../../../../../docs/development/architecture.md#領域模組的開發基線)

The Enterprise issues points and owns the ledger. An authorized Organization may grant points only to its own eligible members. Points are internal rewards and do not represent currency or wages.

[Charter](CONTEXT.md) · [Operations and verification](ports.md)

<a id="程式安置"></a>

## Code placement

- For issuance eligibility, inspect issuer in `program` and organization affiliation generation in `authorization`.
- `account` owns balances and sequence numbers. `transaction` records grants, deductions, and full reversals.
- Ledger reads and writes reside in `queries/ledger` and `commands/ledger` under `application/`. Cross-domain dependencies are defined by `ports/out/ledger`; RPC, composition, and persistence contracts reside in `contracts/`.

[Finance financial governance](../governance.md) enables grant governance through root budget, using named same-scope Points transactions and source receipts without creating a second ledger.

<a id="依驗收目標選模組"></a>

## Select modules by verification goal

- [account](account/README.md) — Recalculate post-reversal balance from ledger.
- [authorization](authorization/README.md) — Verify operation eligibility across programs.
- [program](program/README.md) — Verify applicability scope of different programs.
- [transaction](transaction/README.md) — Verify original transaction and balance when replaying reversal request.

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任邊界"></a>

### Responsibility boundary

[Charter](CONTEXT.md) · [Domain Map](../../../../../domain-map.md)

<a id="領域模組"></a>

### Domain modules

The module entry points and their distinct verification goals are listed under Select modules by verification goal.

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

- Reviewer → Program transactions: Query by enterprise program and UID
- Program transactions → Reviewer: Version order and balance after each transaction
- Reviewer → Member account: Read account in same program
- Member account → Reviewer: Current version and balance
- Note (reviewer): Verify same-version data; separate accounts across programs

[Delivery stages](CONTEXT.md) · [Operations and eligibility](ports.md) · [Decision criteria](model.md) · [Responsibility boundary](#architecture)

<a id="對照案例"></a>

### Comparison cases

Same UID has balances in E1 and E2 → Transaction source; Transaction source (Finance) → Return to original entry point; Transaction source (reversible direct E1 grant) → Full reversal; Full reversal (same actor and intent replay) → E1 offset only once; Full reversal → E2 unchanged.

[Charter](CONTEXT.md) · [points-transaction.ts](../../../../domain/resource-financial-points-transaction.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/points-ledger.test.ts)

<a id="施工順序"></a>

## Implementation sequence

Verify account balances and transaction records by program.

<a id="待核對"></a>

## Pending verification

- [ ] Verify account balances and transaction records by program, including operation and test paths.
