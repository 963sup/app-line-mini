# Repository 存取與 LINE 事件處理

## Purpose

保護直接授權的版本判定、事件順序與 LINE 重送分類。

```ts
changeDirectGrant(repository, staleCommand, false, true) // → no write
deliveryRetryKey([id, 'event']) // → same key on replay
linePushFailure(error, sending) // → retryable on temporary failure
selectEvents(payload, subscriptions) // → active matching postbacks in source order
```

## Scope

涵蓋個人庫直接讀寫授權、事件接納及送達重試。這些決策各自驗證，不代表已驗證跨系統交易。

## Laws

### reader

Only a current version may change reader membership. Archived repositories still permit removal. Only a change increments the version.

### delivery

Replays preserve the retry key. Only an accepted-request receipt during sending confirms a duplicate. Temporary failures remain retryable. The retry window ends one minute before the 24-hour key lifetime.

### personal-role

Only a non-owner can receive a personal write grant. A revoked role cannot be restored by an old version. An existing unrelated writer survives.

### grant-boundary

A direct grant cannot redefine ownership, skip user lookup or overflow a revision. None of these attempts writes state.

### admission

Only active postbacks become push commands, preserving source order and event IDs until inbox deduplication.

### GRANT-REMOVAL-01

Removal clears both direct access paths atomically, preserves siblings and never revokes ownership.

## Authority

- reader — Repository direct grant policy and versioned access contract
- delivery — LINE messaging delivery retry protocol
- personal-role — Personal repository role contract and optimistic version checks
- grant-boundary — DirectGrantIntent, changeDirectGrant and core resource version contract
- admission — LINE active and standby modes and selectEvents Batch contract

## Invariants

舊版本不得寫入。只有狀態改變才增加版本。相同重試保留相同識別，已接受的證據必須來自發送階段。

## State Transitions

授予、移除、使用舊版本重播，以及從事件篩選到推播命令的順序均由既有歷程驗證。

## Edge Cases

封存、擁有者、帳號不存在、安全整數上限、standby 事件與缺少收據的重複請求。

## Counterexamples

校準會模擬無效的成員資格、遺失回傳事件或缺少必要證據卻判定已接受的觀測。

## Known Limitations

- reader — One non-owner reader, no roles or inherited grants.
- delivery — HTTP classification and ordered retry keys. Excludes queue time and provider outages.
- personal-role — Personal scope, owner and one target, no inherited team rights.
- grant-boundary — Empty, active personal repository at the initial or final safe revision.
- admission — Recognized private push postbacks. Persistence tested in the emulator.

## Unresolved Design Decisions

現有五項契約沿用原始 ID。其他授權組合與外部服務故障情境仍在範圍外。
