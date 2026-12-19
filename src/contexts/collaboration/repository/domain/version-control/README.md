# Repository data version control

[Branches](branches/README.md) name a position in a repository. [Commits](commits/README.md) preserve immutable snapshots and parentage. [Push](push/README.md) verifies the expected head and ancestry. [Tags](tags/README.md) identify retained revisions.

A [fork](fork/README.md) preserves lineage under a new repository identity. A [pull request](../review/README.md) belongs to the base repository and fixes both observed heads. The [creation model](../repository/version-state.ts) remains with the repository because the initial branch and repository must agree at creation.

The [command](../../application/commands/version-control/manage-version-control.ts) coordinates current access and expected state through the [store](../../application/ports/out/version-control/store.ts). Verify stale heads, foreign lineage and replay against the source transaction.
