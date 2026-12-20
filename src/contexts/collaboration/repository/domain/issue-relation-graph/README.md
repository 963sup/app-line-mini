<a id="repository--issue-relation-graph--工項關係--readme"></a>

# repository / issue-relation-graph · Issue relationships · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Repository owns the [graph rule](../../../domain/repository-issue-relation-graph-issue-relations.model.ts). IAM supplies actor eligibility. The [command](../../../application/repository-manage-issue-relations.command.ts) resolves both endpoints and any replacement parent. The [writer](../../../../../infrastructure/persistence/repository/firestore/repository-relations.server.ts) rechecks access, resolves stable Issue IDs and checks the same-kind graph in one transaction. For reparenting, exclude only the replaced edge from the candidate snapshot. Commit its removal, the new edge and the graph version together.

[Persistence contract](../../../contracts/repository-persistence.api.ts) · [Write port](../../../application/repository-manage-issue-relations.out-port.ts). Read references: [ports/out/insights/read-insights.ts](../../../application/repository-read-insights.out-port.ts), [queries/insights/read-insights.ts](../../../application/repository-read-insights.query.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

Reject self-links and directed cycles within each kind. A sub-issue has at most one parent. A parent may have 100 direct children. The longest resulting root-to-leaf path may contain eight edges, including the new edge and the deepest path below the child. Blocking relationships can have multiple incoming edges and do not inherit these tree limits.

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Existing same-type edges A → B → C (add C → A) → Cycle: reject both parent-child and dependency; Existing same-type edges A → B → C (add D → B as second parent) → Reject in parent-child mode; Existing same-type edges A → B → C (add D → B as acyclic dependency) → Allow in dependency mode.

[Responsibility boundary](#architecture) · [REPO-GRAPH-01](../../../../../../docs/oracles/repository/issue-relations.md) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-relations.test.ts)

<a id="施工順序"></a>

## Implementation sequence

Resolve endpoint permissions, check the versioned snapshot, then commit the accepted change. A repeated link to an existing edge succeeds without advancing the version. A rejected move preserves the original parent.

<a id="待核對"></a>

## Pending verification

- [x] [Graph Oracle](../../../../../../tests/oracles/repository/repository-issue-relations.oracle.test.ts) checks ordered and reversed snapshots, self-links, cycles, parent count, width and depth.
- [ ] Verify the public operations with real actor eligibility, including concurrent revocation. The pure Oracle covers only the graph decision.

[Dependency endpoints](../../../domain/repository-issue-relation-graph-dependency-insights.model.ts) compare authorized Repositories with actual Issue ownership; unknown legacy state is not counted as closed. [Verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/source-insights.test.ts)
