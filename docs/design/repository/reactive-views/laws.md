<a id="repository-響應式視圖公理與驗收"></a>

# Repository reactive view axioms and acceptance

[Current architecture · Reads, cache and rereads](../../../development/architecture.md#讀取快取與重讀)

**v2 · Adopted design constraints** [Design and result contracts](README.md) · [Paths](paths.md)

Each axiom holds for valid inputs and provable data scope. The table translates axioms into observable behavior. Synthetic examples verify design only and establish no actual business deletion, retention or read permission policies.

Counterexample design for A02. Invalidate a view after the last reader leaves and observe whether new reads still start.

<a id="diagram-01"></a>

```mermaid
requirementDiagram
    requirement demand {
        id: A02
        text: "No reread starts without valid readers or explicit demand"
        verifymethod: test
    }
    element last_reader_leaves {
        type: "Invalidate view after leaving the page"
    }
    last_reader_leaves - verifies -> demand
```

<a id="十項公理"></a>

## Ten axioms

| ID  | Axiom            | Observable commitment                                                                                                                                 | Minimal counterexample                                                                  |
| --- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| A01 | Single Authority | Only source-confirmed transitions count in official statistics and history. Redelivery of the same event counts once.                                 | A timed-out command creates a success event.                                            |
| A02 | Demand Driven    | Without valid readers or explicit user demand, view invalidation starts no new read; active computation stops as the last reader leaves.              | Invalidation after leaving triggers a reread.                                           |
| A03 | Declarative      | Each named View describes sources, parameters, results and completeness conditions. Valid input must yield an interpretable result state.             | Component fetches independently, or a valid empty result causes an unhandled exception. |
| A04 | Incremental      | Where deltas prove correctness, update affected results only. Applying deltas matches full recomputation for the same scope.                          | Completing work refreshes unrelated item histories.                                     |
| A05 | Shared           | Equivalent, valid source keys requiring remote rereads in the same batch are scheduled only once. Reader components share results.                    | Two views start the same query twice.                                                   |
| A06 | Deterministic    | Identical scope, version, interval, facts and metric definition yield identical results and stable ordering.                                          | Midnight event appears in two adjacent dates.                                           |
| A07 | Bounded          | Each read and local working set has limits. Truncation, gaps, unknown or denied must not masquerade as complete zero results.                         | First page implies no matches repository-wide.                                          |
| A08 | Isolated         | Results with mismatched identity, tenant, Repository, eligibility or ownership generation cannot be disclosed, including counts, cursors and exports. | Old response populates a view after account switch.                                     |
| A09 | Recoverable      | Older results in the same comparable stream must not overwrite newer ones. Redelivery, reordering and gaps converge after bounded recovery.           | Receiving sequence 3 first permanently skips 2.                                         |
| A10 | Disposable       | After discarding any View or local Collection, reconstructed results are equivalent if authorization and source remain available.                     | Clearing frontend cache loses the only copy of business state.                          |

<a id="實作規範"></a>

## Implementation rules

- **MUST** Compare current eligibility and request generation before exposing results; isolate caches, delayed responses and transient intents on switching.
- **MUST** Treat a single source commit or synchronization round as a batch; normalize concrete source keys, deduplicate and refresh precisely. A new invalidation batch retains an independent follow-up read obligation.
- **MUST** Check stable event identity on redelivery. Identical identity with different content requires isolation and reconciliation.
- **MUST** Fill sequence gaps only when source continuity is provable. Timestamps and versions from distinct streams cannot substitute for contiguous sequence numbers.
- **MUST** Use half-open time intervals [from, until), computing day boundaries in the specified time zone. Order simultaneous events for display by stable identity without inferring causality.
- **MUST** Return known zero when a complete window has no matches. Mark zero-denominator ratios not applicable.
- **MUST NOT** Let queries, prefetch, replay or reconstruction produce new business writes.
- **MUST NOT** Enable Firestore onSnapshot, fixed polling or repeated long polling for Views in the browser or server.

<a id="驗證模型"></a>

## Verification models

The criterion must be independent of the implementation under test. Recompute the expected result from visible facts first, then compare each checkpoint. An unhandled exception on valid inputs explicitly violates the law. Deliberately inject wrong observations for each group to confirm the criterion rejects them. Report test scope, tool versions, seeds and surviving mutations with results. The vectors below are reproducible tests, not production data.

<a id="v1　需求與共用--a02a05a08"></a>

### V1 Demand and sharing · A02, A05, A08

Two identities have two exact query keys each. Mount two observers per key; retain both or unmount both according to a four-bit mask. Retain an independent detail key with the same prefix. Set initial values, disable retries and set automatic expiry to infinity to exclude mount and time effects.

Choose one identity and feed all binary notification sequences of length 0–3. This gives 2 × 16 × 15 = 480 cases. Independently predict startup count and invalidation bit per key by matching identity, matching key and presence of observers.

| Result                                                                 | Query starts | Invalid after completion |
| ---------------------------------------------------------------------- | -----------: | ------------------------ |
| Hit in same batch with readers and successful read                     |            1 | No                       |
| Hit with no observers remaining                                        |            0 | Yes                      |
| No hit, different identity, or independent detail key with same prefix |            0 | No                       |

The minimal counterexample is two consecutive invalidation demands for one key. Two direct calls do not guarantee a single read. Coalesce first, then match precisely; inspect query function starts and observer results separately.

<a id="v2　揭露閘門--a06a08a09"></a>

### V2 Disclosure gate · A06, A08, A09

Keep other dimensions fixed and select four scopes A/r/1, A/r/2, B/r/1 and A/s/1. Take the Cartesian product of current and response scopes with allow/deny and older, equal or newer versions in the same stream, totaling 96 cases. Evaluate scope and eligibility first; hide on mismatch, otherwise ignore older versions and allow only equal or newer valid ones. Independent versions are incomparable.

<a id="v3　歷史與聚合--a01a04a06a07a09"></a>

### V3 History and aggregates · A01, A04, A06, A07, A09

Assume X and Y initially incomplete; one ordered source stream records five transitions. Step 5 applies only to a synthetic case where removal is allowed and history remains disclosable. Deduplicate completion occurrences by event, distinct completed items by item, and recompute current counts from effective states.

| Cutoff sequence | Confirmed transition | Current completed items | Completion occurrences | Distinct items ever completed |
| --------------: | -------------------- | ----------------------: | ---------------------: | ----------------------------: |
|               0 | Initial              |                       0 |                      0 |                             0 |
|               1 | X completes          |                       1 |                      1 |                             1 |
|               2 | X reopens            |                       0 |                      1 |                             1 |
|               3 | X completes again    |                       1 |                      2 |                             1 |
|               4 | Y completes          |                       2 |                      3 |                             2 |
|               5 | X removed            |                       1 |                      3 |                             2 |

Take all prefixes (including empty) of 12345, 54321, 3135241 and 245315; deduplication yields 24. Inject one unconfirmed distractor into each, cross with cutoff 0–5 and page sizes 1, 3 and 5, giving 432 cases. If any necessary sequence within the cutoff is absent, do not deliver complete statistics; otherwise use the table and compare event IDs after reverse ordering and deduplication subject to page size. Sequence number doubles as event identity only in this single stream.

<a id="v4　本地響應與重建--a03a04a06a10"></a>

### V4 Local reactivity and reconstruction · A03, A04, A06, A10

Two authorized items start open. Enumerate all sequences of length 0–4 toggling one item each step, totaling 31. Initially and after each operation, derive open items from parity of each item's toggle count and compare against Live Query. Finally clear derived queries, rebuild from the same collection and compare. Also verify at the application layer that discarding the entire source cache permits recovery from trusted facts.

<a id="應用接線後另驗"></a>

## Additional verification after application wiring

| Case                                  | Acceptance criteria                                                                                                                                                               |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source transaction and reconciliation | Source succeeds but response is lost; reuse intentId to produce exactly one effect. Rejection and conflict leave no success events.                                               |
| Lifecycle races                       | One start per batch; second batch during first read still converges. No continuous reads or residual subscriptions after unmount.                                                 |
| Time zones and pagination             | Adjacent boundary events count once, daylight-saving day boundaries are correct, and same-time pagination has no duplicates or omissions. Cursors cannot be reused across scopes. |
| Authorization and leakage             | Two tenants, two identities, ownership transfer, revocation, timeouts and stale responses: inspect details, counts, exports, caches and DOM.                                      |
| Multiple users and disconnection      | Reauthorize and reread on refocus or reconnect after remote writes. Display data age without notifications. Converge after recovery.                                              |
| End-to-end cost                       | Compare cold and reused query counts, actual reads/writes, peak capacity and latency. Verify absence of hidden polling and onSnapshot.                                            |

A prototype establishes observable behavior only for selected inputs and dependencies. Cost, IAM, browser races, source transactions and production platforms require separate verification.

<a id="回歸驗收"></a>

## Regression acceptance

- [Reads and timeline (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/repository-views.test.ts) verifies one read per key per batch and later invalidation. Ignore field order on redelivery of identical facts; reject differing content with identical identity.
- [Scope (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/workspace-query-scopes.test.ts) and [read policy](../../../../src/app/query/query-policy.model.ts) must cover multiple readers mounting/unmounting, revocation, reread failure and bounded retries. Browser tests separately verify reentry, refocus, manual reread and reload after comment confirmation; count only committed timeline rows.
- [Emulator (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-change-signal.test.ts) verifies that retired signal documents are unreadable and completeness at the exact limit and one beyond. Truncated results must not masquerade as complete sets.
- Rerun the [global resource baseline (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/global-resource-baseline.test.ts) per [AB read cost and deployment acceptance](../../collaboration/global-resource-views.md#ab-讀取成本與上線驗收). Record synthetic workload and production evidence separately.
