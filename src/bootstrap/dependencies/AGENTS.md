# Dependency Composition

- **MUST** Place named providers by source owner and collaboration capability per [dependency guide](README.md); use source Ports within the shared scope for all strongly consistent provider composition.
- **MUST NOT** Centralize other Contexts' collection ownership, source business policies, request Principals or mutable transaction state in generic global providers.
- **MUST** Verify collection ownership, transitive dependencies, rollback and applicable replay or concurrency when changing providers.
