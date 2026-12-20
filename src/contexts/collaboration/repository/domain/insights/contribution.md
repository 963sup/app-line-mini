<a id="repository--contribution--貢獻統計--readme"></a>

# repository / contribution · Contribution statistics · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任邊界"></a>

### Responsibility boundary

Contribution statistics (business ownership) → repository charter; Contribution statistics (cross-domain relationships) → Domain Map; Contribution statistics → Operations and verification; Operations and verification → Contribution statistics source use case; Contribution statistics source use case → Verify domain model rules.

[Charter](../../CONTEXT.md) · [Domain Map](../../../../domain-map.md) · [Operations and verification](../../ports.md) · [Domain model](../../model.md)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Same creator opens Issues across Repositories, attributed by server creation time, closure date irrelevant → Creation time and creator present?; Creation time and creator present? (No) → Exclude; closure time is not a substitute; Creation time and creator present? (Yes, completed year) → Include UTC year start, exclude next year start and later; Creation time and creator present? (Yes, current year) → From UTC year start until earlier of next day midnight and next year start, exclusive of end.

[Responsibility boundary](#architecture) · [contributions.server.ts](../../../../../infrastructure/persistence/repository/firestore/repository-contributions.server.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/contribution/read-contributions.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Recalculate contributions for the same period from source records, including operation and test paths.
