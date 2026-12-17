# Operation Tooling

- **MUST** Resolve contracts, Adapters and tests in Scaffold from named source Context, resource and operation per [tool guide](README.md). Reuse existing IDs and source composition when extending transport.
- **MUST NOT** Generate parallel business rules, unverified generic dispatch or overwrite incompatible existing files.
- **MUST** Verify dry-run, repeated execution, conflict rejection, contracts and API inventory synchronization when changing generation or checking logic.
