# Account 通用語言

平台 UID 識別已登記使用者；LINE subject 要連同已驗證的 Provider／Channel 語境解析。「選取帳戶」改變導覽範圍，「移轉 Owner」改變帳戶直接指派。Gist revision 定位可修改的內容版次。公開 Gist 的受眾為已登入者。

**Account（帳戶）**：User、Enterprise、Organization 的來源模型聯合，不是單一聚合。**GovernedAccount（治理帳戶）**：Enterprise 或 Organization，各有自己的名冊、直接 Owner 及版本。

**Username（公開帳號名稱）** 是平台唯一、可改的定位名稱。User 與 Organization 共用同一範圍，與顯示名稱、LINE 身分及穩定 ID 分開。**歷史名稱** 持續指向同一穩定目標，原目標可改回，其他目標不得接手。

**User（使用者）**：以平台 UID 識別的自然人，有個人資料及身分生命週期，不具有組織名冊。**Enterprise（企業）**：獨立治理根；旗下組織由組織端歸附推導。**Organization（組織）**：獨立治理根，可選擇歸附一個 Enterprise。**Account Directory Entry**：經授權的帳戶目錄投影，不是可寫入的領域根。

平台帳號：以平台使用者 ID 識別。私人摘要包含 ID 與建立時間。公開 Profile 是登入者可見的 ID 與顯示名稱；Follow 由追蹤者與被追蹤者的有向配對唯一識別。

帳戶選擇：Mini App 導覽選定的 User、Enterprise 或 Organization 帳戶。Team 選擇須符合該帳戶的可進入範圍。資源的 Owner 由 Repository 或 Project 的來源事實決定。

所有權、團隊與追蹤的實作語意及來源規則見[業務模組](domain/team/parent-team.ts)與[章程](CONTEXT.md)。

直接 Owner 是同一帳戶的直接 Owner 指派。有效 Owner 同時具備該帳戶成員資格。移轉將操作者的直接指派交給既有成員，其他 Owner 的指派保留。[狀態轉換](domain/ownership/ownership.ts) · [領域驗收](tests/domain/ownership/direct-owners.test.ts)

Repository Owner 是 ownerId 指向的使用者或組織。組織 Owner 是對該帳戶具有有效 Owner 身分的人。兩者透過 Account 所有權事實對應。

**贊助頁刊登者**可以是使用者或組織；**收藏者**以自己的 UID 保存目標帳戶 ID。下架會停止目錄和收藏清單的顯示。收藏、Follow 與 Gist 的公開各有自己的讀取規則。

**企業歸附（Enterprise Affiliation）**是組織接受一個 Enterprise 的治理關係；**團隊連結（Team Link）**是該組織對歸附 Enterprise 的特定團隊引用。解除歸附時清除連結，來源 Team 的身分與名冊由原帳戶維護。

**Interface Locale**：本人明確保存的私人呈現偏好；非身分、權限或公開 Profile 事實。未設定不推測、不回填。

## 渠道綁定與交互

綁定 revision 識別一版渠道設定，Webhook 事件識別用來去重交互。政策、來源及審核版次由[對話模組](../content/language.md#群聊與證據)定義。

| 詞彙               | 意義                                                                       |
| ------------------ | -------------------------------------------------------------------------- |
| Resource Scope     | 資源類型與穩定 ID 的組合。                                                 |
| Group Binding      | LINE 群組與資源的關係，涵蓋啟用狀態、能力生效時間及版本。                  |
| Capability         | 介面對指定資源型別可提供的操作或通知能力。                                 |
| 群組查核憑據       | 已驗簽群組事件所建立、供同一帳戶一次使用的限時證明。                       |

Conversation Scope 是聊天來源，Interaction Surface 是呈現介面，Interaction Trigger 是觸發動作，Transport Adapter 是協定邊界。業務能力與資源範圍依來源操作定義。`check-in-out` 是簽到簽退渠道能力；`check-in`、`check-out` 是具名意圖，正式場次及位置由 Repository Activity 決定。

「啟用群組」指配對狀態，「啟用能力」指該配對的特定能力生效。操作者的來源權限在執行時另行核對。按鈕與指令見[使用者操作](../../../docs/development/line-group-integration.md#使用者操作)。

**綁定作用域**以資源的現行 Owner 和歸屬世代查核綁定。**在席綁定**同時處於啟用狀態且 Bot 仍在群內。

資源世代指同一來源 ID 的一次存在期間；Binding revision 辨識一次配對生命週期。 [群組綁定設計](../../../docs/design/line-group-interaction.md)

## 來源期限

**來源期限**是 Repository 或 Project 維護的日期。收件匣以 UTC 曆日判斷是否到期，管理接收者、訂閱、派送及已讀狀態。通知完成不等於來源工作完成。
