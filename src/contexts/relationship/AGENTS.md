# Relationship

- **MUST** Keep the ten relationship semantics in the [Relationship model](model.md) and pure Domain Module; use its named public contracts from registered consumers.
- **MUST NOT** Treat membership, assignment, collaboration, affiliation, hierarchy, an invitation, or summary access as authorization to a different action or resource.
- **MUST** Evaluate effective Owner as direct assignment intersected with the current direct roster; never promote inherited membership into direct Owner.
- **MUST** Bind Account-derived access to the identity of the requested source account; reject foreign snapshots without discarding independent resource grants.
- **MUST** Evaluate Owner namespace entry separately from individual resource action eligibility; derive roles and permissions from current source facts and matching team incarnations.
- **MUST** Separate summary-only access, roles, and action permissions; re-evaluate after revocation, transfer, archival, hierarchy or affiliation changes.
- **MUST** Reject unauthorized or cyclic hierarchy edges and preserve each source's graph/version invariants; enterprise detachment clears enterprise team links.
- **MUST** Treat expired or mismatched invitation generations and attempts according to the invitation contract; source use cases retain atomic redemption and grant writes.
- **MUST NOT** Introduce storage, duplicate source facts, generic relationship CRUD, new Operation IDs, or independent writes through pure models.
- **MUST** Preserve existing source snapshots, transaction boundaries and public contracts. Verify affected callers, negative cases and replay through the owning source.
