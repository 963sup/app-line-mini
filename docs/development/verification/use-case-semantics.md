<a id="用例語意驗收"></a>

# Verifying use case semantics

[Decision identity, authority and evidence](../../architecture/adr/0006-semantic-evidence.md)

Locate the production entry point in the [Operation inventory](../operations.md#傳輸入口與意圖的雙向對照) or [Internal entry points](../operations.md#internal-的事件作業及維運入口), then trace it to the source Context, public contract, Application, transaction, and Adapter. Git retains previous case reviews and test records. They cannot establish acceptance for the current SHA.

<a id="證明責任"></a>

## Proof obligations

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Call["Submit intent through an HTTP, RPC, UI, or event entry point"] --> Result{"What did you observe?"}
    Result -->|Success| Success["Reread facts and applicable events"]
    Result -->|Rejection| Reject["Reread persisted state and confirm no protected writes or success events"]
    Result -->|Unknown outcome| Unknown["Reread and reconcile against the original intent"]
    Unknown -->|Commit confirmed| Success
    Unknown -->|Still unconfirmed| Pending["Record pending outcomes and risks"]
    Success --> Race["Test concurrency and retries where applicable"]
    Reject --> Race
```

- Define Actor, Resource, Action, Authorization, Policy, State, Event, and expected observable outcomes. Identify the actual owner and the invariants that must hold across a joint commit.
- Verify rollback as appropriate for the scenario. Named contracts, wiring, and static checks alone cannot establish runtime behavior.
- A successful retry does not establish that the original failure has been fixed. Use the [pnpm verification guide](../workflow/pnpm.md#驗收入口) to select the smallest sufficient set of checks.
- Record the actual SHA, commands, exit codes, coverage, and blockers. Document business rules in the source charter and corresponding tests. Avoid creating a parallel business inventory here.

<a id="尚需證明的風險"></a>

## Risks still requiring evidence

- Storage and Firestore share no atomic transaction. The [emulator histories](../../../tests/e2e/e2e-information.spec.ts) observe retained bytes after a committed write loses its acknowledgement. [Generated attempts](../../../tests/properties/properties-file-publication.test.ts) also cover unknown outcomes before commit and failed cleanup. Durable reconciliation, safe orphan collection and live provider failures remain open. Before cleanup, prove that no committed pinned revision references the object.
- For Auth cleanup and follow-up Actions, commit recoverable facts before handling side effects. Obtain separate evidence for production platform behavior in LINE, Auth, Firebase App Check, Security Rules, and other relevant services.
- Replay LINE digest, group, and personal notifications after revocation and binding generation changes. Verify that none reach new recipients. Compare rejection and rollback outcomes across administration, compatibility entry points, and scheduling. Manually inspect callbacks that lost type information and technical query conditions for independent eligibility, ordering, or retry policies.
- Establish dynamic branch coverage for each named Action from current test sources and execution results. Inventory counts alone cannot establish test coverage.
