<a id="iam--資格判定"></a>

# IAM · Identity, relationships and authorization

## Identity and authentication

- **MUST** Distinguish the principal, internal identity, provider identity, credential and authentication result. Verify both sides of a binding, merge or transfer and define creation, unlinking and invalidation conditions.
- **MUST NOT** Equate principals by display name or mutable email alone. Authentication, provider identity and credential claims cannot confer permanent resource access.
- **SHOULD** Keep principal identity stable when sign-in methods change.

## Relationships and effective permission

- **MUST** Specify relationship direction, scope and validity. Distinguish invitation, acceptance, active membership, departure, removal and loss of eligibility. Define how role assignment, inherited grants, restrictions, conflicts and revocation determine effective permission.
- **MUST** Evaluate the principal, action, resource, scope and current policy conditions. Deny when required trusted evidence is missing. Supply only the facts needed by the source decision.
- **MUST NOT** Infer unrelated membership or downstream rights from organization membership, role names or a successful business operation. Never union grants across scopes without an applicable policy.
- **SHOULD** Use least privilege and retain the provenance of relationship and grant changes.

## Delegation and revocation

- **MUST** Bound any delegation by its grantor, recipient, delegable permissions, scope and validity. Reevaluate dependent authority when source eligibility changes.
- **MUST NOT** Allow delegation chains, stale snapshots or retries to restore revoked access or amplify authority.
- **SHOULD** Verify a decision matrix covering impersonation, conflicting bindings, changed roles, concurrent revocation, cross-scope denial and independently valid grants.

## Eligibility evidence

- **MUST** Use the [model](../model.md) to determine identity, roster membership, relationships, and action-specific eligibility separately. Change the scope or generation for the same Actor and verify that old evidence becomes invalid while independently valid authorization remains effective.
- **MUST** Determine group presence evidence separately from resource operation eligibility. Verify that older or simultaneous presence events cannot overwrite existing evidence and that restored presence cannot restore revoked resource permissions.
- **MUST** For Relationship changes, apply the matching [access](relationship/access/AGENTS.md), [invitation](relationship/invitation/AGENTS.md), [membership](relationship/membership/AGENTS.md) or [team](team/AGENTS.md) rules to the implementing policies.
