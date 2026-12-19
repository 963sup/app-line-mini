# Repository / action · README

<a id="操作意圖候選--readme"></a>

## Operation Intent (Candidate) · README

Name (singular Action) → Operation intent; Name (plural Actions) → Automation workflows; Operation intent (current writes) → Check-in and check-out; Operation intent (queries) → list and participation.

Start with [ActivityInput](../../../../operations/workforce/contracts/activity.ts) and [Receipt](../../../../operations/workforce/domain/attendance/check-in-receipt.ts). Then read [Boundaries](#architecture), [Acceptance](#spec), [Implementation](#plan), and [To-do](#todo).

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="操作意圖候選--architecture"></a>

### Operation Intent (Candidate) · ARCHITECTURE

Group commands → Named operations; MINI App → Named operations; Trusted boundary provides identity → Named operations; Named operations → Activity controls commits; Named operations → Singular Action does not reference Actions Run.

[Group Commands](../../../../operations/workforce/application/commands/participation/group-check-in.ts) · [Actions](../actions/README.md)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="操作意圖候選--spec"></a>

### Operation Intent (Candidate) · SPEC

[Candidate Scope](../../CONTEXT.md#定位與活動的演進範圍)

The current entry point is handled by Activity. MINI App check-out must specify `sessionId`; group check-out uses `requestedAt` to prevent delayed commands from matching a later check-in. Both entry points retain the [Activity Receipt Decision](../activity/README.md#spec-對照案例).

<a id="spec-現行寫入時序"></a>

<a id="現行寫入時序"></a>

### Current Write Sequence

Activity executes this sequence. MINI App and LINE validate their respective inputs; transport forms are omitted from the diagram. Only initial acceptance creates facts; resending the same intent does not rewrite them, and conflicts retain the original receipt.

- MINI App or LINE → Named operation: Submit the operation and request identifier
- Named operation → Activity transaction: Pass trusted identity and intent
- Activity transaction → Firestore: Read eligibility and source generation
- If: Eligibility fails or specified expected generation differs
  - Activity transaction → Named operation: Reject
- Otherwise: Eligibility and generation checks pass
  - Activity transaction → Firestore: Read the receipt
  - If: Receipt already exists
    - Activity transaction → Named operation: Return success if identical, or conflict if different
  - Otherwise: New request
    - Activity transaction → Firestore: Read repository settings and matching data as needed (when not archived)
    - Activity transaction → Activity transaction: Check archival, geofence, and valid session transitions
    - If: Valid
      - Activity transaction → Firestore: Atomically commit session, metrics, receipt, event, and required pending deliveries
      - Firestore → Activity transaction: Commit complete
      - Activity transaction → Named operation: Success
    - Otherwise: Invalid
      - Activity transaction → Named operation: Reject without creating success facts
- Named operation → MINI App or LINE: Return operation result

<a id="plan"></a>

<a id="施工順序"></a>

## Implementation sequence

<a id="操作意圖候選--plan"></a>

### Operation Intent (Candidate) · PLAN

Module split approved? (No) → Retain current state; Module split approved? (Yes) → Compare fields across both entry points; Compare fields across both entry points → Extract pure intent types and transformations; Extract pure intent types and transformations → Retain receipt encoding order and transport strings; Retain receipt encoding order and transport strings → Test the two existing operations first, then extend according to approval.

<a id="todo"></a>

<a id="待核對"></a>

## Pending verification

<a id="操作意圖候選--todo"></a>

### Operation Intent (Candidate) · TODO

- [ ] Separately verify same key and input, same key with changed location, generation changes, and historical receipts.
