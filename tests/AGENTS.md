# Repository verification tests

- **MUST** Verify through entry points capable of proving the claim; inspect persistent state and side effects for rejection cases. [Suite entry points](README.md)
- **MUST NOT** Skip cases, swallow exceptions or weaken assertions to fix failures.
- **MUST** Classify Node tests by actual I/O and transitive dependencies, including when dependencies change. Only tests without external service dependencies enter the [pure test inventory](../scripts/verify/pure-tests.json). Run others in isolated suites.
- **SHOULD** Prefer affected individual files, cases and official entry points.
- **MUST** Place cases by proof obligation: pure business rules with Contexts; official API/RPC and transactions in integration; browser-specific behavior in browser; key cross-system journeys in e2e.
- **MUST** Keep Playwright cases sharing mutable seed accounts on one worker. Parallelize only verified isolated Actors, resources, sessions and environments. Require Actor and private-resource isolation plus repeated parallel verification before tagging cases `@isolated`. Run all others serially. Reverify changes to isolation prerequisites or scope, regardless of tags.
- **MUST** In browser and e2e suites, explicitly isolate manually created contexts (BrowserContexts in e2e) and use real backends for persistence or authorization checks. [Playwright](../docs/development/verification/playwright.md)
- **SHOULD** Use existing official APIs or isolated fixtures for setup outside the tested behavior; avoid repeatedly creating unrelated prerequisites through UI.
- **MUST NOT** Remove authorization, persistence or official-entry assertions before proving cheaper tests provide equivalent evidence.

## Test placement and execution groups

- **MUST** Identify behavior to prove, source owner, existing cases and official runner before adding or changing tests.
- **SHOULD** Extend an existing source-owner case when it proves the same behavior. Add a separate case for an independent outcome or failure mode.
- **MUST NOT** Enumerate identical business rules across test layers without independent proof obligations.
- **MUST NOT** Add test categories, runners or parallel verification entry points without an architecture decision.

## Expectations and evidence

- **MUST** Base expectations on business specifications, public contracts and observable outcomes.
- **MUST NOT** Derive expected results from current implementation output, including Adapter and Simulator output in contract tests.
- **MUST NOT** Substitute mock success for verification of the real simulated boundary.
- **MUST** Confirm new, moved and renamed official tests are discoverable by corresponding verification entry points.

## Execution isolation and resource ownership

- **MUST** Executors explicitly own test processes, environments, mutable resources and artifacts.
- **MUST NOT** Depend on other cases' execution order, residual state or success.
- **SHOULD** Prefer observable readiness over fixed waits.

## Failure diagnosis and correction

- **MUST** Distinguish product defects, test defects, environment failures and flaky cases before choosing correction scope.
- **MUST NOT** Treat a successful retry as proof the original failure was fixed.
- **MUST NOT** Arbitrarily expand reruns, retry counts or timeouts before identifying failure causes.
