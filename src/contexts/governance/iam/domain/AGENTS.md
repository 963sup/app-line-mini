<a id="iam--資格判定"></a>

# IAM · Identity, relationships and authorization

## Identity and authentication

- **MUST** Distinguish the principal, internal identity, provider identity, credential and authentication result. Verify both sides of a binding, merge or transfer and define creation, unlinking and invalidation conditions.
- **MUST NOT** Equate principals by display name or mutable email alone. Authentication, provider identity and credential claims cannot confer permanent resource access.
- **SHOULD** Keep principal identity stable when sign-in methods change.

## Identity, governance and eligibility decisions

- **MUST** Distinguish an account's stable identity from its public names and provider bindings. Model the relationship that establishes a role separately from the effective permissions derived for a particular target.
- **MUST NOT** Create a new principal on rename or let reuse of a public name recover a former principal's grants.
- **SHOULD** Verify a rename followed by a provider change and an old-name lookup. Check both the resolved principal and the grants actually available.

## Relationships and effective permission

- **MUST** Specify relationship direction, scope and validity. Distinguish invitation, acceptance, active membership, departure, removal and loss of eligibility. Define how role assignment, inherited grants, restrictions, conflicts and revocation determine effective permission.
- **MUST** Evaluate the principal, action, resource, scope and current policy conditions. Deny when required trusted evidence is missing. Supply only the facts needed by the source decision.
- **MUST NOT** Infer unrelated membership or downstream rights from organization membership, role names or a successful business operation. Never union grants across scopes without an applicable policy.
- **SHOULD** Use least privilege and retain the provenance of relationship and grant changes.

## Membership and ownership transitions

- **MUST** Require [Organization](../../organization/domain/AGENTS.md) to protect the last effective Owner when its roster changes. For invitation redemption, distinguish the invitation's validity and recipient from the membership or grant it creates. Verify the permitted use count and the resulting authority together.
- **MUST NOT** Count an unaccepted invitation, inherited access or a stale appointment as a replacement Owner.
- **SHOULD** Exercise two competing removals against the same roster and acceptance racing revocation. Inspect the committed roster, invitation and receipts after each outcome.

## Delegation and revocation

- **MUST** Bound any delegation by its grantor, recipient, delegable permissions, scope and validity. Reevaluate dependent authority when source eligibility changes.
- **MUST NOT** Allow delegation chains, stale snapshots or retries to restore revoked access or amplify authority.
- **SHOULD** Verify a decision matrix covering impersonation, conflicting bindings, changed roles, concurrent revocation, cross-scope denial and independently valid grants.

## Eligibility evidence

- **MUST** Use the [model](../model.md) to determine identity, roster membership, relationships, and action-specific eligibility separately. Change the scope or generation for the same Actor and verify that old evidence becomes invalid while independently valid authorization remains effective.
- **MUST** Obtain current presence evidence from Channel separately from resource operation eligibility. Verify that older or simultaneous presence events cannot overwrite existing evidence and that restored presence cannot restore revoked resource permissions.
- **MUST** For Relationship changes, apply the matching [access](authorization/access/AGENTS.md), [invitation](invitation/decisions/AGENTS.md), [membership](../../organization/domain/membership/AGENTS.md) or [team](../../organization/domain/account/AGENTS.md) rules to the implementing policies.

## L4 and L5 acceptance

- **MUST** Name the model that rejects an invalid transition and the facts that must share its commit. Principal and grant decisions remain separate from roster and binding transitions.
- **MUST NOT** Introduce a second decision in a mapper or read model.
- **SHOULD** Compare owner generation, invitation acceptance and pairing revision independently.
