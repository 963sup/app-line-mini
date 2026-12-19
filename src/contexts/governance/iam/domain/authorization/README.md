<a id="relationship--關係"></a>

# Authorization

[Domain model](../../model.md) · [Public contracts](../../ports.md)

- [Membership](../../../organization/domain/membership/membership.ts) · [Ownership](../../../organization/domain/ownership/ownership.ts)
- [Access](../../../organization/domain/account/access-account.ts) · [Role](role.ts) · [Permission](../../domain/authorization/permission.ts)
- [Affiliation](../../../organization/domain/structure/affiliation.ts) · [Invitation](../invitation/invitation.ts) · [Hierarchy](../../../organization/domain/structure/hierarchy.ts)

Existing verification cases: [Access](access/README.md#spec) · [Membership](../../../organization/domain/membership/README.md#spec) · [Invitation](../invitation/decisions/README.md#spec).

[Team links](../../../organization/domain/structure/repository-links.ts) follow organization affiliation and team generation. IAM resolves the current role. Repository decides [source actions](../../../../collaboration/repository/domain/repository/access.ts) and derives [Issue participants](../../../../collaboration/repository/domain/issue/participants.ts).

Directory queries enforce [account and team](../../../organization/domain/membership/access-directory.ts) entry before optional consumer filters. Account creation and versioned state belong to [governance state](../../../organization/domain/account/governance-state.ts).

[Ownership](../../../organization/domain/ownership/ownership.ts) evaluates direct assignments against the original roster. [Membership](../../../organization/domain/membership/membership.ts) projects inherited members only after that evaluation. Direct addition and invitation redemption share the same admission rule. A dormant assignment must be revoked before admission. See [IAM-ROSTER-01](../../../../../../docs/oracles/organization/ownership-transition.md).
