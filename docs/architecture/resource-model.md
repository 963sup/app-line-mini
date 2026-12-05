# 資源模型設計

本文件定義 LINE MINI App 的目標模型。產品互動參照 GitHub 官方文件。交付現況依程式與[驗收證據](foundation-acceptance.md)核對。Document、Contract、Contract Item 與履約驗收是本產品的領域設計。

GitHub 的 API 與 CLI 文件是產品行為的查證來源。下文的 Repository、Issue、Project、Owner 和角色均指本系統的資源與權限。操作由本系統的 TanStack 入口、領域用例、IAM 與資料庫處理，傳輸介面依本系統的契約定義。

## 從事實推導資源

一份文件可以同時描述幾項約定，一項約定可能散在數份文件。履約標的可以需要多項工作，同一項工作也可以服務多個履約標的。工作完成後仍可能驗收不通過。這些事實各自有不同的識別、變更原因與責任人，因此需要各自維護。Repository 提供共同的歸屬與協作邊界，Project 提供獨立的規劃視圖。

| 詞彙 | 負責維護的事實 | 歸屬與識別 |
| --- | --- | --- |
| User | 個人帳戶與可驗證的操作者身分。可以擁有資源，也可按權限協作。 | 平台 User ID。LINE 帳號是登入身分的綁定。 |
| Organization | 共同治理、有效 Owner、成員、團隊與資源治理範圍。 | Organization ID。Enterprise 可治理旗下組織，Team 可獲得存取權。可擁有 Repository 與 Project 的類型為 User、Organization。 |
| Repository | 通用容器，提供命名空間、歸屬、協作者和可見性邊界。 | Repository ID 穩定。有一個 User 或 Organization 所有者。顯示路徑及名稱可變。 |
| Document | 原始內容、版本、取得來源與證據定位。可包括規格、簽署文件、變更單或驗收紀錄。 | Document 有一個 Repository 歸屬。Document Revision 是文件內的不可變版本，含版本識別與來源。 |
| Contract | 當事人、權利義務、商務條件、生效基準及合約層級履約結果。 | Contract 有一個 Repository 歸屬。簽約當事人屬於約定資料，與平台所有者及協作者是不同角色。 |
| Contract Item | 履約標的、數量、單位、金額、交付及驗收條件，以及具證據的履約結果。 | 屬於一份 Contract，在合約內具穩定 ID。金額描述需有貨幣。部分交付沿用約定單位，換算須有明示規則。 |
| Issue | 工作內容、執行狀態、指派人和工作驗證。可引用證據或合約項目，也可因獨立需求建立。 | 有一個來源 Repository。穩定 ID 用於關聯，編號在 Repository 內解析。指派代表執行責任。 |
| Sub-issue | Issue 到 Issue 的工作拆解關係。可對既有 Issue 建立或解除關係。 | 每個子 Issue 有零或一個直接父項。兩端保有各自的 Repository 和生命週期。 |
| Project | 跨 Repository 的規劃、協調與追蹤。管轄視圖、專案欄位與收錄關係。 | Project ID 穩定，有一個 User 或 Organization 所有者。來源 Issue 的狀態與指派由 Issue 維護。 |
| Project Item | 一個 Project 中對某個 Issue 的收錄，保存專案專屬欄位，例如排序與規劃狀態。 | 屬於 Project。已連結項以 `(projectId, issueId)` 唯一。現有草稿是 Project 內的規劃資料，轉為正式工作時要選定 Repository 並成功建立 Issue。 |

多個有任務關係的文件可共用一次上傳或一次辨識結果的來源。辨識出的合約或履約標的先經確認才納入有效約定。證據內容與其來源原文由 Document 維護，義務條款和允收條件由生效的 Contract 及 Contract Item 維護。

## 關係圖與基數

```mermaid
erDiagram
    RESOURCE_OWNER ||--o{ REPOSITORY : owns
    RESOURCE_OWNER ||--o{ PROJECT : owns
    REPOSITORY ||--o{ DOCUMENT : contains
    REPOSITORY ||--o{ CONTRACT : contains
    REPOSITORY ||--o{ ISSUE : contains
    DOCUMENT ||--|{ DOCUMENT_REVISION : versions
    CONTRACT ||--o{ CONTRACT_ITEM : contains
    CONTRACT }o--o{ DOCUMENT_REVISION : cites
    ISSUE }o--o{ DOCUMENT_REVISION : cites
    CONTRACT_ITEM }o--o{ ISSUE : traces
    ISSUE |o--o{ ISSUE : decomposes
    ISSUE }o--o{ ISSUE : blocks
    PROJECT }o--o{ REPOSITORY : lists_on
    PROJECT ||--o{ PROJECT_ITEM : contains
    ISSUE |o--o{ PROJECT_ITEM : referenced_by
```

`RESOURCE_OWNER` 是 User 或 Organization 的聯集。Project Item 的 Issue 一端在草稿階段為零，正式收錄時恰為一。合約在草稿階段可以先記錄原始條款，正式生效前至少要有一項可驗收的 Contract Item。

| 關係 | 基數與約束 |
| --- | --- |
| 所有權與包含 | 擁有者可有零至多個 Repository 或 Project。Repository 可含零至多個 Documents、Contracts、Issues。Contract Item 只屬於一份 Contract。這些歸屬從來源端取得，避免在下游重複保存可獨立改寫的所有者。 |
| 文件引用 | Contract ↔ Document 多對多，實際引用鎖定 `documentId + revisionId`，必要時記頁碼、段落和引用目的。Issue 也可引用版本。引用限同一 Repository，且須通過兩端授權。既有引用不會跟著最新版飄移。 |
| 履約追溯 | Contract Item ↔ Issue 多對多，每組識別最多一條有效關係。可證明哪些工作支援哪些履約標的。零條連結有效，例如尚未排程的標的或獨立 Issue。限同一 Repository，關係不搬移兩端。 |
| 工作拆解 | 父 Issue 可有零至多個子 Issue，子 Issue 至多一個直接父項。禁止自連和間接循環。重掛父項明確提交。跨庫新增或附加依下方契約。 |
| 工作依賴 | 有方向的 `blocked by / blocking`，兩端可有多條依賴，可跨庫。同一方向的同一配對唯一，拒絕自連與互相等待的循環。依賴表達前置條件並提供阻擋提示，不自行關閉、重開或改寫兩端狀態。拆解表達工作組成。 |
| Repository 頁面列出 Project | 多對多。採 GitHub 的同所有者規則。此關係是導覽入口，加入或解除都不改變 Project Item。 |
| Project 收錄 Issue | 多對多。一個 Project 可收錄多個 Repository 的 Issue，也可收錄其他所有者的 Issue。是否列在 Repository 的 Projects 頁面與此無關。收錄父項也不會自動收錄子項。 |

### Repository 邊界與關係契約

Repository 擁有來源資源的命名、協作及授權範圍。

- **MUST** 寫入關係前，在伺服器解析兩端穩定 ID 與實際 Repository，再依關係種類驗證操作者權限。
- **MUST NOT** 建立下表以外的跨庫關係。共同 Owner 或同時有兩庫讀取權時也適用。

| 操作 | 跨庫理由與契約 | 授權與解除 |
| --- | --- | --- |
| 收錄 Issue 到 Project | GitHub Projects 可跨組織收錄工作。Project Item 保存來源 Issue ID 及專案欄位，來源庫與 Owner 均可不同。配對唯一，解除只移除專案項目。 | 建立需 Project 寫入及來源 Issue 讀取。來源撤權後依現行政策隱藏內容、欄位與統計。Project 管理權仍可清理不再可見的收錄，回應不得揭露來源資料。 |
| 建立或附加跨庫 Sub-issue | GitHub 可從其他庫選取既有 Issue，也可在建立 Issue 時指定其他庫的父項。新 Issue 歸目標庫，附加既有項只寫父子邊。採 GitHub 的每父項 100 直接子項與最多 8 層巢狀上限，另以交易保護唯一父項及全圖無環。 | 兩庫至少 Triage，新建時另驗證目的庫可開 Issue。重掛保護受變更端點，解除只移除關係。 |
| 建立跨庫阻擋依賴 | GitHub 的 CLI 可用其他 Repository 的 Issue URL 指定 blocker，REST 以 Issue ID 指定對端。兩庫可分別執行前置及後續工作，解除只處理依賴邊。 | GitHub 文件的起點為 Triage。本產品以變更依賴的 Issue 具 Triage 及對端具讀取權為基準。兩端資訊按來源授權投影，拒絕自連及循環。 |
| 在 Repository 頁面列出 Project | GitHub 的導覽連結需同一 Owner。這是 Repository 與獨立 Project 的連結，與 Issue 收錄分開。 | 按兩端管理能力建立，同 Owner 條件失效時解除。顯示連結仍須讀得到 Project。 |

證據引用（Contract 或 Issue → Document Revision）及履約追溯（Contract Item ↔ Issue）仍限定同庫。這是本產品對文件與合約擴展所選的治理範圍，以固定證據版本及驗收責任。Project 收錄、Sub-issue 和依賴採各自的關係契約。

參照 [GitHub 新增 Project 項目](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-items-in-your-project/adding-items-to-your-project)、[GitHub 在 Repository 列出 Project](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/adding-your-project-to-a-repository)、[GitHub Sub-issues](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/adding-sub-issues)、[GitHub Issue dependencies](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-issue-dependencies)、[GitHub CLI Issue 編輯](https://cli.github.com/manual/gh_issue_edit) 與 [GitHub REST Issue 建立](https://docs.github.com/en/rest/issues/issues#create-an-issue)。

### 移轉 Issue

參照 GitHub，移轉是明確的來源變更命令。只允許開啟中的 Issue 在同一 Owner 名下移轉，操作者須在來源和目的 Repository 都至少具有 Moderate 權限，並禁止私有來源移入公開 Repository。提交後保留穩定 Issue ID，目的庫核發適用的顯示編號，舊定位可依目的權限重新解析。跨庫 Project 收錄、Sub-issue 與阻擋邊可保留，重新套用可見性。本產品若因移轉使庫內證據引用或履約追溯失效，會拒絕整筆移轉，直到以明確操作處理該關係。歷史驗收保留當時的證據與引用。 [GitHub 移轉 Issue](https://docs.github.com/en/issues/tracking-your-work-with-issues/administering-issues/transferring-an-issue-to-another-repository)

## 生命週期與不變量

| 資源 | 生命週期與操作規則 |
| --- | --- |
| User／Organization | 建立後可治理其資源。移除帳戶前須解除成員及治理關係、交接或處理名下資源。Organization 在有效期間至少有一位具備有效成員資格的 Owner。 |
| Repository | 建立、使用、封存或移轉，最後才進入依賴檢查與刪除。封存保留讀取和歷史。移轉須由授權雙方完成，保留 ID 與來源資源，重新判斷授權。原同所有者 Projects 頁籤連結在條件不符時解除，已收錄的 Issue 仍依來源權限判斷。 |
| Document | 建立、追加版本、封存。引用過的版本保留可驗證的內容與定位。具保留義務或仍是有效證據時，拒絕硬刪。撤銷存取和內容保留分別處理。 |
| Contract／Contract Item | 草擬、確認及生效後進入履約，依證據完成、終止或封存。已生效的條款基準保留，變更透過有生效點的修訂。項目驗收紀錄包含操作者、時間、數量與單位、判定、適用條款基準和證據版本。更正以後續紀錄保留原判定。 |
| Issue | 開立、指派、執行、驗證、關閉或重開。關閉父項時只關閉該項。子項進度可衍生。解除拆解、依賴或履約追溯時保留來源工作與已核定證據。 |
| Project | 建立、調整收錄與專案欄位、關閉或刪除。移除 Project Item 時刪除其收錄與專案欄位。刪除 Project 同時處理其草稿、管理資料及連結，保留來源 Issue 與 Repository。 |

**三種完成各有判準。** Issue 關閉必須保留原因。只有 Done 表示工作完成；Not planned 和 Duplicate 表示不同的結案理由。Contract Item 驗收需授權驗收人依條款判定實際交付及證據。Contract 完成需核對所有適用履約標的及合約層級條件，例如付款、文件或保固交接。獨立模式的 Project Status 表示該專案內的規劃狀態。同 Owner 且啟用同步、選項匹配時，Issue 維護其狀態的唯一權威資料，Project Status 投影來源狀態。父項進度、工作完成率與履約驗收進度可並列展示。

已生效的履約歷史需要穩定參照。如果驗收使用 Issue 的驗證結果，驗收紀錄要保留當時的引用與可驗證證據位置。之後的 Issue 重開、重新指派或解除關聯不會回寫既有驗收。

刪除 Repository 前須明確檢查來源 Issue、Document、Contract 與外部引用。一般刪除流程保留受約束的證據和已生效資料，或要求先完成封存與依賴處理。解除 Project 的指向或收錄屬於關聯操作。來源確實刪除後，Project 讀取移除失效項或顯示不含來源資料的通用占位，依來源揭露政策決定。 [GitHub Repository 歸屬](https://docs.github.com/en/repositories/creating-and-managing-repositories/about-repositories) · [GitHub Repository 移轉](https://docs.github.com/en/repositories/creating-and-managing-repositories/transferring-a-repository)

## 權限與協作

- **MUST** 從可信 Session 或已驗證的 LINE 身分取得操作者。IAM 依 Team、個人協作者及組織基礎權限判斷授權。切換帳戶或 Team 只改變查詢範圍。
- **MUST** 讀取 Issue、Document 或 Contract 時套用來源 Repository 和操作層級規則。履約驗收檢查獨立的驗收權。合約及證據依資源政策限制讀取範圍。
- **MUST** 讀取 Project Item 時同時檢查 Project 和來源 Issue 的讀取權。清單、搜尋、計數、通知、匯出與快取共用此政策。編輯 Project 狀態檢查 Project 寫入權。改指派或關閉來源 Issue 時呼叫 Repository 用例並驗證該操作權。
- **MUST NOT** 在來源撤權後揭露標題、摘要、專案欄位、引用證據或受限項數。
- **MUST** 依 [Project Item 規則](../../src/contexts/project/domain/project-item/AGENTS.md)同步來源狀態，獨立模式只更新 Project 欄位。保留 Issue 結案理由和合約驗收。[GitHub Issue 狀態](https://docs.github.com/en/issues/tracking-your-work-with-issues/learning-about-issues/about-issue-statuses) · [GitHub Projects 內建自動化](https://docs.github.com/en/issues/planning-and-tracking-with-projects/automating-your-project/using-the-built-in-automations)
- **MUST** 跨端寫入依[關係契約](#repository-邊界與關係契約)核對授權。引用文件時驗證引用端寫入權與版本讀取權。合約管理履約追溯時檢查來源 Issue 讀取權。解除關係檢查關係管理權。
- **MUST** Organization 頁面只列出操作者可讀資源。Team 頁面另查角色授予的資源範圍。Repository 和 Project 各自維護團隊資源授權。若資源政策允許父團隊授權繼承，驗證有效授權和撤銷。

[GitHub Repository 團隊權限](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/managing-team-access-to-an-organization-repository) · [GitHub Project 權限與團隊頁](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/managing-access-to-your-projects) · [GitHub Project 來源可見性](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/managing-visibility-of-your-projects)

## 領域邊界與一致性

| 子域與 Bounded Context | 擁有的事實與依賴 | 聚合與交易邊界 |
| --- | --- | --- |
| 帳戶治理 · Account、IAM | Account 提供使用者、組織、團隊與成員的公開契約。IAM 依帳戶與資源事實做決策。Repository 和 Project 帶自己的資源授權需求。 | 沿用帳戶版本保護成員和 Owner 的共同不變量。移除最後 Owner 的競爭寫入必須拒絕。 |
| 來源協作 · Repository | Repository 擁有容器及 Issue 執行事實，公開按權限解析 IssueRef 的查詢與命令。 | Repository 控管所有權與生命週期。Issue 可獨立更新與指派，採自己的版本。拆解及依賴需在同一一致性邊界檢查相關路徑並寫入。 |
| 文件證據 · Repository | Document 管理原文、版本和來源。向履約和 Issue 提供穩定的 DocumentRevisionRef。 | Document 獨立維護版本，不需載入整個 Repository。目前的版本、來源授權及跨域證據引用均以 Repository 為歸屬邊界。 |
| 合約履約 · Contract | Contract 對約定、履約標的及驗收負責。以公開契約引用文件證據及來源 Issue。Issue 可透過讀取視圖顯示反向追溯。 | Contract 為聚合根。Contract Item 有識別，先放在合約聚合，保護生效基準和履約完成條件。若部分驗收需要獨立寫入，再按經驗證的競爭與不變量拆分。 |
| 工作規劃 · Project | 擁有專案欄位、草稿和收錄關係。透過 Repository 公開契約解析來源或執行來源 Issue 命令。 | Project 控管所有權和欄位定義。Project Item 在其作用域內防止重複並可逐項寫入。加入項目通常只需要保證收錄交易一致。 |
| 資源發現 · Explore | 向來源查詢可讀容器與穩定定位。 | 搜尋是即時投影，沒有自有寫入聚合。 |
| 知會 · Notification | Repository 提供指派事實；接收者擁有已讀、保存、完成狀態。 | 事件與來源指派同交易；每位接收者的狀態可分開變更，提交時重驗來源。 |

`OwnerRef`、`IssueRef`、`DocumentRevisionRef`、數量與單位、Money（含貨幣）是值物件候選。Document、Issue、Contract 和 Project 識別及生命週期有獨立不變量。Contract Item 和 Project Item 有作用域內的識別，是否獨立持久化由寫入粒度與查詢需要決定。

- **MUST** 在同一次寫入原子保護配對唯一、來源歸屬、驗收上限及操作去重等適用的不變量。重送沿用同一操作識別。版本衝突時重新讀取並判斷是否提交。
- **MUST** 在並行提交時維持拆解和依賴無環，以及每個子項至多一個直接父項。重掛須在寫入時檢查相關路徑。
- **MUST** 跨 Context 透過穩定 ID 與公開契約。讀取衍生投影及執行命令時，依來源核對授權。
- **MAY** 延後更新 Project 來源或 Contract 追溯的查詢投影。
- **SHOULD** 先以現有 Project、Issue 與文件承載大範圍查詢、需求和工作拆解。出現獨立規則或生命週期時再評估新增資源類型。

## 操作體驗

1. **從 Repository 工作。** 在來源 Repository 開文件、記錄合約和 Issue。由文件引用進入合約，再沿履約追溯查看相關 Issues。Issue 頁面可回到已授權的證據、履約標的和所在 Projects。
2. **從 Issue 拆解或投放管理。** 可在來源或有權限的目的庫建立子 Issue，也可跨庫搜尋既有 Issue 並附加。加入 Project、標為 blocked、設為 Sub-issue 是三個獨立動作，各自顯示作用範圍。
3. **從 Project 規劃。** 表格、看板等視圖可跨 Repository。來源標題與指派顯示 Repository 身分。編輯專案欄位及來源欄位走各自的命令。移除時標示「從 Project 移除」。刪除來源 Issue 從來源操作進入。
4. **以 TanStack 實作接線。** Router 搜尋參數保存工作區、團隊、篩選和視圖。只有會影響查詢的欄位進入 loaderDeps 和查詢鍵。React Query 管提交與資料刷新。TanStack Start 的伺服器入口沿用 Session、輸入驗證及領域用例。不可確認的寫入保留原操作 ID，等伺服器確認後刷新受影響的畫面。

[GitHub Projects 操作模型](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects)

## 情境驗收

下列為設計驗收，需在對應功能實作後轉成用例及測試。

### 通用業務閉環

一次操作由已驗證的操作者提交，依資源與動作授權。命令驗證當前版本和關聯，交易提交後保留結果及必要的歷史證據。查詢重新依有效權限投影結果。回應遺失時以相同操作識別對帳。解除、撤權、拒絕與重試都是可驗收的結局。

完整輸入、反例、並行順序及預期寫入結果見[通用驗收規格](resource-model-acceptance.md)。

### 邊界情境

| 情境 | 必須成立 |
| --- | --- |
| 單一容器 | Repository A 的圖說 R1 和簽署文件 S1 可同時被一份合約引用。新上傳 R2 後，已生效合約仍指向 R1。文件存在不會自動產生履約義務。 |
| 多合約、多標的 | 標的 T1 分別追溯到 I1 與 I2，I2 又追溯到另一份合約的 T2。I1 可拆為獨立指派的兩個子項。更換一份合約的驗收條件不改寫共用 Issue 或另一份合約。 |
| 工作完成與驗收 | 來源 Issue 均關閉，若證據未達條款，標的維持待驗收或不通過。授權者確認交付量及有效證據後才能接受該標的。其他標的或合約級條件未完成時，合約維持履約中。 |
| 多容器與跨所有者協作 | Project P 收錄 Repository A、B 的 Issue。即使 P 只列在 A 的 Projects 頁面，B 的 Issue 仍可出現在 P。P 的另一位協作者只有 A 的權限時，只取得 A 可見的項目與統計。 |
| 遞迴及並行重掛 | A → B → C 可成立，C → A 必須拒絕。兩個請求把 C 掛到不同父項時至多一個以目前版本成功。移除 A → B 時 B → C 保留。 |
| 解除關聯／刪除 | 解除 Repository ↔ Project 連結，Project Items 不變。從 Project 移除 Issue，其來源與履約追溯保留。刪除 Project 只處理 Project 擁有的資料。受保留義務保護的證據版本仍可由授權者查驗。 |
| 權限撤銷、移轉 | Team 撤權後，沒有其他有效授權的使用者即使可進入 Project，也無法再讀取受限 Issue 或從統計推知其存在。Repository 移轉後，來源 ID 保留，原授權及同所有者的導覽連結重新驗證。 |
| 獨立工作 | 例行巡檢可直接建 Issue，沒有文件或合約項目仍可指派與關閉。 |

## 現況交叉驗證

Repository 現支援組織基礎權限 None／Read，以及同組織團隊的直接 Read 授權。既有組織沿用 Read；企業團隊與父團隊繼承仍待各自的授權契約。 [管理存取](../features/repository.manage-access.md)

Issue 的持久化、Project 收錄、同 Owner 導覽、Document Revision 與合約證據均有獨立契約。各項的正式入口、持久化與驗收範圍見[全庫基礎驗收矩陣](foundation-acceptance.md)。

設計驗證使用 Graphify 查詢定位、Repomix 與原始碼確認，以及 GitHub 官方文件核對。圖譜提供結構證據，正式功能的行為以用例與測試為準。

## 實作約束的位置

| 修改的資源或規則 | 適用的目錄規則 |
| --- | --- |
| User、Organization、Team 的歸屬與治理 | [Account AGENTS.md](../../src/contexts/account/AGENTS.md) · [IAM AGENTS.md](../../src/contexts/iam/AGENTS.md) |
| Repository、Issue、Sub-issue、文件版本 | [Repository AGENTS.md](../../src/contexts/repository/AGENTS.md) · [Issue AGENTS.md](../../src/contexts/repository/domain/issue/AGENTS.md) · [Document AGENTS.md](../../src/contexts/repository/domain/document/AGENTS.md) |
| Contract 與 Contract Item | [Contract AGENTS.md](../../src/contexts/contract/AGENTS.md) · [Contract Item AGENTS.md](../../src/contexts/contract/domain/contract-item/AGENTS.md) |
| Project、Repository 導覽連結與 Issue 收錄 | [Project AGENTS.md](../../src/contexts/project/AGENTS.md) · [Project Item AGENTS.md](../../src/contexts/project/domain/project-item/AGENTS.md) |

資料中的歸屬由穩定 ID 與領域規則表達。原始碼的目錄依規則的維護者配置，因此 Contract 的實作與規則放在自己的上下文，由 Repository 提供歸屬與協作範圍。

## 模型分類與閉環責任

| 類別 | 唯一權威與判準 |
| --- | --- |
| 資源與實體 | User、Organization、Team、Repository、Document、Contract、Issue、Project 有獨立識別及管理動作。Contract Item、Document Revision 和 Project Item 的識別各在其父資源範圍內解讀。獨立識別本身不決定交易或儲存形狀。 |
| 屬性和值 | 名稱、可見性、規劃狀態、數量與單位、金額與幣別依其資源管理。有獨立驗證而無獨立生命週期的資料用值物件表達。 |
| 關係 | Owner、Membership、Role assignment、引用、收錄、依賴和拆解各有方向、有效條件與操作。Reference 是穩定的定位值，只有承載獨立行為的關係才需要自己的紀錄。 |
| 行為與規則 | 命令以具名動詞和經驗證輸入提出意圖。政策判斷權限，領域規則判斷狀態及關聯是否允許變更。提交及結果紀錄是操作閉環。 |
| 事件與投影 | 事件描述已提交的領域事實，保存來源 ID、版本、已提交時間以及去重所需的識別。圖譜、通知、進度、看板及搜尋索引以事件或來源查詢衍生。接收失敗可重送，逾時或重送不得回滾來源事實。 |

### 交易與狀態裁決

- **MUST** 分別檢查 Issue 拆解和依賴的循環。子項重掛在同一一致性邊界驗證預期父項及相關路徑。首次持久化採可序列化寫入或等效的交叉寫入保護，定義衝突回應與重試。以 Firestore Emulator 驗證並行互指時無法形成循環。
- **MAY** 對兩種關係混用出現的流程矛盾提供提示。
- **MUST NOT** 從流程提示推導或建立新的結構關係。
- **MUST** 合約驗收和更正按約定精確單位，在同一個 Contract 一致性邊界計算有效受理量，維持零至當期允收上限。保存當時生效的條件與證據版本。更正記錄原判定、判定人及理由。關閉合約前重算標的及結案條件，終止保留歷史。
- **MUST** 用操作者、資源範圍與操作 ID 識別操作。同一識別與正規化輸入重送可取回原結果，仍須驗證當前權限。相同識別對不同輸入回傳衝突，重送維持資源既有的刪除狀態。經佇列投遞時，先完成領域提交，再沿用事件及投遞識別重試。
- **MUST** IAM 依所有仍有效的授權、目標操作及治理限制做決策。派送敏感內容前重新檢查目前可見性。無法確認時只發通用空內容提示，或停止投遞。

### 已知相容行為與裁決依據

- Repository 路徑命名空間、現行測試 registry 行為與新增持久化 Discussion 的定位門檻見下方資源基準。
- 現行 Project 草稿只是 Project 內本地規劃資料。轉正須有明確的來源 Repository，寫入成功才替換草稿引用。若來源已建立但回應遺失，重試用同一操作識別恢復來源結果，再繫結同一個 Issue。驗收應涵蓋來源建立與繫結之間中斷。
- 現行除錯、地理位置、rich menu、LIFF Session 與 LINE 投遞各依其平台或功能契約。這些入口不得建立平行的資源所有權模型。Explore 的搜尋索引是可重建的衍生資料。Notification 保存接收者狀態與來源引用，LINE outbox 保存投遞狀態。通知已送達、Issue 已完成、Contract 已驗收各自有不同的權威紀錄。
- 現行 WorkspaceSidebar 選到 Team 時，仍以 Owner 查詢資源。Team 清單需要以 Repository／Project 各自的資源授權建立關係。GitHub 的 Repository 角色比 Project 角色更細。本產品第一版的操作映射見 IAM 規則，後續增補角色時以具體命令能力決定。 [GitHub Repository 角色](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization) · [GitHub Project 權限](https://docs.github.com/en/issues/planning-and-tracking-with-projects/managing-your-project/managing-access-to-your-projects)
- 現行 Account 建立重送先核對原操作者及請求，再處理後續組織政策。目標規格要求回傳歷史結果時依目前可見範圍判斷。正式驗收需覆蓋建立後轉移或撤權，由用例區分操作收訖與資源內容的讀取。 [Account 建立用例](../../src/contexts/account/composition/ownership.server.ts)
- 現行 Repository 管理及 Project 組織查詢以帳戶成員與 Owner 政策為主。目標模型要求資源授權生效後，在各入口改為使用一致的能力決策。授權失效後需重測跨 Project、搜尋及通知投影。 [Repository 入口](../../src/contexts/repository/composition/repositories.server.ts) · [Project 查詢](../../src/contexts/project/composition/list-my-projects.server.ts)

Repository 相關資源的交付狀態與新增能力驗收見[Repository 資源基準](repository-resource-baseline.md)。
