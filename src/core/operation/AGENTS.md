# Operation Protocol

- **MUST** Maintain framework-neutral cross-transport structures per [Operation contract](README.md). Named Operation IDs, Schemas and use cases belong to source Contexts.
- **MUST NOT** Define concrete business intents, resource eligibility, Handler dispatch or platform wiring in Core. Compatible named dispatch does not authorize generic cross-context operations.
- **MUST** Verify affected consumers and existing contract checks when changing shared operation protocols.
