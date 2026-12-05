# Repository 資源基準

[資源模型](resource-model.md)負責共用所有權、授權及跨庫關係。本頁負責 Repository 相關資源的現況判定、GitHub 對照及新增能力的驗收門檻。操作是否已交付，以功能契約、實際入口與持久化測試共同判定。

| 資源 | 戰術模型與不變量 | 實際交付與缺口 | 查證依據 |
| --- | --- | --- | --- |
| Repository | 容器有穩定 ID、唯一 User 或 Organization Owner。Owner 範圍的名稱負責辨識，路由以穩定 ID 定位。改名保留 ID；封存、移轉與刪除各自具名。Account 提供歸屬事實，IAM 評估資源權限。 | 已有列表、建立、改名、空庫刪除及讀取權管理。封存與解除封存已透過設定頁交付；[所有權移轉](../features/repository.transfer-repository.md)在同一交易撤除舊授權、公開摘要及失效的專案導覽，來源和收錄保留。刪除檢查有效標籤、里程碑及持久化來源外鍵。 | [GitHub Repository](https://docs.github.com/en/repositories/creating-and-managing-repositories/about-repositories) · [存取契約](../features/repository.manage-access.md) |
| Issue | 來源 Repository 擁有 Issue。穩定 ID 負責關係，庫內編號負責顯示與路由。狀態、原因和修訂由來源維護。Sub-issue 是有方向的關係，須阻止循環並重驗兩端授權。Repository 移轉和單一 Issue 移轉是不同操作。 | 列表、開立、指派、結案與重開已有契約及持久化。[拆解與阻擋](../features/repository.manage-issue-relations.md)支援跨庫連結、解除及可見對端定位。子議題可從原父項原子移到另一個有管理權的父項；單 Issue 移轉待交付。如果將來支援 Issue 移轉，須先定義目的庫編號、舊定位及有權查驗的關係。 | [Issue 契約](../features/repository.manage-issue.md) · [GitHub 產品移轉](https://docs.github.com/en/issues/tracking-your-work-with-issues/administering-issues/transferring-an-issue-to-another-repository) · [GitHub CLI](https://cli.github.com/manual/gh_issue_transfer) |
| Discussion | Repository 擁有討論。Category 表達討論形式；Comment 屬於 Discussion。只有適用的 Category 支援採納答案，答案必須屬同一討論。開關狀態與是否已有答案分開管理。 | 可建立一般或問答分類，發起討論、留言、採納、關閉、重開及指派同庫標籤。正式編號在 Discussion 作用域核發。[討論契約](../features/repository.manage-discussions.md) | [GitHub GraphQL Discussions](https://docs.github.com/en/graphql/guides/using-the-graphql-api-for-discussions) · [公開產品頁](https://github.com/community/community/discussions) |
| Wiki | Repository 可擁有一個 Wiki；Page 具有庫內路徑與內容版本。Page 改名及舊路徑解析須有契約。顯示、編輯依來源權限判斷。 | 頁面依庫內路徑建立、修訂、列出、直接讀取當前或舊版；並行更新須符合基底版本。[更名及路徑歷史](../features/repository.rename-wiki.md)獨立於內容版本。[修訂](../features/repository.revise-wiki.md)。Git clone、分支及提交介面不納入本產品的 Wiki 基準。 | [GitHub Wiki](https://docs.github.com/en/communities/documenting-your-project-with-wikis/about-wikis) |
| Label | Repository 擁有 Label，庫內名稱唯一，改名保留識別與既有指派。來源資源與 Label 為同庫多對多。刪除標籤只解除相關指派。 | 標籤名稱、顏色與說明已有持久化，支援庫內 Issue 指派、改名、解除及刪除。Discussion 亦可使用同庫標籤。[Label 操作](../features/repository.manage-labels.md) | [GitHub REST Labels](https://docs.github.com/en/rest/issues/labels) |
| Milestone | Repository 擁有 Milestone，使用自己的編號範圍。Issue 在同一時間最多屬一個同庫 Milestone；期限與開關狀態各自獨立。關閉 Milestone 不得代為關閉 Issue。 | 已接通建立、改期、關閉、重開、刪除與 Issue 指派。庫內編號不重用；進度統計另案。[里程碑操作](../features/repository.manage-milestones.md)。GitHub 同時支援 Pull Request，本產品目前僅對 Issue 定義關係。 | [GitHub REST Milestones](https://docs.github.com/en/rest/issues/milestones) |
| Document | Repository 擁有 Document 及其版本。證據引用是穩定 Document ID、不可變 Revision ID 和可選位置的值物件。來源權限與保留義務獨立。 | [Document 規則](../../src/contexts/repository/domain/document/AGENTS.md) 已定義，已提供純文字建立、清單、不可變版本追加與歷史讀取；Issue 與合約可引用固定的原始版本。個別文件封存尚待實作。 | 依 Repository 的識別與權限原則延伸 |
| Contract／Contract Item | Contract Context 擁有履約聚合，合約有唯一來源 Repository。Contract Item 屬於一份合約。證據及履約追溯依來源引用，Issue 結案不可代替驗收。 | [Contract 規則](../../src/contexts/contract/AGENTS.md) 已支援直接登錄已生效合約、一項或多項履約標的與固定證據版本，並可讀取清單及基準。生效修訂、部分驗收、終止與稽核尚待實作。 | 依權利義務、證據與有效驗收量推導 |
| Project／Project Item | Project 有獨立 Owner。Draft Item 自有資料，Issue 收錄保有來源 ID。Project 導覽連結與收錄各有生命周期。解除關聯只改 Project 自有資料。 | 列表、建立、改名、刪除與 Issue 收錄／解除有入口。瀏覽器驗證撤權及來源保留。欄位、視圖、Iteration 等須各自建立端到端驗收。 | [GitHub Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-items-in-your-project/adding-items-to-your-project) · [收錄契約](../features/project.manage-issue-items.md) |

## 識別與權限決策

- **MUST** 已核發編號在來源庫及資源路徑命名空間內唯一。正式 Discussion 在庫內獨立核發，與 Issue 依資源路徑區分。
- **MUST NOT** 重用已核發編號。

GitHub 的 Issue 與 Discussion 有各自的路徑及 GraphQL 查詢契約。

- **MUST** 依來源事實、Actor、Action 及資源關係判斷授權。提交處重檢授權，重讀投影時套用當前來源讀權。增加協作者能力前先定義操作與授權矩陣，再用角色封裝。[存取契約](../features/repository.manage-access.md)

## 持續驗收的資源反例

| 能力 | 交付前最小反例 |
| --- | --- |
| Repository 與 Issue 生命週期 | 封存不抹除可讀歷史。移轉或改名後穩定 ID 可定位。撤權與並行寫入交錯時，未授權操作無副作用。 |
| Discussion／Wiki | 非適用 Category 拒絕採納答案，跨討論留言不能成為答案。Wiki Page 改名保留可驗證的版本，未授權者不能藉舊路徑讀取原文。 |
| Label／Milestone | 拒絕跨庫指派。Label 改名保留指派，刪除只影響標籤關係。重設或移除 Milestone 只改該關係；關閉 Milestone 不改 Issue 狀態。 |
| Document／Contract | 發布新版本後舊證據可追溯。證據撤權後不揭露原文。Issue 全結案、部分驗收或生效基準缺失均不直接完成合約。 |
| Project | Project 資料與來源欄位分別更新。來源撤權後從 Project 查詢及投影均不可讀。解除收錄、刪除 Project 與解除 Repository 導覽各自驗收。 |

- **MUST** 依[通用驗收規格](resource-model-acceptance.md)，用兩個來源庫、不同 Actor、並行寫入及新的讀取交易重跑反例。交付前核對具名契約、授權、持久化和實際入口。
