# Adapters

## 依誰發起操作分流

[Routes](../routes/README.md) 接收請求，[Bootstrap](../bootstrap/README.md) 注入依賴。下圖表示業務操作的目標呼叫方向。平台 SDK、原生交易及現行持久化仍由 [Infrastructure](../infrastructure/README.md) 封裝。

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Channel["LINE 或 Telegram"] --> In["in · 驗證與轉換"]
    In --> Intent["Inbound Port · 具名意圖"]
    Intent --> UseCase["來源用例"]
    UseCase --> Need["Outbound Port · 所需能力"]
    Need --> Store["out/persistence · 資料映射"]
    Need --> Provider["out/integrations · 協定轉換"]
    Need --> Delivery["out/messaging · 可靠派送"]
```

## 已接線的入口

- [Principal](in/principal.server.ts) 驗證請求來源及身分證據。[LINE 登入](in/line/login.server.ts)與[對話註冊](in/line/registration.server.ts)處理協定，IAM 決定推薦註冊、綁定與同意版本。
- [維護請求](in/maintenance.server.ts)先驗證憑證，再啟動具名工作。拒絕不取得資料庫連線。
- [本人通知](out/integrations/line-private-activity.server.ts)編解碼收據及推送內容。允許收件與重送的條件見[來源處理器](../contexts/repository/application/event-handlers/delivery/private-activity.ts)。
- [LINE 接收器](in/line/receive.server.ts) 由[組裝根](../bootstrap/operations/line-messaging/receive.server.ts)注入原始本文驗簽與工作選取。先記錄 Bot 離群，再接受工作。標註過濾適用於[群組命令](in/line/group-events.ts)，[對話來源](in/line/conversation-event.ts)取用已驗簽的原事件。IAM.Account 維護綁定事實，資源來源判定授權。
- [Issue 關閉通知](out/integrations/line-issue-closure.server.ts)將 Repository 已核准的目標轉成雙語訊息與重送識別。[派送工作](out/messaging/line-delivery.server.ts)取得租約並重驗來源，固定請求後由 [LINE 傳輸](../infrastructure/integrations/line/messaging/delivery/push.server.ts)送出，依回執更新狀態。
- [Telegram 入站](in/telegram/webhook.server.ts) 驗證密鑰及私聊身分。[回覆](out/integrations/telegram-ping.server.ts)先取得 Bot 範圍的去重收據，再送出 pong。此健康檢查不建立業務權限。

逐一遷移具名操作。先核對來源契約、正式消費者和失敗案例，再同步改接、移除舊實作並更新依賴檢查。平台 SDK 與原生交易權限不隨目錄自動轉移。
