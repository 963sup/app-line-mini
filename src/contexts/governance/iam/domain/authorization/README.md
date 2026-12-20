<a id="relationship--關係"></a>

# Authorization

[Domain model](../../model.md) · [Public contracts](../../ports.md)

- [Membership](../../../domain/organization-membership.model.ts) · [Ownership](../../../domain/organization-ownership.model.ts)
- [Access](../../../domain/organization-account-access-account.policy.ts) · [Role](../../../domain/iam-authorization-role.model.ts) · [Permission](../../../domain/iam-authorization-permission.policy.ts)
- [Affiliation](../../../domain/organization-structure-affiliation.model.ts) · [Invitation](../../../domain/iam-invitation.model.ts) · [Hierarchy](../../../domain/organization-structure-hierarchy.model.ts)

Existing verification cases: [Access](access/README.md#spec) · [Membership](../../../organization/domain/membership/README.md#spec) · [Invitation](../invitation/decisions/README.md#spec).

[Team links](../../../domain/organization-structure-repository-links.model.ts) follow organization affiliation and team generation. IAM resolves the current role. Repository decides [source actions](../../../../collaboration/domain/repository-access.policy.ts) and derives [Issue participants](../../../../collaboration/domain/repository-issue-participants.model.ts).

Directory queries enforce [account and team](../../../domain/organization-membership-access-directory.policy.ts) entry before optional consumer filters. Account creation and versioned state belong to [governance state](../../../domain/organization-account-governance-state.model.ts).

[Ownership](../../../domain/organization-ownership.model.ts) evaluates direct assignments against the original roster. [Membership](../../../domain/organization-membership.model.ts) projects inherited members only after that evaluation. Direct addition and invitation redemption share the same admission rule. A dormant assignment must be revoked before admission. See [IAM-ROSTER-01](../../../../../../docs/oracles/organization/ownership-transition.md).
