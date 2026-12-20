<a id="iam--ownership--直接所有權--readme"></a>

# Organization / account · Account governance · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

[User](user.md) retains a UID across profile edits. [Organization](organization.md) and [Enterprise](enterprise.md) each own an independent versioned roster. [Team](team.md) changes within its parent account. A cross-account link changes the organization without transferring ownership of the enterprise team.

[Governance state](../../../domain/organization-account-governance-state.model.ts) starts each Enterprise or Organization at version 1 with the creator as its only direct member and direct Owner. A missing name stays absent. Each account owns its own roster and version. [Relationship](../../../domain/organization-ownership.model.ts) checks current direct assignments against the roster and protects the last effective Owner. See the [initial state Oracle](../../../../../../docs/oracles/organization/governance-state.md).

<a id="追查呼叫端"></a>

### Trace callers

Trace [creation and ownership](../../../application/organization-ownership.service.ts) and [team changes](../../../application/organization-manage-teams.command.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Effective Owner decision (on roster and directly assigned) → Count as effective Owner; Effective Owner decision (management role only) → Do not count; Effective Owner decision (attempt to remove last Owner) → Reject; roster and assignments unchanged on reread.

[Responsibility boundary](#architecture) · [Owner decision](../../../domain/organization-ownership.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/ownership.test.ts)

<a id="spec-圖解"></a>

<a id="圖解"></a>

### Diagram guide

Effective Owners are only the intersection of direct account roster and direct Owner assignments. Set union does not grant management rights.

<a id="spec-public-與-private"></a>

<a id="public-與-private"></a>

### Public and Private

Enterprises and organizations retain their own visibility, defaulting to Private when unset. Only direct Owners on the roster can switch based on the account version read. Only one concurrent update succeeds; reread after conflict. Switching does not change parent, child, or Repository settings.

Public allows guests to read the name from the overview URL; show the identifier when unnamed. Private, withdrawn, and nonexistent accounts all return `not-found` to public queries. Rosters, Teams, work, and management rights still follow original authorization. See [transaction verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/account-visibility.test.ts) and [guest verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/account-visibility.spec.ts).

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Distinguish direct Owners from derived roles, including operation and test paths.
