<a id="project--task--獨立工作清單--readme"></a>

# project / task · Standalone task lists · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-project-task.ts](../../../application/project-manage-project-task.command.ts), [task-store.ts](../../../application/project-task-store.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

Verify personal task completion, reopening, and handoff restrictions.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Own Task: incomplete → Own Task: completed : Complete, set completedAt; Own Task: completed → Own Task: incomplete : Reopen, clear completedAt; Own Task: completed → Own Task: completed : Reject handoff to Project draft; note right of Own Task: completed : Task completion is independent of whether the source Issue is closed.

[Responsibility boundary](#architecture) · [task.ts](../../../domain/project-planning-task.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Distinguish list completion from closure of the source Issue, including operation and test paths.
