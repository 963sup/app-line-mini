# LINE 指令說明

## Purpose

使用者能在目前聊天室查閱適用指令。

```ts
privateCommandHelp(root) // → personal command help
groupCommandHelp('指令', false, capabilities) // → no group help without native mention
resolveGroupActions(query, inputs, ports) // → no actions with stale resource generation
processReply(inbox, reply, id, clock, permitted) // → no delivery when authorization has ended
canConsumeGroupLookup(false, '100', 101, 'bind') // → false
```

## Scope

私聊指令、群組事件分流及服務授權。來源資料由測試提供。

## Laws

### LINE-HELP-01

私聊「指令」回覆個人說明。群組僅在具有效權限、原生提及機器人且剩餘文字為「指令」時提供授權範圍內的說明。

### LINE-GROUP-01

群組僅「綁定」可在無權限時取得引導，其餘操作在授權前不得回覆、建立識別證明或呼叫業務服務。

### LINE-GROUP-02

有效時間、群組、在場狀態、資源世代與操作權限必須相符。出勤限指定儲存庫，對話另受政策限制。

### LINE-GROUP-03

送出前重驗群組出勤授權及憑證期限。已嘗試的投遞若無法確認，不得宣稱成功或未送達。

### LINE-GROUP-04

只接受開頭單次原生提及後的「綁定」。舊查詢證明不得換取綁定。相同或較早的事件不能重開已消耗的證明，離群使以前及同時的證明失效。

## Authority

LINE-GROUP-01、LINE-GROUP-02、LINE-GROUP-03、LINE-GROUP-04 依據群組綁定決策與 docs/design/line/SPEC.md。LINE-HELP-01 依據個人及群組指令需求與 src/contexts/communication/AGENTS.md 的入口限制。

## Invariants

同一訊息至多得到一份適用的說明，群組不顯示個人筆記操作。私訊分類按鈕只能送出對應的直接指令，註冊及個人操作交還原處理器，導覽不寫入。

## State Transitions

說明不建立業務工作，也不更改個人選群狀態。

## Edge Cases

未提及、其他聊天室及包含「指令」的完整問句。

## Counterexamples

校準以群組取得個人說明模擬錯誤分流。

## Known Limitations

不驗證 Firestore 查詢、LINE 網路交付與實際畫面。

## Unresolved Design Decisions

本範圍沒有待決政策。
