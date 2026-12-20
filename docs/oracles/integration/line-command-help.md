# LINE 指令說明

## Purpose

使用者能在目前聊天室查閱適用指令。

## Scope

私聊即時文字選擇與群組提及過濾後的說明辨識。

## Laws

### LINE-HELP-01

私聊「指令」回覆個人說明。群組僅在原生提及機器人且剩餘文字為「指令」時提供群組說明。

## Authority

LINE-HELP-01 依據個人及群組指令需求與 src/contexts/communication/AGENTS.md 的入口限制。

## Invariants

同一訊息至多得到一份適用的說明，群組不顯示個人筆記操作。

## State Transitions

說明不建立業務工作，也不更改個人選群狀態。

## Edge Cases

未提及、其他聊天室及包含「指令」的完整問句。

## Counterexamples

校準以群組取得個人說明模擬錯誤分流。

## Known Limitations

不驗證 LINE 網路交付與實際畫面。

## Unresolved Design Decisions

本範圍沒有待決政策。
