# HTTP API

- **MUST** Place HTTP methods and URL wiring in Directory Routes and named request/result mappings in handlers. Preserve published transport behavior per the [API route mapping](README.md) and source Operation Contract.
- **MUST NOT** Define parallel business policies, persist directly or trust request-supplied Actors as Principals in HTTP Handlers.
- **MUST** Regenerate and verify the API inventory after adding, removing or changing HTTP routes, methods or contracts per the [Operation guide](../../../docs/development/operations.md); never substitute manual inventory edits for wiring.
