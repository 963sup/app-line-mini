<a id="iam--enterprise--企業治理--readme"></a>

# iam / enterprise · Enterprise governance · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [commands/enterprise/review-trial.ts](../../application/commands/enterprise/review-trial.ts), [ports/in/enterprise/review-trial.ts](../../application/ports/in/enterprise/review-trial.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

[Effective membership](effective-membership.ts) groups current organization evidence for [the signed-in directory](../../application/queries/directory/list-my-accounts.ts). [IAM-ENT-01](../../../../../tests/oracles/iam/enterprise-membership.oracle.test.ts) covers direct and linked membership, loss of the final source and changes of affiliation.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

A is affiliated with E; B remains independent (detach A from E) → Check affiliation generation and update only A's affiliation and links; after that update (recheck A) → A retains governance rights, not transferred to E; after that update (recheck B) → B is unaffected and remains independent.

[Responsibility boundary](#architecture) · [organization.ts](../organization/organization.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/team-membership.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify management scopes of the enterprise and affiliated organizations, including operation and test paths.
