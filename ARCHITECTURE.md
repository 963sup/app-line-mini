# 平台架構｜治理範圍與決策權

平台採模組化單體、Ports and Adapters 與 CQRS。共同約束以[領域地圖 RG-01 至 RG-08](src/contexts/domain-map.md#統一治理模型)為準。本頁說明如何找到決策來源。

## 目前已成立的領域邊界

| 來源                                                    | 掌握的事實與決策                           | 協作邊界                                                                         |
| ------------------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------- |
| [IAM](docs/domain/iam.model.md#scope)                   | 身分驗證、邀請核銷與有效角色               | 提供操作判斷所需的資格                                                           |
| [Organization](docs/domain/organization.model.md#scope) | 帳戶、名冊、所有權、團隊與歸附             | 提供當前版本和世代                                                               |
| [Gist](docs/domain/gist.model.md#scope)                 | 個人發表、修訂、可見性與容量               | 依帳戶識別讀取個人庫                                                             |
| [Repository](docs/domain/repository.model.md#scope)     | 庫內協作、存取管理、來源工作               | 發起作業，依資格彙整結果                                                         |
| [Project](docs/domain/project.model.md#scope)           | 跨來源工作規劃、組織與追蹤                 | 保留原始工作的來源權威                                                           |
| [Workforce](docs/domain/workforce.model.md#scope)       | 出勤、移動、班表、假別及更正               | [移交條件](src/contexts/responsibility-transfer.md#operations-and-communication) |
| [Social](docs/domain/social.model.md#scope)             | 公開資料、追蹤、贊助頁與收藏               | [移交條件](src/contexts/responsibility-transfer.md#operations-and-communication) |
| [Recognition](docs/domain/recognition.model.md#scope)   | 成就判定與首次授予                         | [移交條件](src/contexts/responsibility-transfer.md#operations-and-communication) |
| [Channel](docs/domain/channel.model.md#scope)           | 端點、配對、綁定、會話與證據               | [移交條件](src/contexts/responsibility-transfer.md#operations-and-communication) |
| [Preference](docs/domain/preference.model.md#scope)     | 私人介面語言                               | IAM 驗證本人，Organization 保管帳戶                                              |
| [Notification](docs/domain/notification.model.md#scope) | 訂閱、提醒、摘要、收件匣與已讀             | [移交條件](src/contexts/responsibility-transfer.md#operations-and-communication) |
| [Resource](docs/domain/resource.model.md#scope)         | 人力、財務、資訊、實體及無形資源的業務事實 | 各模組裁定自身合法狀態與寫入                                                     |

## 六種治理角色

以下是能力分配藍圖。可配置的規則集仍屬提案。

| 範圍   | 主要機制                   | 權責界線                               |
| ------ | -------------------------- | -------------------------------------- |
| 用戶   | 偏好、個人設定             | 個人擁有的庫仍依庫的操作契約管理       |
| 企業   | 跨組織政策                 | 企業關聯本身不授予組織資料管理權       |
| 組織   | 預設設定、適用於多庫的要求 | 以明確的歸屬與目標條件選庫             |
| 團隊   | 成員、角色、授權、指派     | 可連結多庫，避免將團隊排列成政策優先序 |
| 儲存庫 | 設定、存取管理、作業規則集 | 管理協作流程，資源核定由來源裁決       |
| 資源   | 領域政策、不變量、生命週期 | 維持業務紀錄與合法轉移                 |

## 依賴方向

入口將請求轉成具名操作。來源 Application 透過公開契約取得所需資格與事實，Domain 判斷業務條件，持久化 Adapter 保護提交的一致性。查詢按當前資格限制揭露。任何跨域引用都保留來源身分。

例如，團隊可在兩個庫擁有不同角色。操作庫甲時只解析庫甲有效的授權。即使庫甲允許送出出勤紀錄，仍由 Human 判定紀錄狀態，Financial 決定其支援的財務結果。

## GitHub 語意與產品調整

參照 GitHub Enterprise Cloud 的[企業政策](https://docs.github.com/en/enterprise-cloud@latest/admin/concepts/security-and-compliance/enterprise-policies)、[組織團隊](https://docs.github.com/en/organizations/organizing-members-into-teams/about-teams)與[規則集](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/about-rulesets)。保留治理範圍、授權關係與規則疊加的區別。將分支保護概念延伸至業務審批屬[平台設計提案](SPEC.md#治理設計)，不引入程式碼專用流程。
