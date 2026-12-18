# Provider integrations

- **MUST** Translate authorized requests and provider responses. Preserve deadlines, cancellation, rate limits and unknown outcomes. Use injected technical capabilities.
- **MUST NOT** Retry an unconfirmed write without replay safety or choose recipients. Keep SDK clients and secrets at their registered provider boundary.
