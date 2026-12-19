# 共同詞彙｜治理與協作

[Decision identity, authority and evidence](docs/architecture/adr/0006-semantic-evidence.md)

本表供跨領域討論。來源專有用語由 [IAM](src/contexts/governance/iam/language.md)、[Organization](src/contexts/governance/organization/language.md)、[Gist](src/contexts/collaboration/gist/language.md)、[Repository](src/contexts/collaboration/repository/language.md)、[Project](src/contexts/collaboration/project/language.md)、[Workforce](src/contexts/operations/workforce/language.md)、[Social](src/contexts/engagement/social/language.md)、[Recognition](src/contexts/engagement/recognition/language.md)、[Channel](src/contexts/communication/channel/language.md)、[Notification](src/contexts/communication/notification/language.md) 與 [Resource](src/contexts/operations/resource/language.md) 維護。詞彙出現在此處不代表已建立同名程式型別。

## 主體與關係

| 詞彙                            | 在平台中的含義                                               |
| ------------------------------- | ------------------------------------------------------------ |
| User 用戶                       | 具有平台身分的個人。Actor 指這次操作中經確認的行動者         |
| Enterprise 企業                 | 跨組織治理主體，其適用範圍取決於明確關係                     |
| Organization 組織               | 管理名冊、協作與資源的主體，可擁有儲存庫                     |
| Team 團隊                       | 隸屬企業或組織的協作群組，可接受指派或授權                   |
| Repository 儲存庫               | 有明確歸屬的作業與協作範圍                                   |
| Resource 資源                   | 廣義指操作標的。專指 Resource Context 時涵蓋人力、財務等投入 |
| Owner 擁有者                    | 依來源區分資源歸屬與具直接治理資格者                         |
| Membership 成員關係             | 個人與名冊的有效關係                                         |
| Assignment 指派                 | 指定工作或責任，存取資格另行判斷                             |
| Grant 授權關係                  | 在指定範圍授予主體角色或能力的紀錄                           |
| Account 帳戶                    | User、Organization、Enterprise 的共同分類                    |
| Collaborator 協作者             | 具有有效儲存庫協作授權的使用者                               |
| Outside Collaborator 外部協作者 | 非組織成員，但具有該組織儲存庫直接協作授權的使用者           |
| Member 成員                     | 具有指定名冊有效成員資格的使用者                             |
| Invitation 邀請                 | 建立成員資格或協作授權的待接受意圖                           |
| Ownership 所有權                | 資源歸屬及直接治理資格的關係                                 |
| Parent Team 父團隊              | 團隊階層中的直接上層團隊                                     |
| Child Team 子團隊               | 團隊階層中的直接下層團隊                                     |
| Team Maintainer 團隊管理者      | 具有指定團隊管理權限的成員（模型待調整）                     |

## 操作與約束

| 詞彙                   | 判斷問題                           | 例子                 |
| ---------------------- | ---------------------------------- | -------------------- |
| Action 操作            | 要對哪個標的做什麼？               | 調整基本權限         |
| Role 角色              | 以哪組職責參與？                   | 庫管理者             |
| Permission 權限        | 具備哪項能力？                     | 管理庫存取           |
| Authorization 授權判斷 | 此時能否對此標的執行操作？         | 重新確認有效資格     |
| Preference 偏好        | 個人希望如何使用？                 | 顯示語言             |
| Setting 設定           | 功能使用哪個值？                   | 通知時間             |
| Default 預設值         | 未指定時採用什麼？                 | 新庫初始設定         |
| Policy 治理政策        | 哪個範圍可決定或限制什麼？         | 是否允許下層調整     |
| Ruleset 規則集         | 哪些條件下共同套用哪些要求？       | 指定庫的審核要求     |
| Rule 規則              | 要滿足哪一項條件？                 | 至少兩位審核者       |
| Bypass 例外            | 誰能在何時略過哪項可豁免要求？     | 限時略過指定流程     |
| Domain Policy 領域政策 | 業務如何從事實作出判定？           | 判定休息區間         |
| Invariant 不變量       | 所有合法狀態都要維持什麼？         | 同一給付不重複成立   |
| State 狀態             | 當前業務事實為何，成功後如何改變？ | Issue 由開啟轉為關閉 |
| Event 事件             | 實際成立了什麼業務事實？           | Issue 已關閉         |

規則集、例外與跨庫合併的提案範圍見 [DESIGN](DESIGN.md)。

## Strategic boundary vocabulary

Business Domain (L1) names the product outcome. Subdomain (L2) names a business problem. Bounded Context (L3) defines local language and authority. Domain Module (L4) groups decisions that change together. Domain Model (L5) describes behavior, identity or value. A generation separates incarnations. A revision protects concurrent changes within one lifetime. A grant supplies scoped authority. Membership describes affiliation. A binding associates an endpoint. A subscription expresses delivery intent. None implies the others.

## Platform · 平台

具獨立決策的產品使用政策。Preference 是本人保存的使用選擇。裝置觀察、公開身分、通知資格與工作時區各有來源。詳見 [ADR-0007](docs/architecture/adr/0007-platform.md)。

## Verification obligation

A scoped claim about the behavior an actor must be able to rely on, including refusals and preserved state. The [review assignment](docs/architecture/adr/0008-verification-obligations.md) identifies who checks it. Current and Pending classify evidence sources. Neither measures completeness.

## Business decision and fact

A business decision determines an outcome for an actor and target given a defined scope and facts. A business fact is an observation with an authoritative origin and applicable time. An invariant constrains legal states or outcomes. A reviewer, execution adapter and storage custodian can all differ from the decision authority. See [the trace contract](docs/architecture/adr/0009-decision-trace.md).
