# Resource

- **MUST** Consume IAM eligibility and source facts via named Ports. Human resolves group targets and chooses participation scope, reauthorization and private-result intent. Financial owns claim access across single reads, lists and totals. Information owns publication, replay, cleanup and per-batch generation checks. File custody grants no access to Repository content or recipients. [Charter](CONTEXT.md) · [Ports](ports.md)

- **MUST** Keep models, use cases and contracts in Human, Financial, Physical or Information according to demand, availability, commitment, usage and evidence. Preserve source lifecycles, named Ports and original consistency boundaries.
- **MUST NOT** Create a generic Resource aggregate, parallel sources or independent commits for jointly required writes.
- **MUST** Keep [Human](domain/human/model.md) participation eligibility, global pairing pointer, movement, breaks, corrections and leave in Human; consume Account identity/roster and IAM eligibility. Participation is not staffing availability, approved hours or payment eligibility.
- **MUST** Keep [Financial](domain/financial/model.md) capacity, allocation, consumption, intent, expense, receipt and Points ledger models, use cases, contracts and collection ownership in Resource; Bootstrap binds authorized transaction Ports. Preserve published Finance and Points Operation IDs, original collection keys, records, legacy reads and transaction boundaries.
- **MUST** For [Physical](domain/physical/model.md), distinguish reusable assets, consumables and space. Exclusive reservations require availability checks and atomic source commitment; candidate policy cannot authorize a reservation.
- **MUST** Keep [Information](domain/information/model.md) file/revision, extraction, knowledge lifecycle and fixed-reference models and use cases here. Resource owns their source Operation contracts, files, immutable revisions, knowledge publication and retention. Repository.Content owns conversations/announcements; Repository retains work references. Build inventories from authorized summaries and resolve the exact source, scope, asset and revision under the caller's current authorization.
- **MUST NOT** Create a second content store, substitute a latest revision for a pinned one, or infer read access from references.

- **MUST** Keep resource decisions and their evidence with the owning dimension. Map participation from Human, review or ledger results from Financial, custody movements from Physical and revision or publication facts from Information only when authorized. Preserve Repository work observations and references. For each Activity mapping, specify the source operation, stable fact and work identities, current reader, permitted fields and replay behavior in [Ports](ports.md). Test denial and replay through both ends. Require an actual consumer before adding a mapping.

## Points-first financial governance

- **MUST** Express new internal allocations, claims and rewards in positive safe-integer Points; preserve published original-currency claims and exact minor units without conversion. Separate financial intent, capacity, confirmed transactions and balances.
- **MUST** Identify issuer, budget-bearing resource, holder, Actor, ownership and affiliation generations separately. Allocation does not transfer ownership, create Points or grant eligibility.
- **MUST** Conserve parent/child capacity; reject over-allocation, overspending and reclaim/reduction below outstanding commitments or consumption. Never charge the same capacity twice.
- **MUST** Bind immutable intent identity, exact amount, scope, beneficiary and fixed evidence; revalidate source authorization, generations, evidence, deduplication, retention and decision eligibility in the original transaction.
- **MUST** Commit required budget consumption, decision and resulting Points transaction together; keep the structured reference to the confirmed transaction. Restore only the explicitly adopted amount to its original allocation exactly once on reversal.
- **MUST NOT** Activate unresolved budget applicability, approval, reservation, restoration, expiry, exchange or settlement policy. Never mark claims paid from chat confirmation or requests.
- **MUST** Validate original-currency amounts and independent review, approval replay and authorized summaries; aggregate exact minor units by currency.
- **SHOULD** Verify organization-member submission in an Organization Repository and approval by another valid direct Owner; validate fixed receipt revisions through Resource.Information.
- **SHOULD NOT** Introduce exchange or settlement before reconciliation and retention are defined.
- **MAY** Read approved claim summaries when review policy is explicit and current permissions pass.
- **MUST** For [checkout review](domain/financial/model.md#簽退審核), treat completed sessions as evidence only; deduplicate by session, pin both generations, authorized budget rate and estimate at creation. Never accept an Activity rate or reprice; issuance requires independent authorization and exact positive amount.

## Points ledger

- **MUST** Use Enterprise as new issuer; organizations issue only with current affiliation generation, explicit delegation, valid Owner eligibility and their own roster.
- **MUST** Use enterpriseId + userId as the consistency boundary; verify Account, IAM, delegation, holder, balance, receipt and original transaction in one transaction. Append immutable entries and atomically update balance; paginate by account sequence. Legacy organization ledgers remain read-only under original keys.
- **MUST NOT** Modify/delete established transactions, mix enterprises, trust client balances, or disclose other holders' enterprise balances and cross-organization transactions to delegated organizations.
- **MUST** Verify full reversals, replay, conflicts, nonnegative safe integers, revocation, reaffiliation and pagination.
- **MUST NOT** Infer currency, wages, presence, participation, work completion or fulfillment from Points.
- **MUST** Use the sole ledger for issued balances and transactions; budget or approval does not replace ledger authorization or grant inspection rights. Budget-governed movements require the admitted operation, structured business-intent identity and receipt; apply activated constraints to direct calls and replay, not caller assertions.
- **MUST NOT** Add parallel ledgers, cash conversion, organization wallets or transfer semantics to represent allocations; retain the active issuer/holder model.

## Knowledge entries

- **MUST** Verify required revisions/sources at publication and read; withdrawal/invalidation stops disclosure. Apply [knowledge eligibility](domain/information/model.md#知識條目) independently of file retention.
- **MUST NOT** Treat summaries, model confidence, Wiki edits or announcement confirmation as knowledge verification, or replace source permissions with global categories/indexes.
- **SHOULD** Verify fixed-evidence curation/publication within one scope first.
- **MAY** Provide minimal publication events with actual consumers and safe invalidation delivery.

[Financial governance](domain/financial/governance.md) · [Points ledger model](domain/financial/points/model.md) · [Resource contracts and verification](ports.md).
