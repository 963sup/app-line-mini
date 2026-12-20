# Resource

## Boundary review

- **MUST** Classify the input by what the actor can commit, use, preserve or release. Apply the [Resource domain decisions](domain/AGENTS.md) even when a different Context initiates the operation.
- **MUST NOT** Treat a planning request, an assigned Issue or an accepted observation as sufficient evidence of an allocation, payment or publication.
- **SHOULD** Compare two requests for the same input. Explain whether they compete for a unit, a time interval, an entitlement or access to a fixed source, and what remains available after acceptance.
- **MUST** Verify the unit and applicable period of each input before combining availability or usage.

- **MUST** Consume IAM eligibility and source facts via named Ports. Workforce resolves group targets and chooses participation scope, reauthorization and private-result intent. Financial owns claim access across single reads, lists and totals. Information owns publication, replay, cleanup and per-batch generation checks. File custody grants no access to Repository content or recipients. [Charter](CONTEXT.md) · [Ports](ports.md)

- **MUST** Keep models, use cases and contracts in Human, Financial, Physical, Information or Intangible according to demand, availability, commitment, usage and evidence. Preserve source lifecycles, named Ports and original consistency boundaries.
- **MUST NOT** Create a generic Resource aggregate, parallel sources or independent commits for jointly required writes.
- **MUST** Keep inference budget in Intangible. Channel owns collection, evidence and binding. Notification owns digest eligibility. Preserve source authorization and atomic writes.
- **MUST** Keep [Human capacity](domain/human/model.md) separate from participation eligibility, global pairing, movement, breaks, corrections and leave in Workforce; consume Account identity/roster and IAM eligibility. Participation is not staffing availability, approved hours or payment eligibility.
- **MUST** Keep [Financial](domain/financial/model.md) capacity, allocation, consumption, intent, expense, receipt and Points ledger models, use cases, contracts and collection ownership in Resource; Bootstrap binds authorized transaction Ports. Preserve published Finance and Points Operation IDs, immutable enterprise ledger entries and transaction boundaries. Reject organization-only issuers.
- **MUST** For [Physical](domain/physical/model.md), distinguish reusable assets, consumables and space. Exclusive reservations require availability checks and atomic source commitment; candidate policy cannot authorize a reservation.
- **MUST** Keep [Information](domain/information/model.md) file/revision, extraction, knowledge lifecycle and fixed-reference models and use cases here. Resource owns their source Operation contracts, files, immutable revisions, knowledge publication and retention. Repository.Content owns announcements. Repository retains work references and decides whether to adopt evidence supplied by Intangible. Build inventories from authorized summaries and resolve the exact source, scope, asset and revision under the caller's current authorization.
- **MUST NOT** Create a second content store, substitute a latest revision for a pinned one, or infer read access from references.

- **MUST** Keep resource decisions and their evidence with the owning dimension. Map participation from Human, review or ledger results from Financial, custody movements from Physical and revision or publication facts from Information only when authorized. Preserve Repository work observations and references. For each Activity mapping, specify the source operation, stable fact and work identities, current reader, permitted fields and replay behavior in [Ports](ports.md). Test denial and replay through both ends. Require an actual consumer before adding a mapping.

## Scoped governance

- **MUST** Read and apply [Financial and Points constraints](domain/financial/governance.md#applicable-agent-constraints) for any financial or ledger decision, including Application, Adapters and cross-Context consumers.
  <a id="knowledge-entries"></a>

- **MUST** Read and apply [knowledge constraints](domain/information/model.md#applicable-agent-constraints) for knowledge publication, eligibility and disclosure regardless of edit location.

## L3 authority review

- **MUST** Apply [Operations](../AGENTS.md) alongside the current charter. Preserve Financial, Human, Information, Intangible and Physical. Separate capacity, consumption, fixed evidence and rights.
- **MUST NOT** Infer pay from attendance or treat embeddings as a business entitlement.
- **SHOULD** Test competing reservations, revoked evidence and corrections separately.
