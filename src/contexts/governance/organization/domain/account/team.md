<a id="iam--team--團隊治理--readme"></a>

# Organization / Account · Team governance

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

See [Team](../../../domain/organization-account-team.model.ts) for structural transitions and [Affiliation](../../../domain/organization-structure-affiliation.model.ts) for cross-governance-root links. Direct references: [commands/team/manage-teams.ts](../../../application/organization-manage-teams.command.ts), [ports/in/team/manage-teams.ts](../../../application/organization-manage-teams.in-port.ts), [ports/out/team/manage-teams.ts](../../../application/organization-manage-teams.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

Recheck effective eligibility after removing a Team link.

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Parent Team → Child Team → Grandchild Team; Grandchild Team (attempt to become parent of Parent Team) → Reject cycle; Child Team (recheck eligibility after detaching parent Team) → Retain B and direct members; Child Team (enterprise Team link) → Determine separately by affiliation; parent-child relationship is not a substitute.

[Responsibility boundary](#architecture) · [hierarchy.ts](../../../domain/organization-structure-hierarchy.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/team-membership.test.ts)

<a id="團隊名稱與可見性"></a>

### Team names and visibility

- For a new Team, trim the name and replace consecutive spaces with hyphens, then attempt to obtain an alias in the same transaction under the [Core naming contract](../../../../../core/README.md). Retain stable ID when format is inapplicable or name reserved. Owner maintains existing aliases independently.
- `account.team.setVisibility` requires the current account version and either effective direct ownership or current maintainer status on that Organization team. Default to Secret when unset. Visible additionally lists names to members of that account, without roster, selectable Team ID, or cross-account links. Secret removes that display. Team members' and managers' existing eligibility is still decided by their respective sources.
- The [directory](../../../application/organization-list-my-accounts.query.ts) returns `listedNames` separately from enterable `teams`. Only the latter are switchable. [Verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/application/team/manage-teams.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Recheck effective eligibility after removing a Team link, including operation and test paths.
