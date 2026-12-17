# IAM

- **MUST** Account owns accounts, rosters and group bindings. Relationship supplies pure rules. Access coordinates invitations and current eligibility. Supply current identity and eligibility to the source use case. Leave Project planning rights, Repository grants and Resource transitions with their owners. Verify withdrawal before commit and on replay. [Charter](CONTEXT.md) · [Ports](ports.md)

## Access

- **MUST** Apply the [Relationship model](model.md#語意與所有權) to current facts. Resolve write ownership and the observed Account version in IAM Application, never in Bootstrap.
- **MUST** Accept invitations and write grants in one transaction; after resend, verify an old attempt cannot accept the new invitation.
- **MUST** Use roster and Team from the same Account version for team eligibility transfers; commands retain Account version-conditional writes.

## 渠道綁定與交互

- **MUST** For binding or channel changes, check Bot, group, resource generation and actor separately and verify departure followed by replay. Shared binding checks use Owner, ownership generation, enabled state and presence. Pass evidence to [source use cases](ports.md#渠道綁定與交互) without granting resource access.
- **MUST** Establish each bindable type's source-owned eligibility, binding lifecycle and invalidation contract; reuse existing configuration transactions, operation contracts and UI only where those semantics are identical and the source capability is admitted. Account owns the current binding facts, not the bound resource's Grant or business capability. Keep provider identity and event time distinct from the source decision time; pass a consistent explicit decision time through the same attempt for lookup consumption and activation.
- **MUST NOT** List capabilities without source Operations in the matrix.

## Account changes

- **MUST** Keep account removal checks and cleanup in the [same attempt](ports.md#account-操作契約與驗收). Verify failed preparation stages no writes. The Auth worker receives only committed deletion jobs.
- **MUST NOT** Infer management rights from directory rows or materialize inherited roster entries into direct membership.

- **MUST** Check the same account's version, direct Owners and membership intersection before organizational changes; verify concurrent changes involving the last Owner.
- **MUST** Trace credential exchange changes through LINE verification and Firebase issuance; test the same person across entry points and mapping conflicts. Check the actual viewer separately for profile reads.
- **MUST** Apply Relationship's affiliation and hierarchy rules to the current source snapshots; Account owns enterprise affiliation and link writes. Enforce eligibility and versions at both ends in the source transaction.

## 個人提醒與公告已讀

- **MUST** Check the current authorized announcement version in the receipt transaction. Keep Repository Announcement and Discussion receipts distinct. [Ports](ports.md#個人提醒)
- **MUST** Evaluate source reminders against the current authorized source and UTC day in the subscription transaction. Preserve read state on same-date replay and suppress obsolete receipts after rescheduling.

## Relationship

- **MUST** Keep the ten relationship semantics in the pure relationship module. External consumers use registered IAM contracts.
- **MUST NOT** Treat membership, assignment, collaboration, affiliation, hierarchy, an invitation, or summary access as authorization to a different action or resource.
- **MUST** Evaluate effective Owner as direct assignment intersected with the current direct roster; never promote inherited membership into direct Owner.
- **MUST** Bind Account-derived access to the identity of the requested source account; reject foreign snapshots without discarding independent resource grants.
- **MUST** Evaluate Owner namespace entry separately from individual resource action eligibility; derive roles and permissions from current source facts and matching team incarnations.
- **MUST** Separate summary-only access, roles, and action permissions; re-evaluate after revocation, transfer, archival, hierarchy or affiliation changes.
- **MUST** Reject unauthorized or cyclic hierarchy edges and preserve each source's graph/version invariants; enterprise detachment clears enterprise team links.
- **MUST** Treat expired or mismatched invitation generations and attempts according to the invitation contract; source use cases retain atomic redemption and grant writes.
- **MUST NOT** Introduce storage, duplicate source facts, generic relationship CRUD, new Operation IDs, or independent writes through pure models.
- **MUST** Preserve existing source snapshots, transaction boundaries and public contracts. Verify affected callers, negative cases and replay through the owning source.
