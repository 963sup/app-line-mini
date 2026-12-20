<a id="resourceinformation--knowledge-entry--知識條目--readme"></a>

# Resource.Information / knowledge-entry · Knowledge entries · README

[Charter](../../../CONTEXT.md) · [Domain model](../model.md) · [Operations and verification](../../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-knowledge-entry.ts](../../../../application/resource-manage-knowledge-entry.command.ts), [knowledge-entry-store.ts](../../../../application/resource-knowledge-entry-store.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Draft (skip verification and publish directly) → Reject; Draft (valid fixed evidence in same Repository) → Verified; Verified (publish) → Public result does not disclose internal decisions; Public result does not disclose internal decisions (withdrawal or invalid evidence) → Ordinary readers cannot obtain protected content.

[Responsibility boundary](#architecture) · [knowledge-entry.ts](../../../../domain/resource-information-knowledge-entry.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)

[Use case verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/resource/tests/application/information/information.test.ts) checks evidence read counts and results for managers and ordinary readers across four states.
