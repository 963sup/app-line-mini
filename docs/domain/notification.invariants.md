# 訂閱、提醒與收件匣 · 不變量與驗收

驗收反例：撤回資格再重送同一事件，確認沒有重複通知或越權揭露。

[模組清冊](README.md) · [領域模型](notification.model.md) · [不變量](notification.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="rules"></a>

## 決策條件

- **MUST** 維護訂閱、提醒、收件匣、已讀及摘要時窗。來源授權由各來源重查，Channel 提供有效端點。
- **MUST NOT** 從快取、路徑或外部識別推定有效資格。
- **SHOULD** 驗證取消後重送、過期排程、版本衝突、撤權、遺失回執及重複標記。

<a id="ports"></a>

## 契約與驗收

保留 notification.* 與既有 RPC。公告已讀須與授權讀取同交易。來源 outbox 隨業務事件提交，傳輸失敗以既有收據重試。

#### 個人提醒

[來源期限提醒](../../src/contexts/communication/application/notification-manage-source-reminder.command.ts) 提供讀取、訂閱、取消、清單及已讀；Account 在同一交易重驗來源資格、判斷 UTC 期限並提交應用內收據。[契約](../../src/contexts/communication/contracts/notification-reminder-source-reminder.contract.ts)

[公告已讀](../../src/contexts/communication/application/notification-mark-announcement-read.command.ts)在來源讀取的交易內核對當前版本後記錄。Discussion 同時比對歸屬世代。沿用 [既有收據鍵](../../src/contexts/communication/adapters/outbound/persistence/notification/firestore/notification-announcement-read.server.ts)，Content 公告與 Discussion 公告按種類隔離。`notificationThreads` 由 Notification Adapter 維護；來源 Context 提供同一交易中的授權與版次事實。

## Notification 驗收限制

- **MUST** 依來源識別、版本及當前資格決定可見性。不得因 Watch 取得讀取權。取消或失去資格即停止後續提醒。確認明細與摘要訂閱共用原會話版本。
- **MUST NOT** 在 Domain 直接查詢資料庫、系統時鐘或傳輸服務。
- **SHOULD** 對照[模型](notification.model.md#model)驗證取消後重送、過期排程、版本衝突、撤權、遺失回執及重複標記。

## Daily digest

- **MUST** Check the next digest window after unsubscribing.

## Collaboration inbox

- **MUST** Verify read state separately for two recipients of the same notification thread.

## Personal deadline reminders

- **MUST** Reevaluate reminders after a source deadline changes.

## Repository watching

- **MUST** Verify existing read state after unwatching.
