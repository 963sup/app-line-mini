# Account

## 渠道綁定與交互

- **MUST** For binding or channel changes, check Bot, group, resource generation and actor separately and verify departure followed by replay. Shared binding checks use Owner, ownership generation, enabled state and presence. Pass evidence to [source use cases](ports.md#渠道綁定與交互) without granting resource access.
- **MUST** Establish each bindable type's source-owned eligibility, binding lifecycle and invalidation contract; reuse existing configuration transactions, operation contracts and UI only where those semantics are identical and the source capability is admitted. Account owns the current binding facts, not the bound resource's Grant or business capability. Keep provider identity and event time distinct from the source decision time; pass a consistent explicit decision time through the same attempt for lookup consumption and activation.
- **MUST NOT** List capabilities without source Operations in the matrix.

## Account changes

- **MUST** Check the same account's version, direct Owners and membership intersection before organizational changes; verify concurrent changes involving the last Owner.
- **MUST** Trace credential exchange changes through LINE verification and Firebase issuance; test the same person across entry points and mapping conflicts. Check the actual viewer separately for profile reads.
- **MUST** Apply Relationship's affiliation and hierarchy rules to the current source snapshots; Account owns enterprise affiliation and link writes. Enforce eligibility and versions at both ends in the source transaction.

## 個人提醒與公告已讀

- **MUST** Check the current authorized announcement version in the receipt transaction. Keep Content and Discussion receipts distinct. [Ports](ports.md#個人提醒)
- **MUST** Evaluate source reminders against the current authorized source and UTC day in the subscription transaction. Preserve read state on same-date replay and suppress obsolete receipts after rescheduling.
