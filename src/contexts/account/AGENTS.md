# Account

- **MUST** Check the same account's version, direct Owners and membership intersection before organizational changes; verify concurrent changes involving the last Owner.
- **MUST** Trace credential exchange changes through LINE verification and Firebase issuance; test the same person across entry points and mapping conflicts. Check the actual viewer separately for profile reads.
- **MUST** Keep enterprise affiliation and links in Account's Team model; enforce current eligibility at both ends and source versions. Remove an organization's enterprise team links when disaffiliating it. [Model](model.md) · [Ports](ports.md)

## 渠道綁定與交互

- **MUST** Check Bot, group, resource generation and actor separately when changing binding or channel interactions; verify departure followed by replay.
- **MUST** Use Owner, ownership generation, enabled state and presence for shared binding checks. Provide binding evidence to [source use cases](ports.md#渠道綁定與交互) without granting resource access.
- **MUST** Establish each bindable type's source-owned eligibility, binding lifecycle and invalidation contract; reuse existing configuration transactions, operation contracts and UI only where those semantics are identical and the source capability is admitted.
- **MUST NOT** List capabilities without source Operations in the matrix.

## 個人提醒與公告已讀

- **MUST** Check the current authorized announcement version in the receipt transaction. Keep Content and Discussion receipts distinct. [Ports](ports.md#個人提醒)
- **MUST** Evaluate source reminders against the current authorized source and UTC day in the subscription transaction. Preserve read state on same-date replay and suppress obsolete receipts after rescheduling.
