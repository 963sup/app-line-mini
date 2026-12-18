<a id="repository-需求驅動的響應式視圖"></a>

# Repository demand-driven reactive views

[Current architecture · Reads, cache and rereads](../../../development/architecture.md#讀取快取與重讀)

**Adopted target design v2 · 2026-12-16** Applies to Repository business results. This document defines design and acceptance criteria. See [implementation mapping](paths.md#目前實作) for actual wiring, capacities, synchronization timing and retained compatibility paths.

Read and compute on demand. Insights show trends, metrics drill into events, and items expose history. Share authorized facts while independently determining scope, order and completeness.

[Axioms and acceptance](laws.md) · [Code, URLs and data paths](paths.md)

<a id="一個入口三種能力"></a>

## One entry point, three capabilities

Views obtain the current Repository scope through `useRepository()`. Sources own facts, commands express intent, and views declare results. A Collection is a disposable local data container. The shared entry point manages the view execution lifecycle.

| Public capability                              | Inputs and outputs                                                                                | Limits                                                                                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `repository.sources`                           | Typed source definitions for View dependencies                                                    | Read-only descriptions; no credentials, raw cache, arbitrary collection queries or write control handles |
| `repository.views` and `repository.useView`    | Named definition and parameters → current result and lifecycle                                    | Stable definitions and fixed Hook order; infer return types from definitions                             |
| `repository.commands` and `repository.execute` | Named command, parameters and intent ID → confirmed, rejected, conflict or pending reconciliation | Authorize and commit through source commands; views cannot directly edit confirmed facts                 |

The following illustrates the target interface. Names are supplied by the application layer, not built-in TanStack APIs.

```tsx
const repository = useRepository()
const insights = repository.useView(repository.views.insights, {
  from,
  until,
  timeZone,
})
const timeline = repository.useView(repository.views.timeline, { issueId })

// Called by an explicit user action; retries reuse the original intentId.
const close = () =>
  repository.execute(repository.commands.closeIssue, {
    issueId,
    expectedRevision,
    intentId,
  })
```

Components mount Views on demand; the two example capabilities can be used independently. Provider binds identity, Repository and execution dependencies without preloading collections. Invalid scopes issue no requests.

<a id="結果契約"></a>

## Result contract

For a given scope, normalized parameters, metric definition version and cutoff, a View is a deterministic projection of authorized facts. Current time, time zone and observation window must be explicit inputs. Each definition records identity, parameter validation, source dependencies, completeness conditions, order, capacity limits and invalidation conditions.

| Field                 | Semantics                                                                                                                                            |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| status                | loading, ready, partial, unknown, denied, error. Use a discriminated union to constrain branches.                                                    |
| data                  | Only ready asserts completeness. partial returns only permitted partial results and limit reasons. denied contains no stale data, counts or cursors. |
| coverage              | Covered intervals, conditions and truncation reasons. Do not guess when versions or periods cannot be established.                                   |
| asOf, fetchedAt       | The former is the trusted source cutoff; the latter is successful read time. Show only the latter if no source cutoff exists.                        |
| isFetching, refresh   | Distinguish refresh from initial loading. Manual refresh reauthorizes using current parameters.                                                      |
| nextPage, hasNextPage | Exposed only by paginated Views. Subsequent pages preserve original scope, conditions and cursor without exposing hidden counts.                     |

An empty list is a possible complete result. Network failure should provide a retryable state; retain results only within their disclosure deadline and indicate data age. Hide immediately upon revocation or inability to prove visibility. Official statistics, downloads and details obey the same visibility constraints.

<a id="需求如何變成結果"></a>

## How demand becomes results

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["Mount the named View"] --> B{"Access verified?"}
    B -->|No| C["Hide and reauthorize"]
    B -->|Yes| D{"Valid match available?"}
    D -->|Yes| E["Share result"]
    D -->|No| F{"Enough local data?"}
    F -->|Yes| G["Local projection"] --> E
    F -->|No| H["Use the named operation to read only required data"] --> I{"Complete coverage?"}
    I -->|Yes| E
    I -->|No| J["Partial result or unknown"]
```

When the last reader leaves, unmount observers and stop active computation even if a read is still in flight. Cancel only cancelable requests with no other consumers. See [A02](laws.md) for acceptance of invalidation after navigation away.

Share equivalent source reads within the same authorization scope. Sources and Views may relate many-to-many and have distinct keys. Each remote fact has a single acquisition path. Use TanStack Query for individual records and server summaries; use TanStack DB Live Query for loaded data with provable scope and cross-View interaction; use pure functions for one-time formatting.

Reread when aggregates cannot be reversed, coverage is insufficient or deltas are unreliable. Never use the latest page to calculate repository-wide totals. Check generation for other in-flight results. Reclaim data by capacity, time and permission; canceling a sent command cannot simulate rollback.

No generic query language, independent scheduler or writable authoritative frontend replica. A new View adds only definition, presentation and acceptance; extend contracts only for new sources or authorization semantics.

<a id="各視圖如何選擇事實"></a>

## How views select facts

| View          | Question answered                                    | Default execution and boundaries                                                                                                                           |
| ------------- | ---------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Overview      | How much work exists now?                            | Authorized summary at a common cutoff. Ratio is not applicable if denominator is zero.                                                                     |
| Insights      | How many occurrences and distinct items in a period? | Derive locally for complete windows; otherwise read an authorized aggregate. Compute cross-day unique counts by set union or equivalent exact computation. |
| Timeline      | How did one item reach its current state?            | Read persisted visible transitions in source order. Load earlier items with stable cursors; never reconstruct history from last-modified time.             |
| Activity Feed | What is new across items?                            | Latest events first, deduplicated by stable identity. Preserve reading position and let users show new activity explicitly.                                |
| Board         | What state is the work in?                           | Group local collections by state. Disclose loaded scope for incomplete windows.                                                                            |
| Progress      | How much of the target scope is complete?            | Completed count and valid denominator in the same scope; read a summary if data is insufficient.                                                           |

Drilling down from Insights completion occurrences shows event details; drilling down from affected items shows a deduplicated list. Retain period, time zone and available cutoff. If a common snapshot cannot be fixed, requery and disclose the changed metric timestamp. Do not create separate authoritative data for each presentation.

<a id="寫入同步與恢復"></a>

## Writes, synchronization and recovery

Label optimistic changes separately; only the current intent may be rolled back. Sources revalidate identity, resource and version at commit. Atomically commit jointly required state, necessary events and redelivery receipts.

<a id="diagram-02"></a>

```mermaid
flowchart TD
    A{Command result} -->|Confirmed| B[Source result replaces transient state]
    B -->|Affected rows reliably derivable| C[Update source once; recompute dependent Views]
    B -->|New values missing or not derivable| D[Invalidate affected keys and reload]
    A -->|Rejected| E[Remove only this intent's transient state]
    A -->|Conflict| F[Retain input and reread]
    A -->|Timeout, uncertain| G[Reconcile original intent without issuing a new command]
```

- Deduplicate by normalized source key within a commit or synchronization batch, refreshing only keys with valid readers. Preserve the need for a follow-up read if a subsequent batch arrives in flight.
- Revalidate and obtain new values on demand when reentering, refocusing, reconnecting or manually refreshing. Specify refresh policy rather than relying solely on staleTime.
- Only explicitly contiguous streams may detect gaps by sequence number. For a gap, incomparable generation, invalid cursor or uncertain deletion, discard untrusted segments and obtain a bounded snapshot.
- On account or eligibility changes, hide first, invalidate old generation responses, then unsubscribe and clear cache and derived collections. Reveal only after revalidating the new generation.

**Freshness commitment.** Local changes drive mounted views. Neither browser nor server uses Firestore `onSnapshot`, fixed polling or repeated long polling. Without additional notifications, remaining on a page does not guarantee learning of remote writes or revocation within a fixed time. Sensitive results require a confirmed disclosure deadline; hide at expiry before reauthorizing. Forced immediate revocation cannot rely on local caches.

<a id="成本與交付門檻"></a>

## Cost and delivery gates

Each source must specify page size, retained page count, disclosure deadline, cache capacity and failure retry limits. Without a complete boundary, allow only bounded remote reads. Materializing summaries depends on measured read volume, write amplification, rebuild cost and P95. Do not add persistent projections without proven benefit.

At delivery, record query starts, actual document reads and writes, peak memory, data age and update latency separately for cold start, same-scope reuse, no readers, batch writes, historical pagination and account switching. One Query start is not one Firestore document read. Prototypes do not establish actual cost or platform performance guarantees.

Technical references: [TanStack Query polling](https://tanstack.com/query/latest/docs/framework/react/guides/polling) · [TanStack DB Query Collection](https://tanstack.com/db/latest/docs/collections/query-collection) · [Firestore pricing](https://firebase.google.com/docs/firestore/pricing) · [Atomic commits](https://firebase.google.com/docs/firestore/manage-data/transactions)
