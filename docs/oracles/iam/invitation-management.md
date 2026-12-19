# IAM invitation management

## Purpose
Verify the transaction requests made before invitation redemption.

## Scope
Send, create-link and revoke with synthetic authority and recipient records.

## Laws
### IAM-MGT-01
Only an authorized, valid transition records a receipt and publishes its access changes.
Matching retries have no effects. No management action grants access.

## Authority
[IAM model](../../../src/contexts/governance/iam/model.md) and the existing
[command contract](../../../src/contexts/governance/iam/application/commands/grant/access-invitation.ts).
The table characterizes current behavior without adding policy.

## Invariants
A retry cannot replace another target or role. Never persist an undefined role field.

## State Transitions
Creation records pending or failed. Revocation changes pending to revoked.

## Edge Cases
Archived repositories, stale attempts, absent users and expired links.

## Counterexamples
A duplicate write on replay or a notification to an unregistered recipient violates the trace.

## Known Limitations
Checks requested effects, not durable commits or concurrent execution.

## Unresolved Design Decisions
No claim about future retry policies.
