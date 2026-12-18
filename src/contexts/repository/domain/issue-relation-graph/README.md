<a id="repository--issue-relation-graph--工項關係--readme"></a>

# repository / issue-relation-graph · Issue relationships · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

The [graph rule](../../../iam/domain/relationship/issue-hierarchy.ts) checks one relation kind against the transaction snapshot. [Persistence contract](../../contracts/persistence.ts) · [Write port](../../application/ports/out/issue-relation-graph/manage-issue-relations.ts). Read references: [ports/out/insights/read-insights.ts](../../application/ports/out/insights/read-insights.ts), [queries/insights/read-insights.ts](../../application/queries/insights/read-insights.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Existing same-type edges A → B → C (add C → A) → Cycle: reject both parent-child and dependency; Existing same-type edges A → B → C (add D → B as second parent) → Reject in parent-child mode; Existing same-type edges A → B → C (add D → B as acyclic dependency) → Allow in dependency mode.

[Responsibility boundary](#architecture) · [issue-hierarchy.ts](../../../iam/domain/relationship/issue-hierarchy.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-relations.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Check handling of cycles in parent-child or dependency relationships, including operation and test paths.

[Dependency endpoints](dependency-insights.ts) compare authorized Repositories with actual Issue ownership; unknown legacy state is not counted as closed. [Verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/source-insights.test.ts)
