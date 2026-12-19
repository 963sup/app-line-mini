---
name: domain-governance
description: 'Check app-line-mini fact ownership, RG rules and context handovers when changing business boundaries or cross-context writes.'
---

# domain-governance

1. Read AGENTS.md, src/contexts/AGENTS.md and the current sections of src/contexts/domain-map.md. Locate relevant RG rules with git grep -n 'RG-0[1-8]' -- docs src/contexts. Separate current authority from proposals.
2. Trace one command and its reread. Record each fact, invariant, sole writer, readers and published contract. Compare imports with src/contexts/context-mapping.json. Flag any second writer or policy in a channel adapter.
3. For ownership changes consult src/contexts/responsibility-transfer.md. Require evidence for cutover, replay, old writer retirement and rollback before claiming a transfer.
4. Return a table of fact, owner, evidence and discrepancy. Run focused tests for denial, concurrent writes and reread where relevant. Report unresolved decisions separately.

For a module or model decision apply the [semantic review contract](../../../src/contexts/AGENTS.md#semantic-review-contract). Compare the nearest peer and the smallest counterexample. Use the [decision inventory](../../../scripts/README.md#semantic-evidence) to distinguish registered law, supporting scenario and observed failure before proposing a transfer.
