# IAM 邀請的建立、期限與來源資格

## Purpose

保護邀請查詢與核銷共用的判定，避免過期邀請仍顯示為待處理，或舊世代的來源被誤認為有效。

## Scope

驗證具名邀請的建立、依時間讀取狀態與檢查來源資格。期限和來源資格各自判斷。

## Laws

### IAM-INV-01

對每一筆新邀請，從建立起七個完整日內為 pending，達截止毫秒即為 expired。accepted、revoked、failed、expired 均維持原狀。

### IAM-INV-02

對每一筆邀請，僅當來源存在、未封存，且目前世代與發出時一致，來源資格才成立。

### IAM-INV-03

每次建立具名邀請時，帳戶及選填的庫、收件人、發起者、attempt 與世代均須保留，createdAt 與 updatedAt 都等於建立時間。

## Authority

- IAM-INV-01 依據 [IAM 邀請契約](../../../src/contexts/governance/iam/CONTEXT.md) 與維護者核准的截止及終態語意。
- IAM-INV-02 依據 [IAM 交易與驗收](../../../src/contexts/governance/iam/ports.md) 與維護者核准的封存語意。
- IAM-INV-03 依據 [邀請用例](../../../src/contexts/governance/iam/application/commands/grant/access-invitation.ts) 與維護者核准的建立契約。

## Invariants

建立時保留邀請目標、身分與世代。封存或世代失配的來源無法通過資格檢查，即使仍在期限內。

## State Transitions

新邀請為 pending。到期時讀取結果轉為 expired，既有終態不再隨時間改變。

## Edge Cases

固定案例包含跨年、閏日、截止前後一毫秒、來源缺失與封存、較舊及較新世代、帳戶與單庫目標。

```text
newInvitation(..., createdAt = 100, ownerGeneration = 4) → pending, expiresAt = 604800100
invitationState(pending, 604800099) → pending
invitationState(pending, 604800100) → expired
invitationState(accepted, 604800101) → accepted
hasInvitationAuthority(invitation, { generation: 4, archived: false }) → true
hasInvitationAuthority(invitation, { generation: 3, archived: false }) → false
```

## Counterexamples

校準時刻意讓截止時仍回傳 pending、已封存來源通過，或新邀請遺失 attempt。每種錯誤都應被對應規則拒絕。這些是模擬錯誤。

## Known Limitations

時間以整數毫秒表示。來源資格通過不能單獨授權核銷。收件人、發起者、attempt、權限寫入、重送及交易原子性仍須由用例層驗證。

## Unresolved Design Decisions

這三條已核准的規則目前沒有待決條件。
