<a id="project--project--專案容器--readme"></a>

# project / project · Project containers · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [create-project.ts](../../../application/project-create-project.command.ts), [manage-project.ts](../../../application/project-manage-project.command.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Same-name Projects: Owner A and Owner B each have number 1 (query separately) → Distinguish by Owner plus number; name is insufficient for location; create with whitespace-only title → invalid, do not call persistence.

[Responsibility boundary](#architecture) · [create-project.ts](../../../application/project-create-project.command.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/business-workspace.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Check Owner scope for Projects with the same name, including operation and test paths.
