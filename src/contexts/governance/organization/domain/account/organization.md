<a id="iam--organization--組織歸附--readme"></a>

# Organization / Account · Organization affiliation

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-teams.ts](../../../application/organization-manage-teams.out-port.ts), [ownership.ts](../../../application/organization-ownership.service.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Affiliated with E1 → Affiliated with E1: direct change to affiliation with E2 is conflict even when both endpoints are eligible; Affiliated with E1 → Independent: detach successfully and clear enterprise Team links; Independent → Affiliated with E2: apply with new version, establish only after permission checks at both endpoints.

[Responsibility boundary](#architecture) · [affiliation.ts](../../../domain/organization-structure-affiliation.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/team-membership.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify permissions at both endpoints when changing affiliation, including operation and test paths.
