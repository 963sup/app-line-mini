# Notification · ports

保留 notification.* 與既有 RPC。公告已讀須與授權讀取同交易。來源 outbox 隨業務事件提交，傳輸失敗以既有收據重試。

[操作清冊](../../../../docs/development/operations.md) · [Oracle](../../../../docs/oracles/README.md)

### 個人提醒

[來源期限提醒](../application/notification-manage-source-reminder.command.ts) 提供讀取、訂閱、取消、清單及已讀；Account 在同一交易重驗來源資格、判斷 UTC 期限並提交應用內收據。[契約](../contracts/notification-reminder-source-reminder.contract.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/source-reminder.test.ts)

[公告已讀](../application/notification-mark-announcement-read.command.ts)在來源讀取的交易內核對當前版本後記錄。Discussion 同時比對歸屬世代，[拒絕、重送與部分失敗驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/application/reminder/delivery.test.ts)。沿用 [既有收據鍵](../../../infrastructure/persistence/repository/firestore/repository-announcement-read.server.ts)，Content 公告與 Discussion 公告按種類隔離。`notificationThreads` 的實體集合由 Repository Adapter 維護，Account 負責個人已讀規則。

<a id="帳戶所有權與交易"></a>
<a id="帳戶可見性"></a>
