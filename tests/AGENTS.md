# Test boundaries

## Choosing the test layer

- **MUST** Use the smallest test that can expose the failure. Route structural constraints to existing static checks and isolated decisions to focused tests at their owner.
- **MUST** Use the [Oracle workflow](../docs/development/workflow/codex.md#tanstack-oracles) for approved invariants across inputs, roles, transitions and replay histories. Keep exhaustive combinations out of E2E.
- **MUST** Admit a new or expanded scenario under `tests/e2e` only for a specific failure that requires the assembled application or its integration infrastructure. Identify the boundary, the observable failure and why a narrower check would miss it in review.
- **MUST NOT** Treat a new feature, operation, role, bug or empty [regression matrix](../docs/development/verification/playwright.md#regression-matrix) cell as sufficient justification for E2E.

## E2E scope and review

- **MUST** Compare the proposed evidence with existing specs and the matrix. Reuse an existing assertion when it covers the same risk. Add a separate scenario only for a distinct failure requiring its own setup or observation.
- **MUST** Choose the narrowest entry point that preserves the risk. Use a browser for user interaction or browser state, direct HTTP for wire and handler contracts, and worker integration for durable processing and delivery effects.
- **MUST** Keep each scenario focused on one outcome. Include only prerequisites and transitions needed to demonstrate it. Keep scenarios independent of run order and other scenarios’ data.
- **MUST** Assert the effect at the claimed boundary. Verify persistence by rereading, denial by checking protected state or visibility, and duplicate delivery by observing the claimed effect after replay.
- **MUST NOT** Substitute a mock for the component whose behavior supplies the evidence or infer downstream effects from an acknowledgement alone.
- **MUST** Follow the [Playwright guide](../docs/development/verification/playwright.md) for isolation and scoped execution. Update its matrix when coverage changes and report the scenarios run and any unverified claims.

## Evidence currency

- **MUST** Review the actor, action, observable outcome and remaining counterexample under [ADR-0008](../docs/architecture/adr/0008-verification-obligations.md) before changing a verification source or renewing a scenario digest.
- **MUST NOT** Promote a source based on imports, test titles, code execution or a shared mutation alone.
- **SHOULD** Reuse a reviewed scenario for distinct observations only when its assertions distinguish the relevant actions.

- **MUST** For [decision trace](../docs/architecture/adr/0009-decision-trace.md) changes test a valid reuse and a failing counterexample. Compare stable links individually. Keep the first reported failure separate from proof of every assertion.
