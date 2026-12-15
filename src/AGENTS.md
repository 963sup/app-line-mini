# Source code decisions

- **MUST** Consult the [Domain Map](contexts/domain-map.md) before adding business capabilities, deciding/changing Context boundaries or cross-context collaboration. Locate fact owners from actual journeys via the [domain index](contexts/README.md#領域文件閱讀索引); resolve existing Operation IDs and public contracts before implementation symbols. Read source CONTEXT.md, relevant language, models, Ports and callers; update the affected source when its contract or evidence changes. Update only entries whose facts, paths or delivery status changed.
- **MUST** Allocate by invariant: Domain decides transitions; Application coordinates use cases/Ports; Infrastructure implements I/O; Bootstrap composes transactions/dependencies; Routes wire transport; App composes interaction. Follow the [source guide](README.md) and [current matrix](../docs/development/architecture.md).
- **MUST NOT** Use events for effects requiring no deferral or substitute the map for source rules, named contracts or import allowlists.
- **SHOULD** Prefer named entry points.
- **MUST** Require actual consumers for shared components and one data path per query scope; handle identity changes, cancellation, replay and unconfirmed asynchronous outcomes.
- **MUST** Preserve original error diagnostics; disclose only permitted information across processes.
- **MUST NOT** Catch errors outside authorization, security, protocol, cleanup or recoverable-handling boundaries.
- **MUST** Verify affected consumers, public contracts and generated inventories when public symbols or Operation IDs change; preserve published commitments unless an authorized breaking change is verified.
- **MUST** Select applicable checks: dependency/contract changes use `pnpm check:architecture`, types use `pnpm typecheck`, browser reachability changes verify official build/bundle. [Checks](../docs/development/ast.md)

## Dependency inversion and transaction governance

- **MUST** Define invariants before Ports/technology; follow the responsibility and dependency rules of [Core](core/AGENTS.md), [Contexts](contexts/AGENTS.md), [Bootstrap](bootstrap/AGENTS.md) and [Infrastructure](infrastructure/AGENTS.md).
- **MUST** Select one transaction executor per consistency boundary; strongly consistent cross-Context operations share one opaque Core TransactionScope through source Ports, including authorization and necessary writes under competition.
- **MUST** Reuse Core's transaction protocol and shared Infrastructure executor for new/refactored entries; establish missing contracts with actual consumers and verification. Converge existing native transaction exceptions per baseline.
- **MUST NOT** Create per-Context transaction frameworks or expand native transaction exceptions.

## Code comments

- **MUST** Use [TSDoc](https://tsdoc.org/)-compliant `/** ... */` comments for new/changed public TypeScript APIs: purpose, usage contract and limits. [Style](../docs/development/typescript.md#註釋與風格規範)
