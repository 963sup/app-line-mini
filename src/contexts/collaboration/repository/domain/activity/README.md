<a id="repository--activity--簽到簽退--readme"></a>

# repository / activity · Check-in and Check-out · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="活動事實與配對--readme"></a>

## Activity Facts and Pairing · README

Start with [checkInOutDecision](../../../../operations/domain/workforce-attendance-participation.model.ts) and [Eligibility Decision](../../../../operations/domain/workforce-attendance-check-in-access.policy.ts).

From top to bottom, inspect eligibility, geofencing, session pairing, receipts, and group commands. This order describes the files. Workforce owns eligibility, geofencing and pairing. The named source use case coordinates execution.

The file structure follows the [Current Resource/Human Source](../../../../operations/resource/domain/human); Repository Activity retains operational intent and result mapping.

When check-out is rejected, investigate session, intent, and location. Every new check-in and check-out requires a fresh location stored with the session. Enabled fences additionally constrain distance and accuracy.

Check-out rejection troubleshooting: no valid check-in or a session is still active in another repository; specified session does not match or group command was too early; when geofencing is enabled, also check missing location, insufficient accuracy, or location outside the geofence.

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任邊界"></a>

### Responsibility boundary

Repository retains Activity public entry points and records; participation commands and queries are executed by [Human](../../../../operations/resource/ports.md#human-參與配對). See the [Charter](../../CONTEXT.md) for business boundaries and [Domain Map](../../../../domain-map.md) for cross-domain relationships.

Follow [Operations and verification](../../ports.md) to the source use cases, then inspect [Domain model](../../model.md) rules.

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [group-check-in.ts](../../../../operations/application/workforce-group-check-in.command.ts).

<a id="活動事實與配對--architecture"></a>

### Activity Facts and Pairing · ARCHITECTURE

Logical entity diagram; fields are domain projections, not SQL table definitions. USER and REPOSITORY represent external identifiers; LOCATION_EVIDENCE is embedded as two nullable snapshots. The pointer references repository, Owner, generation, and session, with user as the unique key.

- USER 1 to 0..n SESSION : records; REPOSITORY 1 to 0..n SESSION : owns; USER 1 to 0..1 ACTIVE_CHECK_IN : holds.
- SESSION 1 to 0..1 ACTIVE_CHECK_IN : referenced_by; SESSION 1 to 0..1 LOCATION_EVIDENCE : checkInLocation; SESSION 1 to 0..1 LOCATION_EVIDENCE : checkOutLocation.
- SESSION：string id、string subject、number checkedInAt、number checkedOutAt、number ownerGeneration；ACTIVE_CHECK_IN：string userId PK、string ownerId、string repositoryId、string sessionId、number ownerGeneration；LOCATION_EVIDENCE：number latitude、number longitude、number accuracy、number capturedAt。

[Transaction](../../../../../infrastructure/persistence/repository/firestore/repository-activity.server.ts) simultaneously creates or updates the session, sets or deletes the pointer, and creates receipts, events, and required pending deliveries. Coordinates must not be included in [Public Events](../../../../operations/contracts/workforce-activity.schema.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

Personal activity preserves established times, location evidence, and historical sessions; globally, at most one check-in is eligible for pairing. See the Charter for applicable subjects and delivery stages.

[Operations and eligibility](../../ports.md) · [Decision criteria](../../model.md)

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

If the user has never checked in and there is no valid paired session, a new check-out request returns `conflict`, with no session or success facts written.

After successful check-out, retry with the same `requestId`. The transaction first verifies current eligibility and the specified expected generation, then reconciles. Archival only blocks new writes.

- Receipt matches current Owner generation? (No) → conflict, retain original receipt; Receipt matches current Owner generation? (Yes) → Receipt has fingerprint?; Receipt has fingerprint? (Yes) → Request fingerprint matches?
- Receipt has fingerprint? (No) → Both action and requestedSession match?; Request fingerprint matches? (Yes) → ok, no repeated commit; Both action and requestedSession match? (Yes) → ok, no repeated commit.
- Request fingerprint matches? (No) → conflict, retain original receipt; Both action and requestedSession match? (No) → conflict, retain original receipt.

The fingerprint covers action, specified session, group request time, and location. Compare historical receipts lacking a generation as 0, without fabricating fingerprints. If a new request is used for check-out when no valid session remains, pairing returns `conflict` and cannot close the original session again.

[Delivery stages](../../CONTEXT.md) · [Responsibility boundary](#architecture) · [check-in-receipt.ts](../../../../operations/domain/workforce-attendance-check-in-receipt.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts)

<a id="spec-活動事實與配對--spec"></a>

<a id="活動事實與配對--spec"></a>

### Activity Facts and Pairing · SPEC

In [`checkInOutDecision`](../../../../operations/domain/workforce-attendance-participation.model.ts) input, `null` means no valid source and `undefined` means a corrupted pointer.

- Valid session resolved in transaction (corrupted pointer) → conflict; Valid session resolved in transaction (none) → New operation; New operation (check-in) → Allow check-in.
- New operation (check-out) → conflict; Valid session resolved in transaction (other repository) → conflict; Valid session resolved in transaction (this repository) → New operation.
- New operation (duplicate check-in) → conflict; New operation (MINI App check-out) → Specified session matches?; New operation (group check-out) → Request time not earlier than check-in?
- Specified session matches? (No) → conflict; Request time not earlier than check-in? (No) → conflict; Specified session matches? (Yes) → Check-out time is the later of now and check-in time.
- Request time not earlier than check-in? (Yes) → Check-out time is the later of now and check-in time.

Verify transaction races with [Integration Cases (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts).

- Note (same user, worksite B): Both repositories are operable, geofencing passes, and generation is unchanged
- Same user → Worksite A: Check in
- Worksite A → Same user: Create session a
- Same user → Worksite B: Check in directly
- Worksite B → Same user: conflict; a stays valid, no compensating check-out
- Same user → Worksite A: Check out specifying a
- Worksite A → Same user: Close a
- Same user → Worksite B: Check in with a new request
- Worksite B → Same user: Create session b

<a id="spec-現行場次生命週期"></a>

<a id="現行場次生命週期"></a>

### Current Session Lifecycle

Even an unclosed old session may lose pairing eligibility after an Owner generation change.

Initial → Paired : CheckedIn; Paired → Closed : CheckedOut; Paired → Historical : Owner generation change; Closed → End; Historical → End.

<a id="移動與休息候選"></a>

### Travel and Rest (Candidate)

The diagram below is an unadopted historical proposal. The current [Human Specification](../../../../operations/resource/README.md#spec-第一版操作政策) permits overlap, and check-out is independent of interval states.

The candidate assumes travel and rest are mutually exclusive within a valid session, with check-out possible only after returning to Ready. Adoption requires a decision.

Initial → Ready : CheckedIn; Ready → Traveling : TravelStarted; Traveling → Ready : TravelEnded; Ready → Resting : BreakStarted; Resting → Ready : BreakEnded; Ready → End : CheckedOut.

If overlap is allowed, model them as two independent intervals and verify interleaved endings. Rejections and identical retries add no transitions.

<a id="plan"></a>

<a id="施工順序"></a>

## Implementation sequence

Verify handling of check-out without prior check-in.

<a id="活動事實與配對--plan"></a>

### Activity Facts and Pairing · PLAN

Verify participation.ts, check-in-receipt.ts, and transaction wiring → Concurrent check-ins across Owners; Verify participation.ts, check-in-receipt.ts, and transaction wiring → Late check-out; Verify participation.ts, check-in-receipt.ts, and transaction wiring → Transfers and revocation; Before adding activities → Define start/end pairing keys, time rules, and event versions.

<a id="待核對"></a>

## Pending verification

- [ ] Verify handling of check-out without prior check-in, including operation and test paths.

<a id="活動事實與配對--todo"></a>

### Activity Facts and Pairing · TODO

- [ ] Confirm unmatched old records are not rewritten, each user has at most one valid pointer, and public events contain no coordinates.
