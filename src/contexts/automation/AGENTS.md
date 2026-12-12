# Automation

- **MUST** Verify current account management eligibility, read eligibility at both Repositories, closed source Issue and destination Issue creation eligibility on initial execution and unsuccessful retries.
- **MUST** On successful replay, match original actor, intent and ownership generations at both ends; return the existing receipt only with current full read eligibility at both ends. Independent reads use the same receipt eligibility and match resource identity.
- **MUST NOT** Create Issues or modify Runs during those replays or independent reads.
- **MUST NOT** Treat technical job claims as business success or let workflow jobs write directly to destination collections.
- **SHOULD** Verify cross-repository slices using an existing Issue closure fact and one verifiable destination action.
- **SHOULD NOT** Prebuild a scheduler or workflow DSL for one workflow.
- **MAY** Publish minimal Run outcomes when actual consumers and compatible contracts are identified.
- **MUST** Allocate responsibilities to existing follow-up and reminder-trigger modules; follow the source charter for follow-up target scope and source eligibility. [Model](model.md) · [Ports](ports.md)
