# Explore

- **MUST** Pass the actual viewer to source queries; test same-name results across Owners, explicit Scope and searches after revocation.
- **MUST** Preserve separate search and browse limits; demonstrate synchronous query constraints and source invalidation handling before adding indexes.
- **MUST** Keep title matching and ranking in discovery. Browse summary eligibility follows current Repository public settings; continue with source cursors. [Model](model.md) · [Ports](ports.md)
- **MUST** Verify actual viewer and source read access on every global list page. Apply the same disclosure boundary to hits, summaries, suggestions, totals and facets; verify revocation and incomplete sets per the [global resource plan](../../../docs/design/global-resource-views.md#投影與可靠投遞).
- **MUST** Query an explicitly specified Owner's sources directly; use cross-Owner Membership and direct-grant discovery for unspecified scopes. [Operations and verification](ports.md)
