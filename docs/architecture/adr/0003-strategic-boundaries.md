# ADR-0003 — Five semantic levels and staged authority transfer

Accepted 2026-12-20 for strategic planning and verification. Scope: the collaboration and operations product. [ADR-0001](0001-context-boundaries.md) continues to govern deployed ownership and shared transactions. [ADR-0002](0002-line-operation-authority.md) still controls LINE operations. This decision replaces only the assumption that the four current contexts exhaust future boundaries.

## Context

A group can outlive one channel pairing. Changing membership need not revoke an unrelated grant. A recorded interval alone cannot determine a wage. These independent changes expose different decision makers even when one transaction or document holds their facts.

## Decision

Use L1–L5 governance in `src/contexts/AGENTS.md` and the [strategy register](../../../src/contexts/strategy.json). Established means an accepted target boundary, candidate requires evidence of independent language, lifecycle and invariants, planned means no implementation mandate. All three are design maturity. Track deployment separately:

| State     | Evidence                                                                                                       | Write authority                            |
| --------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Current   | Source charter, contracts, runtime writer and transaction                                                      | Existing source                            |
| Target    | Named decision, proposed consumer and rejection case                                                           | Unchanged                                  |
| Migrating | Approved transfer record, old writer fence, checkpoint, rollback owner                                         | Exactly one source per fact and generation |
| Verified  | Compared contracts, reconciled facts and replay, denial, transaction and mutation evidence at a named revision | Accepted successor                         |

Physical placement follows the [flat layer layout](../../../src/contexts/ARCHITECTURE.md#現行目錄). Source files use the registered owner as their prefix. [Domain models and invariant guides](../../domain/README.md) carry the charters independently of physical layers. An owner change requires a separate authority review. Stable public operation IDs, transport aliases, fixed revision references, history and receipts survive a move. Do not rename Firestore roots implicitly.

## Alternatives

Keeping four permanent boundaries makes every new policy depend on historical storage. Creating thirteen runtime packages now adds contracts without proven consumers. Independent services introduce distributed recovery for currently atomic roster and participation decisions. Retain a modular monolith and introduce only proven boundaries.

## Consequences and verification

Domain imports stay local. A downstream port asks for named upstream facts and an adapter translates them. Bootstrap supplies the same transaction attempt to all participants and never decides policy. Recheck competing eligibility at commit. Source transition, immutable occurrence and required pending deliveries commit together. Independent consumer effects commit with acknowledgment. Never revoke accepted facts on delivery failure.

Review [transfer proposals](../../../src/contexts/responsibility-transfer.md) before moving a writer. Freeze the new writer on divergence, reconcile receipts and generations, then restore exactly one eligible writer. Reject replay with a conflicting fingerprint. Require independent counterexamples and calibration before accepting each changed decision. Revisit boundaries if two sources must repeatedly decide the same invariant or a candidate has only a projection.
