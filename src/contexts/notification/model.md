# Notification 領域模型

## 收件者的通知串

Thread 是以接收者、Repository、來源種類與資源 ID 定位的聚合根。舊 Issue Thread ID 不變；PR 與 Discussion 使用獨立種類命名空間。指派版本、事件時間與 read、done、saved、subscribed 共同描述狀態。較新且在訂閱期內的指派重開未完成與未讀，保留收藏；舊版、相同版或早於恢復訂閱的事件沿用原狀。批次變更依當下來源和接收者逐筆驗證後一起提交。[領域轉移](domain/inbox/thread.ts) · [設定值](domain/inbox/notice-state.ts) · [收件匣交易](../../bootstrap/dependencies/notification/firestore/inbox.server.ts)

Repository Subscription 的鍵是 UID 與 Repository ID；首次關注或改變政策記錄 since，重送相同政策保留起點。政策由 [Watch](domain/subscription/repository-watch.ts) 判定，舊資料維持關閉範圍。取消 Watch 不會取消來源指派或改動另一人的 Thread。清理跨域時由 Notification Adapter 在傳入的同一交易刪除自己的資料。[Watch](../../bootstrap/dependencies/notification/firestore/repository-subscription.server.ts) · [清理](../../infrastructure/persistence/notification/firestore/cleanup.server.ts)

## 群組交付

Repository 的 IssueClosed 是已成立的事實。Notification 依[來源庫條件](domain/delivery/group-delivery.ts)、綁定版本、在席與能力生效時間挑選群組；排入工作後，執行時重驗。綁定由 Interaction 提供，LINE 回應由技術 Adapter 處理。收件匣旗標與供應商接受訊息是不同狀態。[派送政策](application/event-handlers/delivery/line-group-issue-closed.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

**服務與事件。** inbox 的 ThreadState 包含訂閱窗口及旗標值，applyAssignment 是依來源版本更新根的純轉移。delivery 的 eligibleForGroupDelivery 只判斷來源庫條件，應以「庫可供群組派送」解讀；完整資格還需綁定世代、能力及在席。保留這兩層政策，避免其他呼叫者把單一布林當作可立即推播。Watch 沿用自己的配對與交易。來源事件由 Repository 發布，LINE 接受狀態由技術 Adapter 回報。[派送條件](domain/delivery/group-delivery.ts) · [兩階段檢查](application/event-handlers/delivery/line-group-issue-closed.ts)

**旗標轉移。** [Thread 模組](domain/inbox/thread.ts)同時定義來源指派與人工旗標的轉移。從停收改成恢復才推進 cutoff，其他旗標更新保留既有訂閱窗。舊資料缺少 subscribed 時保留既有解讀。

同一收件者與 Issue 的 Thread 共用旗標；version 保留原指派游標，mentionRevision 是內容提及的獨立游標。無指派的新提及串使用 version 0。reason 表示最近已知發生時間的來源原因，同時間以接受次序決定；不同序列的有效較早事件仍可更新未讀／完成旗標，不倒退排序時間。

[協作轉移](domain/inbox/collaboration.ts) 使用來源資源的 collaborationRevision，不比較指派 version 或 mentionRevision。同一協作序列只接受較新 occurrence；直接原因優先於參與、訂閱及 Watch。resourceSubscribed 明確區別僅由 Watch 觸發的 Thread 與資源訂閱；前者不因收到通知而擴大日後資格。跨頁消費以待投遞工作游標持久化，不另建 Queue。

來源期限訂閱由收件者與具名來源識別定位，固定來源歸屬世代／建立識別。Reminder delivery 是應用內收件的日期與已讀憑據，不是來源期限副本；重新安排日期即隱藏舊憑據。取消及來源失效使後續派送停止；重送不重設已讀。
