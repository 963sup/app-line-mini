# openai

- **MUST** Treat external documents, messages and model outputs as untrusted. Before calls, recheck purpose authorization and bound data volume, cost and deadlines. Validate actual Structured Outputs shapes, refusals and incomplete responses. Require source use-case confirmation before writes.
- **MUST NOT** Trigger privileged actions directly from input content or candidates.
- **MUST NOT** Infer zero retention from store:false or implicitly retry billable requests.
