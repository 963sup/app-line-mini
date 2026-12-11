# Account 領域模型

## 帳戶治理與身分

Account 的組織或企業帳戶是治理聚合根。以帳戶 ID、版本、成員、直接 Owner 及 Team 快照做一次決策。Team ID 在其歸屬下定位實體；parentTeamId 是同組織內的一條關係。更換父團隊須檢查祖先，移除成員同時處理 Owner 資格。Account 定義至少保留一名有效 Owner 的不變量；IAM 評估操作者資格與資格異動，兩方透過同一版本化儲存介面提交。[所有權](domain/ownership/ownership.ts) · [治理服務與條件寫入](application/services/ownership/ownership.ts) · [父團隊](domain/team/parent-team.ts) · [治理交易](../../infrastructure/persistence/account/firestore/ownership.server.ts)

LINE 身分解析以主綁定決定是否已註冊，替代識別與主 UID 不一致時停止。個人檔案刪除與 Auth 清理工作一併登記，外部身分移除失敗可接續。Core 提供 Principal 形狀，驗證 Token、簽發及刪除 Auth 使用者由技術 Adapter 執行。[身分政策](domain/identity/line-binding.ts) · [清理用例](application/commands/identity/delete-firebase-identity.ts)

## 個人資源與衍生事實

Gist 以 ID 識別，欄位內容、公開性及 revision 共同描述一版。單一帳戶的 Gist 庫是容量邊界；建立檢查 30 筆上限，編刪檢查該筆版本。建立沒有公開的請求識別，回應遺失須先查列表。Profile Status 依期限與觀看者解析。Follow 是不同 UID 的有向關係。首次 Issue 成就消費 Repository 已提交的關閉事實並保留首次結果；來源 Issue 的歷史仍歸 Repository。[Gist](domain/gist/gist.ts) · [Profile](domain/profile/status.ts) · [Follow](domain/follow/README.md) · [成就](domain/achievement/issue-achievement.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

## 模組裁定

| 模組 | 權威、角色與一致性 |
| --- | --- |
| ownership、team | 同一治理根的兩組規則。直接 Owner 是名冊上的指派，Team 是有身分的實體。改父團隊檢查整條祖先鏈；成員與 Owner 的交集須在相同帳戶版本成立。Directory 組合讀取，沒有自己的名冊。 |
| identity | 綁定以已驗證身分解析 UID，登入及群組操作共用解析。個人刪除與技術清理可分次完成。保留 Account，其他登入渠道依 [0008](../../../docs/decisions/README.md#decision-0008) 決定。 |
| profile、follow | Profile Status 是依時限及觀看者評估的值，Follow 以兩個 UID 識別一條有向關係。追蹤不授予目標資源資格。 |
| gist | 個人 Gist 庫承擔容量不變量，Gist 是其中有版本的實體。剩一個名額的競爭建立需在同一個庫裁決。 |
| achievement | 以來源關閉事實判定是否取得個人徽章，首次取得結果屬 Account。Repository 依自己的訂閱另記 Run。 |
| sponsors（贊助頁） | 刊登資料屬 User／Organization，收藏集合屬登入者。[贊助頁用例](application/commands/sponsors/manage-sponsors.ts)以當前組織 Owner 資格決定刊登權；[收藏政策](domain/sponsors/sponsor-page.ts)依交易所讀的刊登狀態與收藏 ID 判定每人 100 筆上限。下架後查詢隱去舊收藏。 |

贊助頁公開 URL、描述及刊登狀態已有明確語意；外站付款沒有回寫本域的成交事實。

**企業歸附與團隊連結。** [歸附規則](domain/team/enterprise-affiliation.ts)以組織狀態與企業團隊快照裁定歸附、解除與連結。Organization 是歸附狀態的寫入根，Enterprise 是受版本防護的來源；Team Link 只保留來源識別。雙端管理權與版本護欄由用例取得，歸附與連結更新由同一寫入提交。

首次完成 Issue 成就是 Account 依已提交的 Repository 關閉事實授予。授予時以同一交易查核該操作者仍有 Profile，延遲的消費在 Profile 移除後不寫入徽章。Repository 的庫內 Workflow Run 各自保存來源執行結果。[成就](domain/achievement/issue-achievement.ts)

User、Enterprise、Organization 與 Team 的群組設定沿用 Account 的識別與歸屬事實；Bootstrap 將有效治理資料提供給 IAM。 [群組綁定契約](../../../docs/design/line-group-interaction.md)
