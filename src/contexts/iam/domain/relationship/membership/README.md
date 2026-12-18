<a id="relationship--membership--成員資格--readme"></a>

# Relationship / Membership · Membership · README

[Charter](../../../../iam/CONTEXT.md) · [Domain model](../../../../iam/model.md) · [Operations and verification](../../../../iam/ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [commands/membership/change-team-membership.ts](../../../../iam/application/commands/membership/change-team-membership.ts), [ports/out/membership/change-team-membership.ts](../../../../iam/application/ports/out/membership/change-team-membership.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

Distinguish delegated operations from roster writes.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

grant: Member and Team belong to the same account roster? (No: member absent or Team belongs to another account) → No update; grant: Member and Team belong to the same account roster? (Yes) → Transaction version still valid?; Transaction version still valid? (No, stale version race) → No update; Transaction version still valid? (Yes, repeated grant) → Retain only one member record.

[Responsibility boundary](#architecture) · [membership.ts](../membership.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/team-membership.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Distinguish delegated operations from roster writes, including operation and test paths.
