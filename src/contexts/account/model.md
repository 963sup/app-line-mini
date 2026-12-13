# Account 領域模型

## 帳戶種類、聚合與身分

Account 是 User、Enterprise、Organization 三種來源模型的聯合，不是三種帳戶共同的寫入聚合。Account Directory Entry 是受授權的讀取投影，不具來源寫入權。

| Domain Module                                       | Domain Model                                     | 專屬責任與 Aggregate Boundary                                                                                                                                  |
| --------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [user](domain/user/user.ts)                         | User                                             | 平台 UID 識別自然人；本人帳戶及註冊／移除的身分生命週期。Profile、LineBinding、Gist 等仍按原有不變量各自維護，不納入一個巨型聚合。                             |
| [enterprise](domain/enterprise/enterprise.ts)       | Enterprise                                       | 每個企業 ID／version 是獨立治理根，含企業名冊、Owner、Team；企業必須由獨立 Organization 建立，不隸屬其他企業。旗下組織由其歸附事實推導，不保存第二份組織名單。 |
| [organization](domain/organization/organization.ts) | Organization、EnterpriseAffiliation              | 每個組織 ID／version 是獨立治理根，含自己的名冊、Owner、Team、可選企業歸附及獨立歸附世代。庫的基礎權限設定也是組織來源事實，由 IAM 評估。                      |
| [ownership](domain/ownership/governed-account.ts)   | GovernedAccount、GovernanceState、OwnershipFacts | Enterprise／Organization 共用治理規則及初始有效 Owner；不為 User 建立成員名冊。建立及寫入檢查種類，不能將組織專屬欄位寫入 Enterprise。                         |
| [team](domain/team/team.ts)                         | Team、Team Link、Parent Team                     | Team 歸屬其 Enterprise 或 Organization；父子關係僅適用組織。企業團隊連結引用來源 Team，不複製名冊。                                                            |

Enterprise 建立與起始 Organization 的歸附共同提交；歸附、解除與 Team Link 依既有交易及雙端資格／版本護欄。Enterprise Owner 資格不自動授予 Organization Owner 資格。User 或 Organization 可擁有 Repository／Project；其來源所有權由各目的 Context 保存，不在 Account 重複記錄。

Firestore 保留 `users/{uid}`、`accounts/{accountId}` 及既有文件形狀、識別和世代。讀取 Adapter 以現有帳戶名稱空間映射治理模型；不寫入額外 discriminator、不新增根集合、不回填。公開 Operation ID、授權事實契約及目錄投影維持原形狀。

Enterprise 與 Organization 各自是治理聚合根。以帳戶 ID、版本、成員、直接 Owner 及 Team 快照做一次決策。Team ID 在其歸屬下定位實體；parentTeamId 是同組織內的一條關係。更換父團隊須檢查祖先，移除成員同時處理 Owner 資格。Account 定義至少保留一名有效 Owner 的不變量；IAM 評估操作者資格與資格異動，兩方透過同一版本化儲存介面提交。[所有權](domain/ownership/ownership.ts) · [治理服務與條件寫入](application/services/ownership/ownership.ts) · [父團隊](domain/team/parent-team.ts) · [治理交易](../../infrastructure/persistence/account/firestore/ownership.server.ts)

LINE 身分解析以主綁定決定是否已註冊，替代識別與主 UID 不一致時停止。個人檔案刪除與 Auth 清理工作一併登記，外部身分移除失敗可接續。Core 提供 Principal 形狀，驗證 Token、簽發及刪除 Auth 使用者由技術 Adapter 執行。[身分政策](domain/identity/line-binding.ts) · [清理用例](application/commands/identity/delete-firebase-identity.ts)

## 個人資源與衍生事實

Gist 以 ID 識別，欄位內容、公開性及 revision 共同描述一版。單一帳戶的 Gist 庫是容量邊界；建立檢查 30 筆上限，編刪檢查該筆版本。建立沒有公開的請求識別，回應遺失須先查列表。Profile Status 依期限與觀看者解析。Follow 是不同 UID 的有向關係。首次 Issue 成就消費 Repository 已提交的關閉事實並保留首次結果；來源 Issue 的歷史仍歸 Repository。[Gist](domain/gist/gist.ts) · [Profile](domain/profile/status.ts) · [Follow](domain/follow/README.md) · [成就](domain/achievement/issue-achievement.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

## 模組裁定

| 模組               | 權威、角色與一致性                                                                                                                                                                                                                                                   |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ownership、team    | 共用規則作用於各個獨立的 Enterprise／Organization 治理根。直接 Owner 是名冊上的指派，Team 是有身分的實體。改父團隊檢查整條祖先鏈；成員與 Owner 的交集須在相同帳戶版本成立。Directory 組合讀取，沒有自己的名冊。                                                      |
| identity           | 綁定以已驗證身分解析 UID，登入及群組操作共用解析。個人刪除與技術清理可分次完成。保留 Account，其他登入渠道依 [來源章程](CONTEXT.md) 的身分映射與衝突條件核定。                                                                                                       |
| profile、follow    | Profile Status 是依時限及觀看者評估的值，Follow 以兩個 UID 識別一條有向關係。追蹤不授予目標資源資格。                                                                                                                                                                |
| gist               | 個人 Gist 庫承擔容量不變量，Gist 是其中有版本的實體。剩一個名額的競爭建立需在同一個庫裁決。                                                                                                                                                                          |
| achievement        | 以來源關閉事實判定是否取得個人徽章，首次取得結果屬 Account。Repository 依自己的訂閱另記 Run。                                                                                                                                                                        |
| sponsors（贊助頁） | 刊登資料屬 User／Organization，收藏集合屬登入者。[贊助頁用例](application/commands/sponsors/manage-sponsors.ts)以當前組織 Owner 資格決定刊登權；[收藏政策](domain/sponsors/sponsor-page.ts)依交易所讀的刊登狀態與收藏 ID 判定每人 100 筆上限。下架後查詢隱去舊收藏。 |

贊助頁公開 URL、描述及刊登狀態已有明確語意；外站付款沒有回寫本域的成交事實。

**企業歸附與團隊連結。** [歸附規則](domain/team/enterprise-affiliation.ts)以組織狀態與企業團隊快照裁定歸附、解除與連結。Organization 是歸附狀態的寫入根，Enterprise 是受版本防護的來源；Team Link 只保留來源識別。雙端管理權與版本護欄由用例取得，歸附與連結更新由同一寫入提交。

首次完成 Issue 成就是 Account 依已提交的 Repository 關閉事實授予。授予時以同一交易查核該操作者仍有 Profile，延遲的消費在 Profile 移除後不寫入徽章。Repository 的庫內 Workflow Run 各自保存來源執行結果。[成就](domain/achievement/issue-achievement.ts)

User、Enterprise、Organization 與 Team 的群組設定沿用 Account 的識別與歸屬事實；Bootstrap 將有效治理資料提供給 IAM。 [群組綁定契約](../../../docs/design/line-group-interaction.md)
