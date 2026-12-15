# firebase-admin

- **MUST** Preserve shared Firebase identity, emulator and authorization contracts in the [Firebase Integration rules](../firebase/AGENTS.md).
- **MUST NOT** Depend on Firebase Web SDK or client modules; share only the pure emulator address contract.
- **MUST** Keep Firestore transaction callbacks replayable; atomically commit dependent writes and pending delivery records; deliver externally after commit. Source owners determine collection contracts, queries and index requirements. [Project wiring](README.md)
- **MUST** Execute business commands, state transitions, cross-resource consistency, privileged operations and external effects through backend source Operations. Admin SDK IAM privileges do not replace source use-case authorization of actual actors and resources.
- **SHOULD** Use native writes for single atomic writes, Write Batch for joint commits without dependent reads and Transaction for joint commits dependent on current state.
- **MUST** Preserve the SDK's distinct read-only snapshot and read-write transaction modes through the shared Firestore executor. Supply a fresh scope per attempt; source Application chooses write consistency, and technical adapters resolve native handles. Use read-only mode only for operations that perform no writes.
- **MUST** Resolve Auth, Firestore and Storage server targets from one validated provider configuration before SDK acquisition. Pin that configuration for the active Admin App lifetime; reject mixed emulator/cloud targets, configuration drift and missing federation bindings.
- **MUST** Bind one fresh canonical scope per shared native transaction callback attempt, even when the SDK reuses its Transaction object on replay. Nested adapter bindings join the root scope and must match the same database. Invalidate root scope on callback completion or rejection; do not extend its lifetime through orphan work.
