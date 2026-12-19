# ADR-0009 · Trace decisions across models, facts and verification

Accepted for all six subdomains. Extends [decision identity](0006-semantic-evidence.md) and [operation obligations](0008-verification-obligations.md). Applies to public requests, internal jobs, event consumers and technical boundary checks.

## Problem

Operation inventory answers who calls an entry. A rule may also govern a worker with no public intent. One rule for expense visibility and approval cannot establish that reading a receipt authorizes its approval. A second distinction arises when a preference is decided in Platform, kept in an Organization document and written by an IAM adapter. Moving the file would not settle any of these questions.

## Decision

Follow the [context review rules](../../../src/contexts/AGENTS.md#semantic-review-contract) through L1–L5. Trace a decision across those levels without adding another domain layer. Start with a scoped question, vary one input and identify the first observable difference. Capture the decision maker, its input facts, the model or boundary that applies the rule and the proof obligation. A fact describes what was observed. An invariant constrains allowed answers or states. The same constraint can govern distinct decisions.

Maintain only the reviewed relationships that [invariants](../../../scripts/verify/invariants.json) and [operation profiles](../../../scripts/verify/obligations.json) cannot express in [decisions.json](../../../scripts/verify/decisions.json). One review file supports shared facts, decisions spanning multiple rules and a narrower intent scope within one rule. No product import or network lookup is needed.

- A fact row contains a permanent key, semantic source, meaning and optionally a registered collection name paired with a persistence symbol. An unbound input needs origin review before making storage claims. Supply the decision-relevant fact, including the version or time window where it matters. Storage locations are representative, never exhaustive proof of writers or ownership.
- A decision row contains a permanent key, question, method, reviewed fact keys, invariant keys and an optional nonempty subset of affected intents. Omit the subset for the union of registered intents. All linked rules must share a deciding authority. Separate cross-boundary questions and connect through facts. Technical and protocol checks remain classified by their registered kind.
- Stable keys survive renaming and relocation. A requirement keyed by `decision:<key>` reuses the invariant statements, Law owners and method. An entry keeps its own `operation:<intent>` requirement. Unlinked entries retain their profile challenge as a candidate. A profile cannot confer authority or proof.
- Read the [strategy output](../../../scripts/README.md#decision-trace) together with the original duty, declaration, operation, Law and report. A rule source can be an application command, domain function or adapter. Its declaration alone does not establish a tactical role.

## Review contract

1. **Responsibility.** Identify the actor, scope, accepted outcome, refusal and preserved state. Distinguish the decision from facts supplied upstream and from enforcement. Record a transfer only after inspecting both consumers and the real call path.
2. **Model.** Assign a behavior to the smallest model that can maintain its invariant. Compare sibling modules by purpose, lifecycle and reasons to change. Preserve a value, event or fact without forcing an independent decision. Use separate questions when outcomes or counterexamples differ.
3. **Data.** Identify the authoritative source, write permission, custodian, reads, writes, projection freshness and joint commit participants. For a commit, require a concrete storage review location and verify conflicts, rollback, retries and effects in the emulator. For a derived view, follow the original eligibility and revocation. Validate time and generation inside the required consistency window.
4. **Verification.** Identify the observable counterexample and smallest effective proof. Review registered decisions without public operations at their driver. For each entry require its own subject, failure, effects and contract checks. Inspect independent models, calibration and actual results separately. Record conditional exceptions with the reason and substitute check. Never infer execution, complete coverage or legitimacy from the inventory.

Mark a dimension aligned only after confirming its own evidence. Use partial for incomplete links, conflict for confirmed disagreement, undetermined for unknowns and inapplicable only with scope justification. A review flag takes precedence over registration. In particular, internal role resolution alone cannot prove public summary or transfer semantics. No static join awards full alignment.

## Alternatives and consequences

One decision per endpoint duplicates policy and misses background work. One per Law conflates independent actions under shared assertions. One per branch promotes implementation guards to product rules. Deriving owners from storage or review assignment loses the boundary between fact and action. A runtime engine adds a second source of truth. Keep executable choices in the application and maintain a small cross-reference for review.

The strategy gate rejects broken keys, orphan facts or rules, mixed authorities, missing source references, dropped intent links and reduced baseline requirements. Static storage checks confirm a function and collection call in the file. They cannot establish actual runtime reads, writes, transaction membership or external effects. Treat these as review questions. Manual judgment and execution remain necessary for equivalence, policy drift, replay, generation, conflicting writers and permission.

## Compatibility, migration and exit

Preserve API, data keys, consistency, prior obligations and seeded ownership. Compare first against the unchanged pre-trace snapshot and subsequently against the accepted trace. Older snapshots cannot detect missing trace-only relationships. Keep the full historical comparison. Add replacement evidence alongside the old references first. An actual authority transfer, split or retirement requires a reviewed predecessor/successor record with scope, callers, preserved facts, regression results and an explicit bounded comparison change before removal. An unsupported transfer fails closed. No blanket bypass. Roll back the trace and its gate together without changing product state.

Prioritize Governance, Collaboration, Operations, Engagement, Communication and Platform in that order. Reconcile cross-domain decisions last. Acceptance requires the structural checks, negative controls, contract and behavior comparisons, emulator, E2E and the full seeded mutation report. Keep open questions in the review inventory until proven.
