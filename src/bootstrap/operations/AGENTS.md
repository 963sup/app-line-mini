# Operation Composition

- **MUST** Place server composition by source Context, named capability and current contract per [composition guide](README.md).
- **MUST** Obtain technology through named dependency providers and source Ports; compare trusted Principals with request subjects per existing entry contracts.
- **MUST NOT** Treat HTTP/RPC formats as business models or derive ownership from a transport namespace.
- **MUST** Verify the [Operation inventory](../../../docs/development/operations.md), official entry authorization, outputs and rejections when changing wiring.
- **MUST** Limit platform Bootstrap to binding named capabilities, clocks, transactions and handlers. Keep SDK imports, payload construction, protocol verification, eligibility decisions and retry policy with their owners.
- **MUST NOT** Import another platform's route, adapter, integration or operation from LINE or Telegram wiring. Use source contracts for shared business capabilities.
- **MUST** Test platform composition with the architecture AST fixtures. Bind each consumer to the smallest capability it uses. Keep credential selection, command parsing, SDK calls, wire payloads and file construction outside platform Bootstrap.
