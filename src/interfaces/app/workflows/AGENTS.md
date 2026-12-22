# Workflow

- **MUST** Compose stepwise journeys from named source Features per the [Workflow guide](README.md). Own steps, partial success, replay identity, recovery and cross-context cache coordination. Reread committed outcomes before retry or recovery.
- **MUST NOT** Depend directly on RPC, platform SDKs, private Feature implementations, Pages, Layouts or Widgets, or reevaluate business authorization and transaction invariants.
- **MUST** Expose the journey through a named `*.entry.ts`; verify success, applicable partial failures and replay.

- **MUST** Choose and order source capabilities by the user's current task. When journeys share an operation, reuse the same operation entry and verify that changing the task or resource discards the previous draft without replaying it.
