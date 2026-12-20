<a id="repository--discussion--討論與答案--readme"></a>

# repository / discussion · Discussions and answers · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-discussions.ts](../../../application/repository-manage-discussions.out-port.ts), [ports/out/insights/read-insights.ts](../../../application/repository-read-insights.out-port.ts), [queries/insights/read-insights.ts](../../../application/repository-read-insights.query.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Accepting an answer requires checking a valid comment and version in the same discussion. Only changing selection increments collaboration revision and publishes an event; repeat acceptance follows original discussion version contract. Announcement publishing adds maintenance eligibility checks within current transaction; replay compares creation-time hash, and legacy records compare original fields. No replay after withdrawal.

[Responsibility boundary](#architecture) · [discussions.server.ts](../../../../../infrastructure/persistence/repository/firestore/repository-discussions.server.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/discussion/manage-discussions.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify the discussion to which an answer belongs, including operation and test paths.
