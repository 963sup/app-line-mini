# Account 領域模型

## 帳戶種類、聚合與身分

Account 名冊允許的具名意圖 （加入成員）→ Account 查核目標 User，IAM 判定操作者為有效 Owner；Account 名冊允許的具名意圖 （移除成員）→ 同步撤銷直接指派；Account 名冊允許的具名意圖 （單獨撤銷直接 Owner）→ 保留成員資格；Account 名冊允許的具名意圖 （授予或移轉）→ 變更直接 Owner 指派。

[名冊異動](../relationship/domain/relationship/ownership.ts)

企業團隊異動涉及多個連結組織時，交易先驗各版本可安全加一，否則團隊、組織與存取通知均不變。治理名冊與直接 Owner 皆未變仍驗權及版本，成功沿用原版、不寫入。全域目錄由 Account 維護跨 Owner 游標及讀取預算，來源只回授權列與續讀位置。

Account 是 User、Enterprise、Organization 三種來源模型的聯合，不是三種帳戶共同的寫入聚合。Account Directory Entry 是受授權的讀取投影，不具來源寫入權。

| Domain Module                                       | Domain Model                                     | 專屬責任與 Aggregate Boundary                                                                                                                                  |
| --------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [username](domain/username/username.ts)             | UsernameState、UsernameReceipt                   | 同一交易保護現名、不可移轉的名稱綁定與請求收據                                                                                                                 |
| [user](domain/user/user.ts)                         | User                                             | 平台 UID 識別自然人；本人帳戶及註冊／移除的身分生命週期。Profile、LineBinding、Gist 等仍按原有不變量各自維護，不納入一個巨型聚合。                             |
| [enterprise](domain/enterprise/enterprise.ts)       | Enterprise                                       | 每個企業 ID／version 是獨立治理根，含企業名冊、Owner、Team；企業必須由獨立 Organization 建立，不隸屬其他企業。旗下組織由其歸附事實推導，不保存第二份組織名單。 |
| [organization](domain/organization/organization.ts) | Organization、EnterpriseAffiliation              | 每個組織 ID／version 是獨立治理根，含自己的名冊、Owner、Team、可選企業歸附及獨立歸附世代。庫的基礎權限設定也是組織來源事實，由 IAM 評估。                      |
| [ownership](domain/ownership/governed-account.ts)   | GovernedAccount、GovernanceState、OwnershipFacts | Enterprise／Organization 共用治理規則及初始有效 Owner；不為 User 建立成員名冊。建立及寫入檢查種類，不能將組織專屬欄位寫入 Enterprise。                         |
| [team](../relationship/domain/relationship/team.ts)                         | Team、Team Link、Parent Team                     | Team 歸屬其 Enterprise 或 Organization；父子關係僅適用組織。企業團隊連結引用來源 Team，不複製名冊。                                                            |

組織成員頁僅編輯 `members` 直接名冊。企業團隊資格由團隊或組織連結管理。資源授權與本人目錄各依一致快照中的企業歸附、團隊連結與名冊推導[有效資格](../iam/model.md#資格計算)，不得回寫聯集。企業團隊名冊變更須同交易更新連結組織版本，使舊版命令衝突。僅透過企業團隊加入者以個人存取訊號更新目錄。
[連結與撤權交易驗收](../../../tests/integration/team-membership.test.ts) · [帳戶切換驗收](../../../tests/browser/team-switcher.spec.ts)

Enterprise 建立與起始 Organization 的歸附共同提交；歸附、解除與 Team Link 依既有交易及雙端資格／版本護欄。Enterprise Owner 資格不自動授予 Organization Owner 資格。User 或 Organization 可擁有 Repository／Project；其來源所有權由各目的 Context 保存，不在 Account 重複記錄。

Firestore 保留 `users/{uid}`、`accounts/{accountId}` 及既有文件形狀、識別和世代。讀取 Adapter 以現有帳戶名稱空間映射治理模型；不寫入額外 discriminator、不新增根集合、不回填。公開 Operation ID 維持不變。本人目錄以選填的 `viaEnterpriseTeam` 標示僅經企業團隊加入的組織。

各治理根依帳戶 ID、版本、成員、直接 Owner 與 Team 快照決策。Team ID 依歸屬定位，parentTeamId 限同組織。設置或更換父團隊時，從指定父團隊沿同一帳戶快照上溯，拒絕歸屬不符、斷鏈或循環。解除僅驗子團隊歸屬。團隊目錄、更名、刪除與新增企業團隊連結都以來源團隊的 ownerAccountId 核對歸屬。移除成員同時處理 Owner 資格。Account 要求至少一名有效 Owner，IAM 評估操作者資格及異動，雙方共用版本化儲存介面提交。[所有權](../relationship/domain/relationship/ownership.ts) · [治理服務與條件寫入](application/services/ownership/ownership.ts) · [父團隊](../relationship/domain/relationship/hierarchy.ts) · [治理交易](../../infrastructure/persistence/account/firestore/ownership.server.ts)

LINE 身分解析以主綁定決定是否已註冊，替代識別與主 UID 不一致時停止。個人檔案刪除與 Auth 清理工作一併登記，外部身分移除失敗可接續。Core 提供 Principal 形狀，驗證 Token、簽發及刪除 Auth 使用者由技術 Adapter 執行。[身分政策](domain/identity/line-binding.ts) · [清理用例](application/commands/identity/delete-firebase-identity.ts)

## Username 一致性邊界

沿用 [Core 命名規格](../../core/README.md#公開名稱與轉址規格)。`users` 或 `accounts` 的 `username` 欄位持有現名與獨立版本，缺欄位代表尚未設定、版本 0。實際改名才加一，與組織治理版本分開。每個正規化名稱只占用一個 `accountUsernames/{name}` 文件，值為固定 kind 和 ID。新增綁定只可建立，不能覆寫。讀取歷史名稱時核對目標存續、權限和現名反向綁定。刪除帳戶後保留名稱，停止解析，穩定 ID 不得重用。

`accountUsernameReceipts` 以登入者與 requestId 的穩定 tuple 雜湊為鍵，保存目標、正規化名稱、預期版本與結果版本。成功及同名確認都寫收據，同名不更新現名。完全相同的重送回傳當時結果，不回寫舊版本。後續狀態須重讀。相同請求鍵換意圖、競爭失敗或版本過期回傳 conflict。必要綁定缺失回傳 inconsistent。這些拒絕均無寫入。結果未確認時使用原鍵重送。收據及歷史綁定不設自動過期，尚無獨立事件消費者。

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

**企業歸附與團隊連結。** [歸附規則](../relationship/domain/relationship/affiliation.ts)以組織狀態與企業團隊快照裁定歸附、解除與連結。Organization 是歸附狀態的寫入根，Enterprise 是受版本防護的來源；Team Link 只保留來源識別。雙端管理權與版本護欄由用例取得，歸附與連結更新由同一寫入提交。

首次完成 Issue 成就是 Account 依已提交的 Repository 關閉事實授予。授予時以同一交易查核該操作者仍有 Profile，延遲的消費在 Profile 移除後不寫入徽章。Repository 的庫內 Workflow Run 各自保存來源執行結果。[成就](domain/achievement/issue-achievement.ts)

User、Enterprise、Organization 與 Team 的群組設定沿用 Account 的識別與歸屬事實；Bootstrap 將有效治理資料提供給 IAM。 [群組綁定契約](../../../docs/design/line/group/interaction.md)

### 既有企業認證（P0 合成驗證）

[純轉移](domain/enterprise/verification.ts)以同一企業世代的最新案件與當前資格為輸入，回傳新狀態或拒絕。企業識別與世代、受審資料版、案件 ID 分別防止資源重建、內容變動及另案後的錯用。治理 version 不能替代受審資料版。一次送件只允許一次結案，修正另案為待核定選項。核准結果只適用同世代同資料版，不增加授權。正式企業資料未增加認證欄位，開發試點另存於下列隔離集合。

### 開發頻道合成案件

`accountReviewTrials/{trial}` 以 Bot 與雙方測試身分的組合識別隔離範圍，保存固定合成企業目前的核對案件。`events/{id}` 依 Bot 與 Webhook 事件識別防重，成功時保存轉移後的快照。僅按鍵直接存取，無清單索引。核對通過不建立企業或授予服務權限。

## LINE 私聊註冊

已驗簽私聊以目的 Bot、Login Channel 與 LINE subject 隔離草稿。限 10 分鐘，交易拒絕逾時，Firestore TTL 另清理。事件時間單調推進，同毫秒不同事件不推進，須重送新訊息。

輸入「註冊」重啟並核對 Bot → 單行顯示名稱，1–50 Unicode 碼點；單行顯示名稱，1–50 Unicode 碼點 → Core Username → 提交前重驗跨入口身分；提交前重驗跨入口身分 （已占用，換名重試）→ Core Username；提交前重驗跨入口身分 （新帳戶）→ 同交易建立帳戶、LINE 綁定、唯一名稱與完成狀態；同交易建立帳戶、LINE 綁定、唯一名稱與完成狀態 → 建立 Firebase Auth 使用者。

「取消」清除草稿。有效期內重送原事件可核對 UID 後重試 Auth。舊帳戶與推薦入口沿用原契約，不自動改名。

## 綁定與交互

[Group Binding](domain/group-binding/group-binding.ts)記錄渠道群組、資源定位、歸屬世代、能力起點及修訂。[能力表](domain/group-binding/capabilities.ts)列出各種資源可啟用的動作。[能力判定](domain/group-binding/active-line-capability.ts)核對事件是否落在有效窗口。[Human](../resource/application/commands/human/group-check-in.ts)解析簽到簽退目標並記錄結果。

## 個人期限提醒

來源期限訂閱由收件者與具名來源識別定位，固定來源歸屬世代／建立識別。Reminder delivery 是應用內收件的日期與已讀憑據，不是來源期限副本；重新安排日期即隱藏舊憑據。取消及來源失效使後續派送停止；重送不重設已讀。

[期限判定](domain/reminder/source-reminder.ts)以未結 Milestone 或活躍 Project Item 的 Date Field 為準。UTC 零時起到期，逾期仍符合，無效日期不觸發。有效訂閱下次檢查為嚴格晚於本次評估的下一個 UTC 零時。[跨日測試](tests/domain/reminder/source-reminder.test.ts)
