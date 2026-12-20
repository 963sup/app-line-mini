<a id="repository--commits--版本提交--readme"></a>

# repository / commits · Version commits · README

[Charter](../../../CONTEXT.md) · [Domain model](../../../model.md) · [Operations and verification](../../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-version-control.ts](../../../../application/repository-manage-version-control.command.ts), [manage-issue.ts](../../../../application/repository-manage-issue.in-port.ts), [store.ts](../../../../application/repository-store.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Same lineage: root C1 has an empty parent set → Child commit C2 has C1 as first parent ID; C2 has C1 as first parent ID (read C1) → Traceable to root; C2 has C1 as first parent ID (referenced parent cannot be read) → Broken chain; do not treat as root; C2 has C1 as first parent ID (specify itself or another lineage as parent on commit) → Creation fails.

[Responsibility boundary](#architecture) · [commit.ts](../../../../domain/repository-version-control-commit.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/version-control/version-control.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Check relationship between a commit and its parent revisions, including operation and test paths.
