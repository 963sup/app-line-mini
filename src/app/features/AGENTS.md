# features

- **MUST** Share query entry points within the same authorization scope. Isolate keys, subscriptions and drafts by actual identity and resource; release resources and prevent stale responses from writing back on scope changes. Roll back failed optimistic updates without discarding newer commits. [State and cache](../README.md#狀態與快取管理)
- **MAY** Let secondary views observe shared results if another reader of the same Query is mounted.
- **MUST** Start live collections from actual Live Query observers; maintain subscription boundaries per [TanStack wiring](../../../docs/development/tanstack.md#原生資料流與生命週期).
- **MUST** Let Features own presentation, interaction and client data lifecycle for source capabilities; compose cross-capability journeys in Workflows.

- **MUST** Expose named capability entries for the demand boundary; do not import unrelated capability barrels into an earlier boundary. Share native live collection identity within the authenticated scope; acquire rows only from active observers and release them after the last observer leaves.

- **MUST** Split independently usable business interactions at the point where their inputs, outcomes or recovery differ. Keep controls that share one decision or transaction together and pass the scoped result to dependent views. Verify each extracted interaction through a real consumer without mounting unrelated forms.
