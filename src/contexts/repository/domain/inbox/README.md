# repository / inbox · 協作收件匣 · README

[章程](../../CONTEXT.md) · [領域模型](../../model.md) · [操作與驗收](../../ports.md)

<a id="architecture"></a>

## 架構與責任

### 追查呼叫端

`receiveCollaboration` 每次處理一頁。圖中箭頭表示游標在一個階段讀完後的去向。

- 協作事件 （issue.edited 或 issue.assigned）→ watchers：庫級關注者；協作事件 （其他）→ direct：直接候選，每頁最多 20 人；direct：直接候選，每頁最多 20 人 → participants：既有參與者。
- participants：既有參與者 → subscribed：資源訂閱者；subscribed：資源訂閱者 → watchers：庫級關注者；watchers：庫級關注者 → 不再回傳下一頁游標。

`*.created` 的參與者與資源訂閱階段以空頁通過，避免將後來的活動算入建立事件。每頁按收件人去重，排除操作者與指定排除者，逐人重驗讀權後只寫入有變化的通知串。Issue 新提及另有獨立處理入口。

[個人旗標](../../application/commands/inbox/set-notice-state.ts) · [協作事件分頁](../../application/event-handlers/inbox/receive-collaboration.ts) · [Issue 新提及](../../application/event-handlers/inbox/receive-issue-mention.ts)

<a id="spec"></a>

## 驗收規格

### 驗收案例

核對同一事件在不同收件人通知串的已讀狀態。

[操作與資格](../../ports.md) · [模型](../../model.md) · [流程](../../../README.md#變更與驗收流程)

<a id="spec-對照案例"></a>

### 對照案例

同一來源事件為甲與乙分別建立通知 （只有甲標為已讀）→ 甲已讀，乙仍未讀；甲已讀，乙仍未讀 （同版本重送）→ 不重做效果；兩人狀態不變；同一來源事件為甲與乙分別建立通知 （更新事件）→ 分別核對兩位接收者的訂閱狀態。

[章程：適用對象與交付階段](../../CONTEXT.md) · [責任邊界](#architecture) · [thread.ts](thread.ts) · [相關測試](../../../../../tests/integration/notification-inbox.test.ts)

## 施工順序

## 待核對

- [ ] 同一通知串分別核對兩位收件人的已讀狀態，附操作與測試路徑。
