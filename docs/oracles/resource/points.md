# 點數帳戶與重送沖銷

## Purpose

點數帳戶與重送沖銷。避免發放重送重複入帳。

```ts
initialPointsAccount(issuer, 'u') // → zero balance for issuer and holder
applyPointsDelta(account, 0) // → no valid change
changePoints('u', cmd, revokedAccess, store, now) // → no replay receipt after loss of authority
```

## Scope

帳戶轉移與單一持有人依序發放、重送、沖銷。

## Laws

### RES-PTS-01

發行者與持有人共同識別零餘額帳戶。異動不得為零、欠款或溢位，成功才推進序號。同一發放與沖銷各只入帳一次，撤權後不得沿用回執。

## Authority

RES-PTS-01 依據 [來源契約](../../../docs/domain/resource.model.md#domain-financial-points-model)。

## Invariants

發行者與持有人共同識別零餘額帳戶。

## State Transitions

從零發放後餘額增加，原交易完整沖銷後歸零，重送不新增分錄。

## Edge Cases

重送發放及回沖、最大安全餘額。

## Counterexamples

校準刻意模擬發放重送重複入帳，應由 RES-PTS-01 捕獲。

## Known Limitations

使用合成交易 Store，不驗證並行提交、委派與外部持久化。

## Unresolved Design Decisions

本範圍沒有待決政策。
