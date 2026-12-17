# features

- **MUST** Share query entry points within the same authorization scope. Isolate keys, subscriptions and drafts by actual identity and resource; release resources and prevent stale responses from writing back on scope changes. Roll back failed optimistic updates without discarding newer commits. [State and cache](../README.md#狀態與快取管理)
- **MAY** Let secondary views observe shared results if another reader of the same Query is mounted.
- **MUST** Start live collections from actual Live Query observers; maintain subscription boundaries per [TanStack wiring](../../../docs/development/stack/tanstack.md#原生資料流與生命週期).
- **MUST** Let Features own presentation, interaction and client data lifecycle for source capabilities; compose cross-capability journeys in Workflows.

- **MUST** Expose named capability entries for the demand boundary; do not import unrelated capability barrels into an earlier boundary. Share native live collection identity within the authenticated scope; acquire rows only from active observers and release them after the last observer leaves.

- **MUST** Split independently usable business interactions at the point where their inputs, outcomes or recovery differ. Keep controls that share one decision or transaction together and pass the scoped result to dependent views. Verify each extracted interaction through a real consumer without mounting unrelated forms.

## Repository demand-driven views

Applies to new or changed Repository reactive views. [Design](../../../docs/design/repository/reactive-views/README.md) · [Laws and acceptance](../../../docs/design/repository/reactive-views/laws.md) · [Paths](../../../docs/design/repository/reactive-views/paths.md)

- **MUST** Expose Repository view consumption through the scoped `useRepository()` entry with typed source, view and command definitions. Keep Query and Mutation observers in that entry. Use `useView`, `usePagedView` and `useCommand` in Repository features.
- **MUST** Declare each view's dependencies, normalized inputs, coverage, bounds and invalidation conditions before choosing local computation or a named remote read.
- **MUST** Share equivalent reads only within the same current authorization scope and generation.
- **MUST** Coalesce exact source keys within a refresh batch while preserving later invalidations and releasing idle work.
- **MUST NOT** Use Firestore `onSnapshot`, periodic polling or repeated long polling to synchronize these views on either client or server.
- **MUST NOT** Publish unconfirmed mutations, incomplete totals or results from an obsolete authorization scope as confirmed data.
- **MUST** Verify affected laws against an independent expected result, including a counterexample that the check rejects and a rebuild case for derived state.
