# Repository / geofence · README

<a id="圍欄政策候選--readme"></a>

## Geofence policy (candidate) · README

Radius configured? (No) → Caller skips decision; Radius configured? (Yes) → Upstream validates radius, distance, and accuracy; Upstream validates radius, distance, and accuracy → Pass all three in meters.

Start with [current checkGeofence](../../../../operations/domain/workforce-attendance-check-geofence.model.ts). Read [boundary](#architecture), [verification](#spec), [implementation](#plan), and [TODO](#todo) in order.

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="圍欄政策候選--architecture"></a>

### Geofence policy (candidate) · ARCHITECTURE

Current transaction → Receipt and archive checks; Receipt and archive checks → Call geofence policy; Call geofence policy -. If separation approved .-> This module owns pure function; This module owns pure function → Preserve public exports and transaction sequence.

[Transaction](../../../../../infrastructure/persistence/repository/firestore/repository-activity.server.ts)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="spec-圍欄政策候選--spec"></a>

<a id="圍欄政策候選--spec"></a>

### Geofence policy (candidate) · SPEC

Current decision belongs to [Human](../../../../operations/domain/workforce-attendance-check-geofence.model.ts). Candidate interface prompts for location when absent, increased accuracy for crossing or externally tangent intervals, and return to range when fully outside. A possible-distance interval fully within radius or internally tangent passes geofence; continue Activity pairing checks.

- Radius configured? (No, transaction skips geofence) → Continue pairing decision; Radius configured? (Yes) → Distance present?; Distance present? (No) → location-required.
- Distance present? (Yes) → d - a > r; d - a > r (Yes) → outside-geofence; d - a > r (No) → d + a > r.
- d + a > r (Yes) → location-inaccurate; d + a > r (No) → Continue pairing decision.

<a id="checkgeofence-的半徑-100-公尺案例"></a>

#### checkGeofence cases for 100-meter radius

Independent model classifies containment, intersection, and separation of possible distance and allowed intervals. With 5-meter accuracy, 95 and 105 meters correspond to internal and external tangency. Tests cover tangent points, both sides, and zero accuracy error, calibrated with the wrong decision that tangency means out of bounds.

- Location accuracy error a (5 meters) → Distance d; Location accuracy error a (0 meters) → Distance d; Distance d (missing) → location-required.
- Distance d (94 or 95) → undefined, still check pairing eligibility; Distance d (96 or 105) → location-inaccurate; Distance d (106) → outside-geofence.
- Distance d (100) → undefined, still check pairing eligibility; Distance d (101) → outside-geofence.

<a id="plan"></a>

<a id="施工順序"></a>

## Implementation sequence

<a id="圍欄政策候選--plan"></a>

### Geofence policy (candidate) · PLAN

This is original proposal. Human now owns current decision; retain diagram for traceability.

Approve separation? (No) → Keep current structure; Approve separation? (Yes) → Record old function baseline; Record old function baseline → Move to check-geofence.ts in this directory, retain single policy; Move to check-geofence.ts in this directory, retain single policy → Update exports, callers, and documentation links; Update exports, callers, and documentation links → Compare old and new error codes.

[Current function](../../../../operations/domain/workforce-attendance-check-geofence.model.ts)

<a id="todo"></a>

<a id="待核對"></a>

## Pending verification

<a id="圍欄政策候選--todo"></a>

### Geofence policy (candidate) · TODO

- [ ] If approved, regress existing boundary cases and separately verify transaction wiring for unconfigured radius and kilometer conversion.
