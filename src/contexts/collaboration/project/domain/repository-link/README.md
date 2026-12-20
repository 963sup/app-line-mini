<a id="project--repository-link--儲存庫連結--readme"></a>

# project / repository-link · Repository links · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任邊界"></a>

### Responsibility boundary

Repository links (business ownership) → project charter; Repository links (cross-domain relationships) → Domain Map; Repository links → Operations and verification; Operations and verification → Repository link source use case; Repository link source use case → Verify domain model rules.

[Charter](../../CONTEXT.md) · [Domain Map](../../../../domain-map.md) · [Operations and verification](../../ports.md) · [Domain model](../../model.md)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Recheck after linking or transfer → Repository exists and is not archived?; Repository exists and is not archived? (Yes) → Same Owner as Project?; Same Owner as Project? (Yes) → Pass; renaming alone has no effect; Repository exists and is not archived? & Same Owner as Project? (No) → Link criteria not met; existing links are not automatically deleted on failure.

[Responsibility boundary](#architecture) · [repository-link.ts](../../../domain/project-repository-link.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/repository-link/manage-repository-links.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Recheck same-Owner requirement after transfer, including operation and test paths.
