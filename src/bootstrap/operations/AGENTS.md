# Operation Composition

- **MUST** Place server composition by source Context, named capability and current contract per [composition guide](README.md). Official entry points for the same intent share the source use case and applicable transaction scope.
- **MUST** Obtain technology through named dependency providers and source Ports; compare trusted Principals with request subjects per existing entry contracts.
- **MUST NOT** Read/write collections or documents directly, define business transitions, create generic cross-context managers or treat HTTP/RPC formats as business models in composition.
- **MUST** Verify the [Operation inventory](../../../docs/development/operations.md), official entry authorization, outputs and rejections when changing wiring.
