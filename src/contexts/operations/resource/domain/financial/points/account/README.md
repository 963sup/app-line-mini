<a id="points--account--積分帳戶--readme"></a>

# points / account · Points accounts · README

[Charter](../CONTEXT.md) · [Domain model](../model.md) · [Operations and verification](../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-points.ts](../../../../../application/resource-manage-points.command.ts), [operate-points.ts](../../../../../application/resource-operate-points.command.ts), [points-dependencies.ts](../../../../../application/resource-points-dependencies.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

A and B in same enterprise each receive 10 points, then fully reverse A's direct grant (Account A) → Return to opening balance; A and B in same enterprise each receive 10 points, then fully reverse A's direct grant (Account B) → Still increased by 10; A and B in same enterprise each receive 10 points, then fully reverse A's direct grant (verify per account) → Versions consecutive and post-transaction balances consistent.

[Responsibility boundary](#architecture) · [points-account.ts](../../../../../domain/resource-financial-points-account.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/points-ledger.test.ts)

<a id="spec-圖解"></a>

<a id="圖解"></a>

### Diagram guide

Example: Grant 10 points each to A and B; reverse only A's 10, B retains original 10. Original transaction and reversal history both retained.

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Recalculate post-reversal balance from ledger, including operation and test paths.
