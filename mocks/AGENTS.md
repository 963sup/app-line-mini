# Simulation and test data

## Responsibilities and placement

- **MUST** Place mock configuration, fixtures, seeds, Emulator guards and platform simulators per the [responsibility matrix](README.md#職責矩陣).
- **MUST** Identify the simulated boundary, public contract, actual consumers and verification responsibility before changing mocks.
- **SHOULD** Prefer official Emulators, official mocks and existing simulators and fixtures; add only needed capabilities.
- **MUST NOT** Own product business rules, business authorization, persistence invariants or test assertions in mocks.
- **MUST NOT** Create duplicate simulation services, generic mock frameworks or synthetic data generators without actual consumers.

## Protocol and evidence boundaries

- **MUST** Implement simulation from public platform protocols, source contracts and observable behavior, not reverse-engineer the protocol from current product behavior.
- **MUST** Use official request, response and raw-body signature verification protocols in the LINE simulator; simulate success, rejection, replay and unsupported cases as verification requires.
- **MUST NOT** Skip protocol verification, hardcode success or relax official authorization to pass tests.
- **MUST** Execute business operations through official entry points and source use cases; mock identities and responses cannot directly establish trusted Principals or business success.
- **MUST NOT** Substitute simulation success for real-platform verification; document known protocol differences and uncovered capabilities.

## Data and environment isolation

- **MUST** Use only synthetic fixtures and test accounts; prohibit real personal data, production credentials and preloaded valid tokens.
- **MUST** Before seed writes, confirm Auth, Firestore and Storage use loopback Emulators for the same demo project. [Environment guard](firebase/require-emulators.ts)
- **MUST** Keep initial data reproducible; isolate mutable case data by actual Actor, resource and environment. Avoid relying on residue from other cases.
- **MUST** Stop with diagnostics if required local configuration is missing, target verification fails or simulation services disconnect.
- **MUST NOT** Automatically fall back to production services, write production data or replace production security boundaries with mocks.
- **MUST NOT** Terminate, reset or clean up processes, environments or data owned by other tasks.

## Wiring and lifecycle

- **MUST** Reuse existing local startup, Emulator and test entry points; the actual executor owns simulator creation, readiness and cleanup.
- **MUST** Enable mock wiring only in explicit development or test modes; production runtime and bundles cannot enable or contain unintended test doubles.
- **MUST** Verify official entry points, rejections, isolation and necessary bundle boundaries when changing simulated protocols, data contracts or wiring. Follow [test rules](../tests/AGENTS.md) and [script rules](../scripts/AGENTS.md).
