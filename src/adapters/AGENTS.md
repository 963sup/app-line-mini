# Adapters

- **MUST** Classify by caller. Driving code enters a named use case through an Inbound Port. Driven code implements a consumer-owned Outbound Port. Keep technical models local and inject dependencies through Bootstrap.
- **MUST NOT** Import the opposite direction, concrete use cases, Bootstrap, Infrastructure, routes or provider SDKs. Keep protocol parsing and response mapping here. Never invoke Domain code or decide permissions, business transitions or recipients.
- **MUST** Verify callback targets and failure handling at the adapter boundary.
