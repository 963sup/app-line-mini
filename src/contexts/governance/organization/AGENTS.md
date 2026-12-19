# Organization decision authority

- **MUST** Organization owns User account facts, Enterprise, organization and team rosters, namespace claims, affiliation generations and direct owner assignments. IAM authenticates and evaluates grants.
- **MUST NOT** infer eligibility from an identifier, a cached projection or an old receipt.
- **SHOULD** Exercise stale intent, conflicting writes and replay. Check current direct-owner eligibility and expected version in the same attempt. Rejoining cannot restore a revoked grant. Preserve affiliation and team incarnations separately from roster revisions.
