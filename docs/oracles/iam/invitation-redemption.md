# IAM invitation redemption and replay

## Purpose

At each changeAccessInvitation call, check the response and effects requested from the transaction.

```ts
changeAccessInvitation('bob', accept, replaced, now, ports) // → conflict for an old attempt
changeAccessInvitation('bob', redeem, archivedLink, now, ports) // → conflict and failed
changeAccessInvitation('bob', redeem, acceptedByBob, now, ports) // → ok without another grant
changeAccessInvitation('eve', redeem, acceptedByBob, now, ports) // → conflict
```

## Scope

Named repository and account invitations, single-use repository links and previews.
A receipt proves who redeemed a link. It cannot establish current access.

## Laws

### IAM-RED-01

Only the named recipient with the current attempt can accept a pending named invitation.

### IAM-RED-02

Every pending redemption rejects expiry, missing authority, archival or changed generation. An observed archive or generation mismatch on redemption permanently fails the invitation.

### IAM-RED-03

Every unexpired pending link survives temporary loss of authority and rechecks eligibility before any subsequent grant.

### IAM-RED-04

Every accepted invitation returns existing success only to the original redeemer with the same issuance. No replay restores access.

### IAM-RED-05

Every failed grant leaves acceptance and notifications unwritten.

### IAM-RED-06

Every link preview is read-only and reports the target and expiry only when eligible or the existing receipt to its redeemer.

### IAM-RED-07

Every valid redemption or preview returns without throwing for supported transaction responses.

## Authority

[Named redemption](../../../src/contexts/governance/iam/model.md#邀請與核銷) governs 01, 04, 05 and 07.
[Source eligibility](../../../src/contexts/governance/iam/CONTEXT.md) and the [link contract](../../../src/contexts/governance/iam/domain/invitation/decisions/README.md) govern 02–04 and 06.
Decision by 963sup (GitHub 963sup), 2026-12-18. Temporary loss permits retry on the same generation. Observed archival and changed generation are terminal on redemption.

## Invariants

No second grant even after access removal. A grant targets the intended recipient and current version.
Each transition records its time and a failed eligibility check records authority-or-target-changed.
A failed source check consumes a named invitation. Link previews never consume an invitation.

## State Transitions

The model keeps the issuance, recipient and persisted phase. Expiry is derived at each call.
An eligible pending redemption becomes accepted on grant success. Grant refusal permits retry.
An archived link fails even if the repository later reopens. A missing inviter permission alone leaves a link pending.

## Edge Cases

Enumerate the deadline and adjacent milliseconds, replaced attempts, missing accounts,
revocation, transfer, reopening, conflicting grants and retries by different callers.

## Counterexamples

Accepting after reopening, granting twice, publishing a rejected grant or writing during preview breaks the contract.

## Known Limitations

Synthetic ports expose requested writes, not database commits, contention or notification delivery.
The snapshots model one issuance at a time. Issuing and revoking are separate commands.
An archive never observed during redemption is outside the available snapshot.

## Unresolved Design Decisions

No additional rule for exceptional provider failures or for invalid external command payloads.
