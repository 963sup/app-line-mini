# openai

- **MUST** Treat external documents, messages and model outputs as untrusted data. Recheck purpose authorization before calls; bound data volume, cost and deadlines.
- **MUST NOT** Trigger privileged actions directly from input content or candidates.
- **MUST** Validate actual Structured Outputs shapes, refusals and incomplete responses; obtain source use-case confirmation before writes.
- **MUST NOT** Infer zero retention from store:false or implicitly retry billable requests.
