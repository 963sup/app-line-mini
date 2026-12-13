# Notification 操作、契約與驗收

[收件匣查詢](application/queries/inbox/read-inbox.ts)按讀者逐頁解析可見來源。設定命令提交所選欄位的目標值；取消／重新訂閱之間的舊事件不能重新開啟 Thread。來源刪除時以同一 TransactionScope 交給 Notification 清理，提交失敗時一起回滾。[清理驗收](../../../tests/integration/resource-lifecycle.test.ts)

Inbox、未讀篩選與 Dashboard 使用同一讀取操作。讀取、計數及狀態異動都先以通知串的庫識別做候選查核，再由 Repository 核對來源資源實際歸屬與當前讀權。Dashboard 未讀數採用已授權的第一頁，只有存在續頁時才顯示下限。

| 能力與用例       | 操作者、資源、授權及狀態效果                                                                                            | 模型／用例、入口或 Port                                                                                                                                                                    | Adapter／組裝與驗收                                                                                                                                     |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 個人收件匣與狀態 | 登入收件者依 Thread ID 查閱／設定 read、saved、done、subscribed，批次操作逐筆驗當前資格。來源移除後計數及明細一起失效。 | [set-notice-state](application/commands/inbox/set-notice-state.ts) · [契約](contracts/operations/inbox/set-notice-state.contract.ts)                                                       | [接線](../../bootstrap/dependencies/notification/firestore/inbox.server.ts) · [驗收](../../../tests/integration/notification-inbox.test.ts)             |
| 更新指派通知     | 消費者在來源事件投遞交易按 recipientId 更新該人的 Thread；重送不能重置已讀或重開舊版。                                  | [thread](domain/inbox/thread.ts) · [契約](contracts/persistence.ts)                                                                                                                        | [接線](../../infrastructure/persistence/notification/firestore/thread.server.ts) · [驗收](tests/domain/inbox/thread.test.ts)                            |
| 庫訂閱           | 有當前讀權的收件者只可讀寫自己的訂閱。重送開啟沿用 since，撤銷後重新查詢。                                              | [repository-subscription](../../bootstrap/operations/notification/subscription/repository-subscription.server.ts) · [契約](contracts/operations/subscription/set-subscription.contract.ts) | [接線](../../bootstrap/dependencies/notification/firestore/repository-subscription.server.ts) · [驗收](../../../tests/integration/subscription.test.ts) |
| 派送群組通知     | 系統消費 IssueClosed。公開、未封存的組織庫還須有有效綁定、能力及在席；排入與派送各查一次。                              | [line-group-issue-closed](application/event-handlers/delivery/line-group-issue-closed.ts) · [契約](application/ports/out/delivery/group-notification-sources.ts)                           | [接線](../../bootstrap/operations/notification/line-group-delivery.server.ts) · [驗收](../../../tests/integration/line-group-notifications.test.ts)     |

[模型與一致性邊界](model.md) · [對外操作清冊](../../../docs/development/operations.md)

**派送政策驗收。** 在工作排入後、傳送前停用群組能力或換綁 Repository，舊工作應停止。個人同一來源 Issue 的 Thread 和 Watch 可按各自生命週期重讀。[群組派送](../../../tests/integration/line-group-notifications.test.ts) · [Watch](../../../tests/integration/subscription.test.ts)

**模組接線。** [收件匣接線](../../bootstrap/dependencies/notification/firestore/inbox.server.ts)先在讀寫交易核對各筆收件者及來源可見性，再使用 [Thread 規則](domain/inbox/thread.ts)計算旗標 Patch。技術 Adapter 維持現有資料格式。

群組 Issue 關閉事件的入列與重送資格由 [Notification 接線](../../bootstrap/operations/notification/line-group-delivery.server.ts)管理。Interaction 提供綁定定位、歸屬世代、啟用狀態及能力時點。確認在席使用群組識別與捕捉時間。Repository 提供關閉及當前公開、封存狀態。

[Issue 新提及](application/event-handlers/inbox/receive-issue-mention.ts) 透過 [Port](application/ports/out/inbox/issue-mention.ts) 重查每位接收者來源讀權，批次先讀後寫；Thread 效果與消費確認同筆提交。 [驗收](../../../tests/integration/issue-edit-notification.test.ts)

[協作消費](application/event-handlers/inbox/receive-collaboration.ts) 透過 [Port](application/ports/out/inbox/collaboration.ts) 分頁查取來源參與、訂閱及 Watch 候選，核對來源讀權後在同筆交易更新 Thread 與待投遞游標。[Watch 用例](application/commands/subscription/manage-watch.ts) 依政策及原有訂閱關係寫入。[交易驗收](../../../tests/integration/repository-collaboration-notifications.test.ts)

[來源期限提醒](../../bootstrap/operations/notification/subscription/source-reminder.server.ts) 提供讀取、訂閱、取消、清單及已讀；Automation 每日評估來源，Notification 在同一交易提交實際應用內派送。[契約](contracts/operations/subscription/source-reminder.contract.ts) · [驗收](../../../tests/integration/source-reminder.test.ts)
