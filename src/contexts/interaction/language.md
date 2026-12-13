# Interaction 通用語言

綁定 revision 識別一版渠道設定，Webhook 事件識別用來去重交互。政策、來源及審核版次由 Conversation 定義。[詞彙](../conversation/language.md)

| 詞彙               | 意義                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Resource Scope     | 資源類型與穩定 ID 的組合。                                                 |
| Group Binding      | LINE 群組與資源的關係，涵蓋啟用狀態、能力生效時間及版本。                  |
| Capability         | 介面對指定資源型別可提供的操作或通知能力。                                 |
| Interaction Intent | 介面提出的能力、操作及選擇性資源定位。                                     |
| 群組查核憑據       | 已驗簽群組事件所建立、供同一帳戶一次使用的限時證明。                       |
| Interaction Result | 具名業務結果與解析出的資源，依 LINE destination 和 webhook event ID 去重。 |

Conversation Scope 是聊天來源，Interaction Surface 是呈現介面，Interaction Trigger 是觸發動作，Transport Adapter 是協定邊界。業務能力與資源範圍依來源操作定義。`check-in-out` 是簽到簽退渠道能力；`check-in`、`check-out` 是具名意圖，正式場次及位置由 Repository Activity 決定。

「啟用群組」指配對狀態，「啟用能力」指該配對的特定能力生效。操作者的來源權限在執行時另行核對。按鈕與指令見[使用者操作](../../../docs/development/line-group-integration.md#使用者操作)。

**綁定作用域**以資源的現行 Owner 和歸屬世代查核綁定。**在席綁定**同時處於啟用狀態且 Bot 仍在群內。

資源世代指同一來源 ID 的一次存在期間；Binding revision 辨識一次配對生命週期。 [群組綁定設計](../../../docs/design/line-group-interaction.md)
