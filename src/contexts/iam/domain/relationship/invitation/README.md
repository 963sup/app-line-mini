<a id="relationship--invitation--存取邀請--readme"></a>

# Relationship / Invitation · Access invitations · README

[Charter](../../../../iam/CONTEXT.md) · [Domain model](../../../../iam/model.md) · [Operations and verification](../../../../iam/ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Both preview and redemption require an invitation from a share link specifying a Repository; return `forbidden` if either condition is absent. See [named redemption](../../../../iam/model.md#邀請與核銷) for invitations to a specified UID.

- Already redeemed by the actor? (Yes) → Return existing success without granting twice; Already redeemed by the actor? (No) → Still pending and initiator eligible?; Still pending and initiator eligible? (No) → conflict.
- Still pending and initiator eligible? (Yes) → Operation; Operation (preview) → Return target and expiry without writing; Operation (redeem) → Recipient eligible?
- Recipient eligible? (No) → forbidden; Recipient eligible? (Yes) → Grant write succeeds?; Grant write succeeds? (No) → conflict.
- Grant write succeeds? (Yes) → Record recipient and accepted in the same transaction.

At expiry, invitations still `pending` are expired. Recheck initiator's current permissions, Repository ownership generation, and non-archived state. Redemption also requires a recipient account and a UID distinct from both initiator and `ownerId`. Existing success reports only redemption outcome; it cannot imply current read access.

[Redemption use case](../../../../iam/application/commands/grant/access-invitation.ts) · [Invitation command](../../../../iam/application/ports/in/grant/invitations.ts) · [Transaction Port](../../../../iam/application/ports/out/grant/invitation-transaction.ts)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Invitation redemption scenario (another person redeems an invitation specifying UID) → Reject; Invitation redemption scenario (specified recipient accepts) → Grant specified scope; Grant specified scope (replay old invitation after revocation) → Removed eligibility is not restored; Invitation redemption scenario (signed-in holder actively accepts a single-use share link) → Obtain only Repository summary read permission.

[Responsibility boundary](#architecture) · [invitation.ts](../invitation.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/access-invitations.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify replay results for already redeemed invitations, including operation and test paths.
