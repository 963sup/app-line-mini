<a id="relationship--access--存取評估--readme"></a>

# Relationship / Access · Access evaluation · README

[Charter](../../../CONTEXT.md) · [Domain model](../../../model.md) · [Operations and verification](../../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [change-team-membership.ts](../../../../application/organization-change-team-membership.command.ts), [invitations.ts](../../../../application/iam-invitations.in-port.ts), [invitation-repositories.ts](../../../../application/iam-invitation-repositories.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Recheck after removing direct read role for private Repository; consider only Team authorization → Team grant available for reevaluation?; Team grant available for reevaluation? (No) → Deny read; Team grant available for reevaluation? (Yes) → Current membership and Team generation still valid?; Current membership and Team generation still valid? (No) → Deny read; Current membership and Team generation still valid? (Yes) → Read within Team scope, without reusing invalid assignments.

[Responsibility boundary](#architecture) · [permission.ts](../../../../domain/iam-authorization-permission.policy.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-named-access.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Recheck the same operation after role revocation, including operation and test paths.
