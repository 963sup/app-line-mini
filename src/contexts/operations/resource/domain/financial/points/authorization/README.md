<a id="points--authorization--積分授權--readme"></a>

# points / authorization · Points authorization · README

[Charter](../CONTEXT.md) · [Domain model](../model.md) · [Operations and verification](../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-points.ts](../../../../../application/resource-manage-points.command.ts), [operate-points.ts](../../../../../application/resource-operate-points.command.ts), [points-store.ts](../../../../../application/resource-points-store.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

Verify operation eligibility across programs.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Organization leaves and rejoins original enterprise (reuse old delegation) → Different affiliation generation invalidates delegation; Organization leaves and rejoins original enterprise (delegate again) → Actor is effective Owner of this organization?; Actor is effective Owner of this organization? (No) → Cannot grant under this delegation; Actor is effective Owner of this organization? (Yes) → Grant only to current roster members of organization; cannot deduct or reverse.

[Responsibility boundary](#architecture) · [points-authorization.ts](../../../../../domain/resource-financial-points-authorization.policy.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/points-ledger.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify operation eligibility across programs, including operation and test paths.
