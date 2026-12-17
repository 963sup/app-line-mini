# Adapters

- **MUST** Classify by caller. Driving code enters a named use case through an Inbound Port. Driven code implements a consumer-owned Outbound Port. Keep technical models local and inject dependencies through Bootstrap.
- **MUST NOT** Import the opposite direction, concrete use cases, Bootstrap, Infrastructure, routes or provider SDKs. Keep protocol parsing and response mapping here. Never invoke Domain code or decide permissions, business transitions or recipients. Verify callback targets and failures with [boundary tests](../../tests/architecture/README.md).
