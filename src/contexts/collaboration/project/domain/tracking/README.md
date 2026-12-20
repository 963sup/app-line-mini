<a id="project--project-field--專案欄位--readme"></a>

# project / project-field · Project fields · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [list-my-projects.ts](../../../application/project-list-my-projects.out-port.ts), [manage-fields.ts](../../../application/project-manage-fields.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

- Numeric field (write) → Verify Project ownership of field and value; Verify Project ownership of field and value (number 3) → Write numeric value; Verify Project ownership of field and value (null) → Clear.
- Verify Project ownership of field and value (string 3) → Reject write; Numeric field (projection) → Field definition exists?; Field definition exists? (No) → Omit value.
- Field definition exists? (Definition exists but value invalid) → Project as null.

[Responsibility boundary](#architecture) · [project-field.ts](../../../domain/project-tracking-project-field.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project-field/manage-fields.test.ts)

<a id="欄位識別與撤權"></a>

### Field identity and revocation

[Field and Item decisions](../../../domain/project-planning-project-item.model.ts) verify identity, type, and version against definitions in the destination Project. When document key and definition ID differ, reject writes and creation replay, and omit the definition on reads. Items referencing an Issue still recheck source read permission on same-value replay and archival. [Domain counterexamples (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/domain/project-field.test.ts) · [Transactions and rereads (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project-field/manage-fields.test.ts)
