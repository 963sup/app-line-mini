# Interaction

Interaction 管理資源與 LINE 群組的綁定、能力生效時間，以及交互的資源解析與結果。從 [操作手冊](../../../docs/development/line-group-integration.md) 設定群組並操作，從 [設計及能力矩陣](../../../docs/design/line-group-interaction.md) 核對已交付範圍。開發者以 [AGENTS.md](AGENTS.md) 和 [CONTEXT.md](CONTEXT.md) 為準。

| 位置                   | 用途                                        |
| ---------------------- | ------------------------------------------- |
| `domain/binding`       | 綁定、查核憑據與生命週期。                  |
| `domain/capability`    | 能力與可用資源型別、生效判斷。              |
| [domain/conversation](domain/conversation/) | 收集政策、候選、人工決定、已確認事項與摘要訂閱。 |
| `domain/interaction`   | Intent、Result 與群組交互紀錄。             |
| `application/commands` | 綁定設定、群組交互分派、交談操作與摘要。                    |
| [application/queries](application/queries/binding/) | 管理範圍與簽到綁定資格。 |
| `application/ports`    | [交談操作輸入](application/ports/in/conversation/conversation-operation.ts)，以及綁定存取、候選抽取與摘要的出站依賴。                        |
| `contracts`            | 跨域、瀏覽器、Bootstrap、持久化及傳輸契約。 |
| `tests`                | 群組查核、能力時間、交談決策及摘要訂閱。                    |

設定 UI 透過 `POST /api/line/group-notifications` 讀寫指定資源的綁定。例：對組織儲存庫啟用「簽到簽退」後，在群組標註 Bot 並輸入「簽到」，再從儲存庫活動頁讀回。通知派送由 Notification 依來源事件與綁定決定。

擴充能力依[能力接入步驟](../../../docs/development/line-group-integration.md#註冊能力與領域操作)，以 [Emulator 與瀏覽器驗收命令](../../../docs/development/line-group-integration.md#驗收) 重放。若群組沒有回覆，查 Bot 標註、加入狀態、Webhook 簽章及服務設定；若無法綁定，核對帳戶、憑據時效及資源權限。

Tools → 提醒可為具有效收集政策的群組啟用或取消每日私訊，Tools → 待辦／提醒可結案。操作與 API 見[每日摘要](../../../docs/development/line-conversation.md#每日摘要未結事項與結案)。
