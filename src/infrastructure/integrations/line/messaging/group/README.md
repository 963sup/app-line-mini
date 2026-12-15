# LINE 群組事件 Adapter

[現行架構 · LINE 整合與執行環境約束](../../../../../../docs/development/architecture.md#line-整合與執行環境約束)

本目錄將已驗簽、已篩選的群組事件轉為 Repository 的打卡命令與 Content 的對話輸入，並提供 LINE 回覆及群聊媒體、摘要傳輸。執行環境、憑證及公開入口規則繼承 `../../AGENTS.md`。

| 構件                                                               | 職責                                                                     |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| [group-events.ts](group-events.ts)                                 | 從群組事件擷取身分、時間、群組及回覆識別，分派查核、文字操作及離群處理。 |
| [group-command.ts](group-command.ts)                               | 將「簽到／簽退」與選用 Repository ID 轉為 GroupCheckInIntent。           |
| [group-reply.ts](group-reply.ts)                                   | 將 Repository 打卡結果轉成 LINE 文字。                                      |
| [conversation-event.ts](conversation-event.ts)                     | 轉換群聊訊息及撤回事件，供 Conversation 收集。                           |
| [conversation-content.server.ts](conversation-content.server.ts)   | 讀取 LINE 媒體內容並限制下載大小。                                       |
| [conversation-delivery.server.ts](conversation-delivery.server.ts) | 經 LINE Bot SDK 回覆摘要及接入摘要推送。                                 |

由 [Webhook Bootstrap](../../../../../bootstrap/operations/line-messaging/line-webhook.server.ts) 接線。Webhook 上游的 [payload 篩選](../webhook/payload.ts) 依 LINE 自己提供的 `mention.isSelf` 辨識 Bot 受標註的文字；輸入同名純文字無法取代原生標註。綁定由 Account 查核，能力與權限由來源 Operation 判定。

先依[平台設定](../../../../../../docs/development/line.md)配置測試 Channel，再走[使用者操作](../../../../../../docs/development/line-group-integration.md#使用者操作)。例如，標註 Bot 後送出「簽到」與 Repository ID，應在該庫的 Activity 讀回。若未觸發，先確認標註、簽章、事件種類與 reply token，再查[群組交互紀錄](../../../../../../docs/development/line-group-integration.md#驗收)。

擴充指令時在此轉換平台輸入，具體能力依[既有接入步驟](../../../../../../docs/development/line-group-integration.md#註冊能力與領域操作)接到來源操作。[Webhook](../../../../../../tests/integration/webhook.test.ts)與[群組交互](../../../../../../tests/integration/line-group-interaction.test.ts)驗證分派、去重和回覆。
