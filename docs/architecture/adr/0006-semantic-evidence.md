# ADR-0006 · Decision identity and evidence

Accepted 2026-12-20. Extends [ADR-0003](0003-strategic-boundaries.md) through [ADR-0005](0005-operational-boundaries.md). Applies to all active contexts and technical boundaries.

## Context

A route can check a subject before an application command and a different context can reject the transition. A passing subject check does not prove a successful transaction. A caller can expose a mutation before the owning model's suite runs. Neither the route nor the first failing suite assigns business authority.

## Decision

Apply the [semantic review contract](../../../src/contexts/AGENTS.md#semantic-review-contract). Maintain one reviewed relation in [invariants.json](../../../scripts/verify/invariants.json). Each row contains a stable decision ID, a single deciding module or technical boundary, a class, Law IDs, operation intents and supporting test references. Keep IDs across symbol, language and ownership changes. Never recycle an ID. Link multiple proofs to one decision when the same refusal applies. Separate decisions when a different fact or lifetime changes the answer.

The [Oracle catalog](../../oracles/README.md) derives meaning, scope, conditions and outcomes from reviewed test headers. The registration supplies owned file or symbol and calibration. The [operation inventory](../../development/operations.md) supplies consumer intent, public ID, entry and evidence state. The [strategy check](../../../scripts/verify/verify-strategy.tool.ts) joins these with current roots, dependencies and collection owners. Only a matching run supplies mutation evidence. A missing entry is an open question. A raw branch, UI condition, schema guard or technical check is not automatically a domain invariant.

- Domain decisions belong to the model. Authorization policies name the qualifying source. Application constraints protect sequencing and joint effects.
- Contract checks protect the exchanged representation. Persistence checks protect attempt and commit semantics. Technical guards protect execution. Keep display-only conditions in the UI.
- Each transition review MUST identify the actor, source facts, preconditions, accepted result, rejected result, preserved state, concurrency key and observable counterexample where applicable. A file-level owner does not establish a specific model role.
- Direct and shared mutation routes require a recorded killing Law owning the target, alone or with another Law. Indirect means the observed Law does not declare that exact target. Preserve the first reported failure as a diagnostic, not a chronology of every assertion.
- Operation coverage is partial when a reviewed link exists and unverified when absent. Current is an inventory evidence marker only. Not applicable requires a recorded reason and replacement check. Historical requires an exit decision and preserved reference. Neither disposition closes a live obligation.

## Alternatives

A second hand-written mirror of all declarations and conditions would drift. Naming a module per type would conflate identity with representation. Requiring a direct kill per Law would reward duplicate or weakened assertions. Keep business meaning, executable ownership and observed results separate.

## Consequences and verification

Keep public contracts, document keys, source generations, replay semantics and joint transactions stable. No collection migration is authorized. Before transfer, demonstrate old and new acceptance, denial, rollback and replay. Document caller retirement, evidence retention and rollback before removing a compatibility route. Compare the base snapshot before push. The dependency gate checks current references and gap ceilings. Review a proposed baseline change together with the ADR and replacement proof. Never resolve a regression by adjusting an exclusion.

Run the [comparison procedure](../../../scripts/README.md#semantic-evidence). A run without a mutation report cannot establish kills. Review open operations by risk and actor. A new law, operation or technical boundary requires an explicit review of its nearest peers.
