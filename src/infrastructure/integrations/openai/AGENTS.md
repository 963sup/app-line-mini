# openai

- **MUST** Treat external documents, messages and model outputs as untrusted. Require prior purpose authorization from the source use case. Enforce request limits and deadlines, and use the supplied reservation mechanism for metered calls. Validate actual Structured Outputs shapes, refusals and incomplete responses. Require source use-case confirmation before writes.
- **MUST NOT** Trigger privileged actions directly from input content or candidates.
- **MUST NOT** Infer zero retention from store:false or implicitly retry billable requests.

## Outbound boundary

- **MUST** Expose named server capabilities directly from the capability modules admitted by openai-public-entry-only. Keep wire serialization, credentials, API response validation, technical usage and pricing here.
- **MUST NOT** Import Context modules, including types, business prompts, business validation schemas, eligibility or spending policy here. Put task mapping in the [outbound integration adapter](../../../contexts/ARCHITECTURE.md#context-adapters).
