# 私訊建立確認

## Purpose

只有本人確認目前草稿才可取得建立請求。

```ts
canConfirmCreation(draft, expiredConfirmation) // → false
canConfirmCreation(draft, foreignSubjectConfirmation) // → false
```

## Scope

驗證身分、時效、版本與重新授權的確認邊界。

## Laws

### DM-CREATE-01

同一 Bot、LINE 使用者及登入主體，必須以當前確認卡在有效期內確認仍獲授權的帳戶。其他情形不得提交。

## Authority

DM-CREATE-01 依據 docs/design/line/SPEC.md 的私訊建立契約。

## Invariants

目的地、使用者、主體、請求及版本需同時相符。過期當下即失效。

## State Transitions

等待確認才允許取得執行權。提交中與完成狀態不得再次取得。

## Edge Cases

最後一毫秒、過期、舊按鈕、切換登入及權限撤銷。

## Counterexamples

校準以撤銷後仍放行為反例。

## Known Limitations

來源交易與重送另由整合測試驗證。

## Unresolved Design Decisions

本範圍沒有待決政策。
