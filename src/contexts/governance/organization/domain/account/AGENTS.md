# Account

- **MUST** Distinguish stable User identity from mutable names and provider bindings.
- **MUST** Keep Enterprise and Organization versions independent. Check management authority at both endpoints before changing affiliation.
- **MUST** Distinguish direct Owners from derived roles. Use the [Team model](../../../domain/organization-account-team.model.ts) for structural changes within its owning account.
- **MUST** Verify rejection of a different account at the same version, generation changes on recreation and loss of inherited access on unlink.
