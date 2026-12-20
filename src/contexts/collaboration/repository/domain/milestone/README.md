<a id="repository--milestone--里程碑--readme"></a>

# repository / milestone · Milestones · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任邊界"></a>

### Responsibility boundary

Milestones (business ownership) → repository charter; Milestones (cross-domain relationships) → Domain Map; Milestones → Operations and verification; Operations and verification → Milestone source use case; Milestone source use case → Verify domain model rules.

[Charter](../../CONTEXT.md) · [Domain Map](../../../../domain-map.md) · [Operations and verification](../../ports.md) · [Domain model](../../model.md)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Assign milestone to R1 Issue; check Repository ownership by identity → Milestone belongs to R1 and is valid?; Milestone belongs to R1 and is valid? (Yes) → Create reference by identity; matching name is insufficient; Milestone belongs to R1 and is valid? (No, e.g. R2 milestone) → Reject and retain original reference.

[Responsibility boundary](#architecture) · [classifications.server.ts](../../../../../infrastructure/persistence/repository/firestore/repository-classifications.server.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/milestone/manage-milestones.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify which Repository each Issue and milestone belongs to, including operation and test paths.
