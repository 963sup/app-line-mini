<a id="repository--tags--版本標記--readme"></a>

# repository / tags · Version tags · README

[Charter](../../../CONTEXT.md) · [Domain model](../../../model.md) · [Operations and verification](../../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-version-control.ts](../../../application/commands/version-control/manage-version-control.ts), [store.ts](../../../application/ports/out/version-control/store.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Tag points to C1 (branch advances to C2) → Tag still points to C1; Tag points to C1 (create same-name tag) → conflict; Tag points to C1 (delete with mismatching expectedCommitId such as C2) → Reject, retain tag pointing to C1.

[Responsibility boundary](#architecture) · [manage-version-control.ts](../../../application/commands/version-control/manage-version-control.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/version-control/version-control.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify revision referenced by the tag, including operation and test paths.
