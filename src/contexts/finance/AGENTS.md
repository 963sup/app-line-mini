# Finance

- **MUST** Check reimbursement roles, original-currency amounts and fixed evidence revisions; verify approval replay and original-currency retention.
- **MUST NOT** Mark claims settled directly from group chat confirmation or payment requests.
- **SHOULD** Verify an organization member submitting in an Organization Repository and another valid direct Owner of that organization approving reimbursement; validate fixed receipt revisions through Content.
- **SHOULD NOT** Introduce exchange-rate or settlement models before reconciliation and retention responsibilities are defined.
- **MAY** Read approved claim summaries once review policy is explicit.
- **MUST** Check current permissions when reading those summaries.
- **MUST** Keep existing original-currency reimbursement responsibilities in the expense-claim module; determine new capability ownership and activation from the source charter. [Model](model.md) · [Ports](ports.md)
- **MUST** Apply source authorization and ownership generation per aggregate item; verify deduplication, revocation and invalidation. Aggregate expenses by original currency using exact minor units.

## Points-first financial governance

- **MUST** Express new internal financial allocations, claims and rewards in positive safe-integer Points; preserve published original-currency claims and evidence without implicit conversion. Finance owns financial intent, allocation limits and applicable decisions, not Points balances or ledger entries.
- **MUST** Identify the issuer, budget-bearing resource, intended holder, actual Actor and current ownership or affiliation generation separately. Budget allocation does not transfer ownership, create Points, or grant action eligibility.
- **MUST** When budget controls apply, conserve available capacity across parent and child allocations. Direct consumption, outstanding child allocations and any active commitments cannot consume the same capacity twice; reject over-allocation, overspending, and reductions or reclamations below already committed or consumed capacity.
- **MUST** Bind each submitted financial intent and applicable decision to its immutable intent identity, exact amount, resource scope, beneficiary and required fixed evidence. Revalidate scope and decision eligibility at execution; a request, approval, rejection or external payment indication alone is not proof of a Points transaction.
- **MUST** Commit budget consumption, required financial decision and resulting Points transaction together when they are jointly required for success; persist a stable structured reference to the confirmed source transaction, not a second ledger.
- **MUST** For a reversal that affects a budget, apply only the explicitly adopted restoration policy to the original allocation and consumption, exactly once, without recreating or editing the original transaction.
- **MUST NOT** Activate unapproved financial policies, including budget applicability to existing direct grants, approval authority, reservation, restoration, expiry, or exchange. Define these in the source charter before wiring their operations; keep unimplemented capabilities explicit.
- **MUST** Verify reconciliation and aggregate disclosures against authorized source facts; distinguish budget capacity, commitments, confirmed Points movements and historical monetary claims without combining incompatible units.

- **MUST** Treat a completed session as evidence only. Deduplicate by session, pin both generations and require an independent authorized decision with an exact positive amount before issuing Points. [Checkout review](CONTEXT.md#簽退審核)
- **MUST** Pin the authorized Repository budget rate and estimate at review creation. Never accept an Activity-supplied rate, reprice an existing review or use an estimate as issuance authority.
