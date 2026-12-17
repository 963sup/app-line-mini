# LINE 群組事件 Adapter

[現行架構 · LINE 整合與執行環境約束](../../../../../../docs/development/architecture.md#line-整合與執行環境約束)

群組事件須先驗簽與篩選。執行環境、憑證及公開入口繼承 `../../AGENTS.md`。

- 群組事件 → group-events；群組事件 → conversation-event；group-events （查核或離群）→ IAM.Account。
- group-events （打卡）→ 群組交互交易；群組交互交易 → Account；群組交互交易 → Repository 授權與 Activity。
- 群組交互交易 → Resource Human 參與判定；conversation-event （訊息或撤回）→ Repository.Content；群組交互交易 → 收據與回覆工作。
- Content → 媒體讀取與摘要傳輸。

[身分、時間與回覆識別](../../../../../adapters/in/line/group-events.ts) · [打卡指令](../../../../../adapters/in/line/group-command.ts) · [文字回覆](group-reply.ts) · [訊息與撤回](../../../../../adapters/in/line/conversation-event.ts) · [限量下載](conversation-content.server.ts) · [摘要回覆與推送](conversation-delivery.server.ts)

- 去除首尾空白，依連續空白分詞 → 簽到或簽退？；簽到或簽退？ （否）→ 無打卡意圖；簽到或簽退？ （是）→ 目標欄位。
- 目標欄位 （省略）→ GroupCheckInIntent；目標欄位 （單一有效欄位，最多 512 UTF-16 單位）→ GroupCheckInIntent；目標欄位 （無效或多個）→ 無打卡意圖。

[群組交互](../../../../../bootstrap/operations/line-messaging/line-group-interaction.server.ts)在同一交易處理去重、綁定、授權及適用的作業寫入與回覆排程。提交後才分派產生的事件。

由 [Webhook Bootstrap](../../../../../bootstrap/operations/line-messaging/line-webhook.server.ts) 接線。Webhook 上游的 [payload 篩選](../../../../../adapters/in/line/payload.ts) 依 LINE 自己提供的 `mention.isSelf` 辨識 Bot 受標註的文字；輸入同名純文字無法取代原生標註。

先依[平台設定](../../../../../../docs/development/integrations/line/README.md)配置測試 Channel，再走[使用者操作](../../../../../../docs/development/integrations/line/group-integration.md#使用者操作)。例如，標註 Bot 後送出「簽到」與 Repository ID，應在該庫的 Activity 讀回。若未觸發，先確認標註、簽章、事件種類與 reply token，再查[群組交互紀錄](../../../../../../docs/development/integrations/line/group-integration.md#驗收)。

擴充指令時在入站 Adapter 轉換平台輸入，具體能力依[既有接入步驟](../../../../../../docs/development/integrations/line/group-integration.md#註冊能力與領域操作)接到來源操作。[Webhook](../../../../../../tests/integration/webhook.test.ts)與[群組交互](../../../../../../tests/integration/line-group-interaction.test.ts)驗證分派、去重和回覆。
