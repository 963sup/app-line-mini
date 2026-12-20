# Architecture and development documents

- **MUST** Keep business facts in source charters. Link to the owner when another guide needs the same decision.
- **MUST** Update the [documentation index](README.md) or [development index](development/README.md) when its navigation or description changes. Keep run logs and superseded versions in CI or Git.

- **MUST** Maintain exactly one authoritative README overview per registered source directory, link rather than copy diagrams, and regenerate the derived inventory when its entries change. Follow [diagram authority](development/tooling/mermaid.md).
- **SHOULD** Use README for local decisions and navigation. Prefer a useful link or responsibility table over a repeated tree, template or manual copy of a generated inventory.

- **MUST** Keep nested README navigation incremental: parents identify child responsibilities; children document local contracts, callers, verification and unresolved decisions. Do not repeat ancestor overviews or links to the same source within a module unless the later entry serves a distinct reading path. Keep navigation between overviews acyclic. Omit links that only retrace directory ancestry. Preserve direct access to authoritative contracts.

## Coordinating a change across guides

- **MUST** Trace the decision from the owning charter and model to the published operation, then check every guide that describes the same outcome. Keep terms, capability scope, refusal conditions and observable effects consistent across diagrams, operator steps and verification examples.
- **MUST** Identify who decides, who records the fact and who delivers the result when these differ. Check collection stewardship against the source register. A route, compatibility prefix, menu label or Adapter path alone cannot establish ownership.
- **MUST** Separate active instructions from proposed flows and retired commands. Verify local links, named anchors and runnable examples against the target revision. Use previews or isolated fixtures for actions with side effects.
- **SHOULD** Follow one accepted case and one denial or replay through the affected guides. Record unresolved discrepancies with an owner and a testable completion condition in the relevant backlog.

Run pnpm check:docs. Keep a single model and a single invariant guide per active owner in [the domain index](domain/README.md). Regenerate the index with pnpm docs:domain. Keep shared constraints in src/contexts/AGENTS.md.

Keep governance decisions and open work in [product scope](../PRD.md) and design with [acceptance scenarios](../SPEC.md). Link new pages from a reachable entry. Cite current sources for evidence. Never count retired tests as proof.
