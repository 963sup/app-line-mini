<a id="points--transaction--積分交易--readme"></a>

# points / transaction · Points transactions · README

[Charter](../CONTEXT.md) · [Domain model](../model.md) · [Operations and verification](../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

After checking current operation eligibility, target member, and issuance program, `changePoints` distinguishes replay from new changes by transaction ID. The [transaction model](../../../../../domain/resource-financial-points-transaction.model.ts)'s pointsReceiptIdentity determines deduplication within an account; persistence Adapters only encode account and that identity into the existing document key.

- Existing transaction? (Yes) → ID, issuer, holder, and intent match?; ID, issuer, holder, and intent match? (No) → conflict; ID, issuer, holder, and intent match? (Yes) → Reuse original transaction.
- Existing transaction? (No) → Required financial intent ID missing?; Required financial intent ID missing? (Yes) → forbidden; Required financial intent ID missing? (No) → Account and transaction decisions pass?
- Account and transaction decisions pass? (No) → conflict; Account and transaction decisions pass? (Yes) → Atomically append transaction and update balance; Atomically append transaction and update balance → Manager or holder?
- Reuse original transaction → Manager or holder?; Manager or holder? (Yes) → Return transaction; Manager or holder? (No) → Return delegation receipt only.

New grants subject to budget control require financial intent ID. Delegation receipts contain only transaction ID, points changed, source organization, and time. Reversals read original transaction separately; see [Points model](../model.md) for calculation and deduplication.

[Transaction decision](../../../../../application/resource-manage-points.command.ts) · [Identity and budget criteria](../../../../../application/resource-operate-points.command.ts) · [Ledger read/write Port](../../../../../application/resource-points-store.out-port.ts)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

[Pure model tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/domain/financial/points/points.test.ts) verify deduplication identity, original transaction, account, and balance. Integration tests independently encode and verify existing grant and reversal document keys.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Multiple reversals of the same direct grant deduplicate by original transaction ID. First eligible reversal creates only one opposite transaction, checking reversalOf and balance. Exact replay by same actor does not deduct points again; changed actor or intent is not successful replay.

[Responsibility boundary](#architecture) · [points-transaction.ts](../../../../../domain/resource-financial-points-transaction.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/points-ledger.test.ts)
