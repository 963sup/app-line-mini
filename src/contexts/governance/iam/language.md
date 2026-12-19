# IAM 通用語言

**Current · iam** — Qualify overloaded terms by the decision and its source before renaming symbols. [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)

## 核心詞義與易混淆概念

| 詞彙                | 適用語意                               |
| ------------------- | -------------------------------------- |
| Identity 身分       | 識別持續存在的主體，不以可變名稱比對。 |
| Principal 主體      | 本次請求代表誰。                       |
| Membership 成員關係 | 具有作用域及有效期的隸屬事實。         |
| Grant 授予          | 具來源與範圍的權限依據。               |
| Eligibility 資格    | 指定主體、操作、資源與時點的判定結果。 |

## 用語對照與操作語境

[Account 通用語言](#account-通用語言) · [Relationship · 通用語言](#relationship--通用語言)

發出邀請 → Attempt 識別單次發行；發出邀請 → ownerGeneration 綁定發出時資源歸屬世代；撤銷邀請 → 邀請狀態；移除成員 → 成員資格；取消單庫直接角色 → 單庫指派。

有效角色取當前合法來源的最高值。

Principal：以已驗證的 Firebase UID 識別的操作者。私人帳號讀取權要求主體與目標相同。公開 Profile 摘要要求有效的登入主體。治理帳戶的有效 Owner 須同時在該帳戶的直接成員名冊與直接 Owner 指派名單內。

成員資格、直接授權與有效權限的實作語意及來源規則見[Account 名冊](language.md)與[有效 Owner 判定](../organization/domain/ownership/ownership.ts)與[章程](CONTEXT.md)。

Repository Role 的有效值為 read、triage、write、maintain、admin。授權決策回傳有效來源及最高角色。具名摘要讀權（Summary Access）只允許查看指定儲存庫的摘要，與個人直接角色分開授予及撤回。Invitee 指指定 UID 有仍待接受且未到期的邀請。

**資格異動**是對名冊提出的命令；**授權決策**是在特定時點對某動作的評估；**邀請核銷**在確認可新增來源資格後完成一次發行。核銷與授權寫入在同一交易完成。帳戶邀請由 Account 寫入成員資格。儲存庫邀請由 Repository 依該次邀請內容寫入具名摘要讀權或個人直接角色。

**Team Membership（團隊成員資格）**是指定帳戶在籍成員在該帳戶 Team 的指派。IAM 判定可授予或撤除資格，Account 持有 Team 與成員紀錄；庫 Team Grant 還需符合 Repository 的團隊世代。

## Account 通用語言

LINE subject （連同已驗證 Provider 與 Channel 語境解析）→ 平台 UID 識別已登記使用者；選取帳戶 → 更改導覽範圍；移轉 Owner → 修改帳戶直接指派；Gist → revision 定位可修改內容版次；Gist → 公開受眾限已登入者。

**Account（帳戶）**：User、Enterprise、Organization 的來源模型聯合，不是單一聚合。**GovernedAccount（治理帳戶）**：Enterprise 或 Organization，各有自己的名冊、直接 Owner 及版本。

**Username（公開帳號名稱）** 是平台唯一、可改的定位名稱。User 與 Organization 共用同一範圍，與顯示名稱、LINE 身分及穩定 ID 分開。**歷史名稱** 持續指向同一穩定目標，原目標可改回，其他目標不得接手。

**User（使用者）**：以平台 UID 識別的自然人，有個人資料及身分生命週期，不具有組織名冊。**Enterprise（企業）**：獨立治理根；旗下組織由組織端歸附推導。**Organization（組織）**：獨立治理根，可選擇歸附一個 Enterprise。**Account Directory Entry**：經授權的帳戶目錄投影，不是可寫入的領域根。

平台帳號：以平台使用者 ID 識別。私人摘要包含 ID 與建立時間。公開 Profile 是登入者可見的 ID 與顯示名稱；Follow 由追蹤者與被追蹤者的有向配對唯一識別。

帳戶選擇：Mini App 導覽選定的 User、Enterprise 或 Organization 帳戶。Team 選擇須符合該帳戶的可進入範圍。資源的 Owner 由 Repository 或 Project 的來源事實決定。

所有權、團隊與追蹤的實作語意及來源規則見[業務模組](../organization/domain/structure/hierarchy.ts)與[章程](CONTEXT.md)。

直接 Owner 是同一帳戶的直接 Owner 指派。有效 Owner 同時具備該帳戶成員資格。移轉將操作者的直接指派交給既有成員，其他 Owner 的指派保留。[狀態轉換](../organization/domain/ownership/ownership.ts) · [領域驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/ownership/direct-owners.test.ts)

Repository Owner 是 ownerId 指向的使用者或組織。組織 Owner 是對該帳戶具有有效 Owner 身分的人。兩者透過 Account 所有權事實對應。

**贊助頁刊登者**可以是使用者或組織；**收藏者**以自己的 UID 保存目標帳戶 ID。下架會停止目錄和收藏清單的顯示。收藏、Follow 與 Gist 的公開各有自己的讀取規則。

**企業歸附（Enterprise Affiliation）**是組織接受一個 Enterprise 的治理關係；**團隊連結（Team Link）**是該組織對歸附 Enterprise 的特定團隊引用。解除歸附時清除連結，來源 Team 的身分與名冊由原帳戶維護。

**Interface Locale**：本人明確保存的私人呈現偏好；非身分、權限或公開 Profile 事實。未設定不推測、不回填。

### 渠道綁定與交互

綁定 revision 識別一版渠道設定，Webhook 事件識別用來去重交互。政策、來源及審核版次由[對話模組](../../operations/resource/language.md)定義。

| 詞彙           | 意義                                                      |
| -------------- | --------------------------------------------------------- |
| Resource Scope | 資源類型與穩定 ID 的組合。                                |
| Group Binding  | LINE 群組與資源的關係，涵蓋啟用狀態、能力生效時間及版本。 |
| Capability     | 介面對指定資源型別可提供的操作或通知能力。                |
| 群組查核憑據   | 已驗簽群組事件所建立、供同一帳戶一次使用的限時證明。      |

Conversation Scope 是聊天來源，Interaction Surface 是呈現介面，Interaction Trigger 是觸發動作，Transport Adapter 是協定邊界。業務能力與資源範圍依來源操作定義。`check-in-out` 是簽到簽退渠道能力；`check-in`、`check-out` 是具名意圖，正式場次及位置由 Repository Activity 決定。

「啟用群組」指配對狀態，「啟用能力」指該配對的特定能力生效。操作者的來源權限在執行時另行核對。按鈕與指令見[使用者操作](../../../../docs/development/integrations/line/messaging-api/chat/group/WORKFLOW.md#使用者操作)。

**綁定作用域**以資源的現行 Owner 和歸屬世代查核綁定。**在席綁定**同時處於啟用狀態且 Bot 仍在群內。

資源世代指同一來源 ID 的一次存在期間；Binding revision 辨識一次配對生命週期。 [群組綁定設計](../../../../docs/design/line/group/interaction.md)

### 來源期限

**來源期限**是 Repository 或 Project 維護的日期。收件匣以 UTC 曆日判斷是否到期，管理接收者、訂閱、派送及已讀狀態。通知完成不等於來源工作完成。

## Relationship · 通用語言

| 語意                 | 定義                                                       |
| -------------------- | ---------------------------------------------------------- |
| Membership 成員資格  | 當前名冊中的直接資格或依來源連結推導的有效資格             |
| Ownership 所有權     | 明確歸屬與直接 Owner 指派；有效 Owner 必須同時符合直接名冊 |
| Access 存取          | 帳戶、團隊與 Owner 名稱空間的進入資格                      |
| Role 角色            | 具名角色值及來源指派，不等於某個 Action 的准許             |
| Permission 權限      | 依名冊、作用域與有效世代推導角色及其來源                   |
| Affiliation 歸屬分類 | 組織的企業歸附、來源 Team 連結；不轉移所有權               |
| Invitation 邀請      | 有期限、發行 attempt 和來源世代的待核銷意圖                |
| Hierarchy 階層       | 同一組織內的團隊父子關係與授權繼承路徑                     |

關係的兩端使用既有來源識別。未建立的政策不從詞彙推導；見[模型](model.md)。
