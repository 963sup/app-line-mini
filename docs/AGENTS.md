# Architecture and development documents

- **MUST** Keep business facts in source charters. Link to the owner when another guide needs the same decision.
- **MUST** Update the [documentation index](README.md) or [development index](development/README.md) when its navigation or description changes. Keep run logs and superseded versions in CI or Git.

- **MUST** Maintain exactly one authoritative README overview per registered source directory, link rather than copy diagrams, and regenerate the derived inventory when its entries change. Follow [diagram authority](development/tooling/mermaid.md).
- **SHOULD** Use README for local decisions and navigation. Prefer a useful link or responsibility table over a repeated tree, template or manual copy of a generated inventory.

- **MUST** Keep nested README navigation incremental: parents identify child responsibilities; children document local contracts, callers, verification and unresolved decisions. Do not repeat ancestor overviews or links to the same source within a module unless the later entry serves a distinct reading path. Keep navigation between overviews acyclic. Omit links that only retrace directory ancestry. Preserve direct access to authoritative contracts.
