<a id="points--program--積分計畫--readme"></a>

# points / program · Points programs · README

[Charter](../CONTEXT.md) · [Domain model](../model.md) · [Operations and verification](../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-points.ts](../../../../application/commands/financial/manage-points.ts), [points-store.ts](../../../../application/ports/out/financial/points-store.ts), [read-points.ts](../../../../application/queries/financial/read-points.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

One new issuance program per enterprise (same enterprise and UID) → Shared balance; One new issuance program per enterprise (same person belongs to two enterprises) → Separate accounts; One new issuance program per enterprise (legacy organization ledger) → Historical reads only, no automatic merging into enterprise balance.

[Responsibility boundary](#architecture) · [points-program.ts](points-program.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/points-ledger.test.ts)

<a id="spec-圖解"></a>

<a id="圖解"></a>

### Diagram guide

Enterprise program and UID jointly define balance; legacy organization ledger is read-only.

ENTERPRISE 1 to 0..1 PROGRAM : issues; PROGRAM 1 to 0..n ACCOUNT : scopes; USER 1 to 0..n ACCOUNT : holds.

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify applicability scope of different programs, including operation and test paths.
