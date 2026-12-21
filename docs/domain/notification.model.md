# 訂閱、提醒與收件匣 · 領域模型

依來源事件、訂閱和可見性決定收件人。派送結果與已讀狀態各自記錄。

[模組清冊](README.md) · [領域模型](notification.model.md) · [不變量](notification.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="scope"></a>

## 責任與邊界

維護訂閱、提醒、收件匣、已讀及摘要時窗。來源授權由各來源重查，Channel 提供有效端點。

<a id="language"></a>

## 業務用語

Subscription、Reminder、Inbox、Daily Digest、Read Receipt

<a id="model"></a>

## 模型與生命週期

依來源識別、版本及當前資格決定可見性。不得因 Watch 取得讀取權。取消或失去資格即停止後續提醒。確認明細與摘要訂閱共用原會話版本。

驗證情境包括取消後重送、過期排程、版本衝突、撤權、遺失回執及重複標記。

#### 個人期限提醒

來源期限訂閱由收件者與具名來源識別定位，固定來源歸屬世代／建立識別。Reminder delivery 是應用內收件的日期與已讀憑據，不是來源期限副本；重新安排日期即隱藏舊憑據。取消及來源失效使後續派送停止；重送不重設已讀。

[期限判定](../../src/contexts/communication/domain/notification-reminder-source-reminder.entity.ts)以未結 Milestone 或活躍 Project Item 的 Date Field 為準。UTC 零時起到期，逾期仍符合，無效日期不觸發。有效訂閱下次檢查為嚴格晚於本次評估的下一個 UTC 零時。

### 私訊目的地

[訂閱決策](../../src/contexts/communication/domain/notification-subscription-private-delivery.policy.ts)依帳戶的觀測時間排序。較新的選擇取代舊值，同時刻只容許完全相同的重送。使用連結端點的選擇必須晚於該次連結，由 Channel 的有效連結供應世代。停用、失聯或換代後不可沿用。IAM 仍核對主綁定、替代入口及本人，並保管原有 lineIdentities 文件。共同交易只在接受新值時更新 privatePush。派送前還須由來源重驗內容資格。

<a id="domain-daily-digest-cases"></a>

## Notification / daily-digest · Daily digest

Direct references: [prepare-conversation-operation.ts](../../src/contexts/communication/application/channel-prepare-conversation-operation.command.ts), [scheduled-digest.ts](../../src/contexts/communication/application/channel-scheduled-digest.command.ts).

- Policy holder → Digest policy: Subscribe at UTC 03:00, policy effective beyond the next day's window
- Digest policy → Scheduler: First schedule is next day at UTC 03:00
- When applicable: Replay with matching settings and version one behind
  - Policy holder → Digest policy: Replay settings
  - Digest policy → Policy holder: Success, no new write
- Policy holder → Digest policy: Cancel and clear subscription
- Scheduler → Digest policy: Recheck before due time
- Digest policy → Scheduler: Stop delivery without guaranteeing retrieval of sent digests

- [ ] Check the next digest window after unsubscribing, including operation and test paths.

<a id="domain-inbox-cases"></a>

## Notification / inbox · Collaboration inbox

`receiveCollaborationEvent` handles one page at a time. Arrows show where the cursor goes after a stage is exhausted.

- Collaboration event (issue.edited or issue.assigned) → watchers: Repository-level watchers; Collaboration event (other) → direct: direct candidates, up to 20 per page; direct: direct candidates, up to 20 per page → participants: existing participants.
- participants: existing participants → subscribed: resource subscribers; subscribed: resource subscribers → watchers: Repository-level watchers; watchers: Repository-level watchers → No next-page cursor.

Participant and resource subscription stages of `*.created` pass through an empty page, avoiding counting later activity in creation events. Deduplicate recipients per page, exclude actor and explicit exclusions, reauthorize each reader, and write only changed notification threads. Assignment, mention and collaboration keep separate authorization entry points and revision streams, but share [one recipient Thread transition](../../src/contexts/communication/domain/notification-inbox-thread.aggregate.ts): mute and subscription cutoff, monotonic occurrence time, unread/done reset and saved preservation. Watch alone does not confer resource subscription. Legacy assignments keep their absent reason.

通知管理提供本人關注的儲存庫與有效的資源訂閱。標為已處理後仍可管理該通知串的訂閱。自訂篩選與預設排序、分組依登入帳戶保存在目前瀏覽器，套用時重新經過來源授權查詢。[通知中心](../../src/interfaces/app/features/notification/notification-center.view.tsx)

Verify read state of different recipients' notification threads for the same event.

- [ ] Verify read state separately for two recipients of the same notification thread, including operation and test paths.

<a id="domain-reminder-cases"></a>

## Notification / reminder · Personal deadline reminders

Direct references: [manage-source-reminder.ts](../../src/contexts/communication/application/notification-manage-source-reminder.command.ts).

- [ ] Reevaluate reminders after a source deadline changes, including operation and test paths.

<a id="domain-subscription-cases"></a>

## Notification / subscription · Repository watching

Direct references: [manage-watch.ts](../../src/contexts/communication/application/notification-manage-watch.command.ts).

Verify event windows for unwatching and watching again.

- [ ] Verify existing read state after unwatching, including operation and test paths.
