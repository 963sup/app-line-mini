# 群組收集開關

## Purpose

管理員控制整群授權成員的新訊息收集。

```ts
setRecording(input, ports) // → no recording write when the actor is not a current authorized administrator
```

## Scope

已驗證群組事件與現行政策的交易決策。[群組綁定與能力設定](../integration/line-operations.md#invariants)另驗。綁定本身不授予訊息收集權。

## Laws

### GROUP-RECORD-01

只有目前有權的管理員能在有效期限內切換；保留名單、期限與既有內容。舊事件不能覆寫新狀態。

## Authority

GROUP-RECORD-01 依據管理員整群開關需求及 docs/design/line/SECURITY.md。

## Invariants

拒絕、過時與重送均不寫入。

## State Transitions

開始或停止各推進一次版本，時間相同時停止優先。

## Edge Cases

生效瞬間、到期、未來事件、缺少政策、非管理員與重送。

## Counterexamples

校準將成功寫入替換為空結果。

## Known Limitations

不驗證 LINE 網路與 Firestore 交易。

## Unresolved Design Decisions

此範圍無待決項目。
