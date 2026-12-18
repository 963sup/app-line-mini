# Provider integrations

- **MUST** Implement the consumer Port once. Map authorized data to task instructions and business schemas. Translate decoded provider results and classified failures to consumer outcomes. Preserve deadlines, cancellation, rate limits and unknown outcomes. Use injected technical capabilities.
- **MUST NOT** Retry an unconfirmed write without replay safety or choose recipients. Keep SDK clients and secrets at their registered provider boundary.
