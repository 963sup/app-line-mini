# LINE 事件的來源與主體隔離

## Purpose

LINE 事件的來源與主體隔離。避免把群組 ID 當作個人身分。

```ts
selectEvents(payload, entries) // → active subscribed events in source order with original source and actor identity
selectEvents(incompleteMatchedPayload, entries) // → entire batch rejected
```

## Scope

簽章驗證之後的事件選擇與 Batch 投影，含訊息、編輯、撤回、成員變更及個人互動。

## Laws

### LINE-EVENT-01

只將符合訂閱條件的 active 事件送往已登錄操作。群組與聊天室識別不可代替使用者。保留事件順序、來源、操作者、訊息或成員識別，缺少必要識別不可產生可執行工作。已匹配的事件缺少必要明細時整批拒絕。文字確認只能產生回覆，後續本人 Postback 才能派送操作。

## Authority

LINE-EVENT-01 依據 [來源契約](../../../src/infrastructure/integrations/line/README.md)。

## Invariants

只將符合訂閱條件的 active 事件送往已登錄操作。

## State Transitions

同一來源可依序收到訊息、編輯及撤回，各項保留原始事件 ID。待機事件與不符訂閱者不入列。

## Edge Cases

群組身分與聊天室成員異動、重複訊息與撤回。交叉檢查文字與 Postback 的事件種類、本人身分和回覆權杖。編輯訊息的明細不授予已讀能力，非數字時間不進入工作。特定文字指令優先於一般訊息訂閱，同類匹配採第一筆。

## Counterexamples

校準刻意模擬把群組 ID 當作個人身分，應由 LINE-EVENT-01 捕獲。

## Known Limitations

不執行實際 LINE 收送、驗簽、外部認證或 Inbox 持久化。

## Unresolved Design Decisions

本範圍沒有待決政策。
