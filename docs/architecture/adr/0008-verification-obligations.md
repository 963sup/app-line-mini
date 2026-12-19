# ADR-0008 · Verification obligations and evidence currency

Accepted for the six subdomains. Extends [ADR-0006](0006-semantic-evidence.md).

## Decision

An actor can observe a failure even if every registered invariant passes. An operation can also reuse several decisions. Review the observable obligation at the intent boundary and the decision at its owner. Keep the five semantic levels unchanged.

- **MUST** Give each active intent one verification record keyed by its stable intent. Preserve the contract ID separately, including an absent ID on protocols. Name the review module or technical boundary, purpose, risk and falsifiable challenge. A reviewer coordinates evidence and cannot acquire write or policy authority through this assignment.
- **MUST** Derive method requirements from the interaction. Check contract, identity and rejection at the entry. For commands check legal transitions, refusal without effects, replay, conflicts and atomic rollback where applicable. For queries check visibility after revocation, projection isolation and unintended writes. For protocols check origin, invalid input, replay and failure handling. Record why a conditional check does not apply.
- **SHOULD** Share a challenge across operations when the actor, facts and failure mode agree. Split it when a different lifecycle or risk changes the counterexample. Select the narrowest effective proof. Use independent Laws for domain decisions, emulator tests for persisted atomicity and E2E for assembled behavior.
- **MUST NOT** Infer a new domain rule from a profile, repeat the decision catalog, create one Law per endpoint, or equate a passing run with proof of every branch.

## Evidence and exit

[Operation rows](../../development/operations.md) own source currency. [Profiles and scenarios](../../../scripts/verify/obligations.json) own review assignments and scoped observations. [Invariant links](../../../scripts/verify/invariants.json) own decision authority. The [strategy command](../../../scripts/README.md#verification-obligations) joins them by intent and Law. A challenge is a review hypothesis until adjudicated. Technical boundaries do not create business modules.

Pending stays open for an unmapped decision, a missing executable entry, or a limited observation with insufficient correspondence. A scenario alone cannot remove Pending. Current requires a reviewed executable reference matching the registered Law or a pinned entry scenario plus an applicable Law. Review the action and assertion, rerun the scenario and report execution separately. Preserve earlier citations in Git history. A decision-only source such as movement matching leaves cancellation persistence open. Neither status closes the obligation. Record missing branches until direct evidence covers applicable outcomes.

A scenario digest detects changed text from the named call to the next named call or end of file. Review helper and fixture changes as well. Renew the digest only after inspecting the action, assertion and observed result. The digest cannot certify behavior. Reconsider a mandatory Law for purely technical cases only through a separate decision with equivalent gates.

## Compatibility and reversal

No domain writes, public contracts, Firestore keys or attribution changes. Compare against the immutable pre-change inventory and full seeded run. Review lost checks, changed actor, authority, risk, or altered mutation population individually. Use the previous inventory and revert the governance change together if correspondence fails. Retire an obligation only with recorded consumer retirement or explicit transfer and replacement evidence.
