# 派送期限與 Telegram 診斷重送

## Purpose

派送期限與 Telegram 診斷重送。避免截止瞬間仍送出通知。

```ts
receiveTelegramWebhook(unverifiedRequest, ports) // → no dispatch
telegramPingResponder(reserveUpdate, sendReply) // → duplicate update cannot send twice
```

## Scope

驗證通知派送函式與 Telegram Webhook、診斷回應器間的呼叫順序及結果。

## Laws

### MSG-DISPATCH-01

延遲通知必須已保留、仍獲授權且尚未抵達有效截止時間。Telegram 私聊診斷回覆須先保留更新編號，確認遺失也不得重送，未通過來源驗證不得進入派送。保留失敗與結果不明須記錄不含供應商錯誤細節的診斷。

## Authority

MSG-DISPATCH-01 依據 [來源契約](../../../src/contexts/communication/AGENTS.md)。

## Invariants

延遲通知必須已保留、仍獲授權且尚未抵達有效截止時間。

## State Transitions

保留 → 送出 → 確認成功或結果不明 → 同更新重送。兩條路徑都只能送出一次。

## Edge Cases

期限前後與重送、回覆結果不明、保留失敗。

## Counterexamples

校準刻意模擬截止瞬間仍送出通知，應由 MSG-DISPATCH-01 捕獲。

## Known Limitations

單一機器人的合成保留紀錄，不使用 SDK 或真實通道。

## Unresolved Design Decisions

本範圍沒有待決政策。
