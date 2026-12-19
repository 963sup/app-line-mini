<a id="relationship--關係"></a>

# Relationship

[Domain model](../../model.md) · [Public contracts](../../ports.md)

- [Membership](membership.ts) · [Ownership](ownership.ts)
- [Access](access-account.ts) · [Role](role.ts) · [Permission](permission.ts)
- [Affiliation](affiliation.ts) · [Invitation](invitation.ts) · [Hierarchy](hierarchy.ts)

Existing verification cases: [Access](access/README.md#spec) · [Membership](membership/README.md#spec) · [Invitation](invitation/README.md#spec).

[Team links](repository-links.ts) follow organization affiliation and team generation. IAM resolves the current role. Repository decides [source actions](../../../repository/domain/repository/access.ts) and derives [Issue participants](../../../repository/domain/issue/participants.ts).

Directory queries enforce [account](access-account-entry.ts) and [team](access-team-entry.ts) entry before optional consumer filters. [Ownership](ownership.ts) evaluates current assignments. Account creation and versioned state belong to [governance state](../ownership/governance-state.ts).

[Ownership](ownership.ts) evaluates direct assignments against the original roster. [Membership](membership.ts) projects inherited members only after that evaluation. Direct addition and invitation redemption share the same admission rule. A dormant assignment must be revoked before admission. See [IAM-ROSTER-01](../../../../../docs/oracles/iam/ownership-transition.md).
