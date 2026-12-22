# Domain Map（領域地圖）

[Decision identity, authority and evidence](../../docs/architecture/adr/0006-semantic-evidence.md)

## Product authority

全庫依根目錄的產品設計權威判定對照方式。僅 Operations 的 Resource 可獨立建模，邊界依業務決策判定。

- Account 解析帳戶，IAM 判斷資格，Repository 核對擁有者、名稱與庫內編號並決定來源可見性。Project 僅持有工作引用。
- Repository 將版本提交、修訂、變更申請、審查、合併及發布用於業務文件。文件改版後須依適用政策重新檢查核准與生效條件。Information 負責檔案保管與知識發布，持有檔案不授予來源存取權。
- Human 管理人力容量，Workforce 判定出勤、移動、休息與假別。出勤紀錄不能直接證明可用容量、核准工時或應付款。
- Physical 裁定資產與預約衝突，排程消費已確認的預約。Financial 裁定請款與支付，審查結果只提供決策證據。Intangible 管理無形資源的使用權。
- LINE、Telegram 與 Firebase 依供應方契約轉接身分與傳遞結果。各入口共用來源操作與授權，分別驗證交付。

## 業務成果與決策邊界

先問誰能拒絕一項業務承諾，再辨識其成立後不可被其他領域改寫的事實。下表按決策分類，模組細分見各章程。後文路徑供追溯，候選能力須另行核定。

| 業務問題                     | 決策來源                                                  | 下游能採用的事實                                     | 不隨事實移轉的權力           |
| ---------------------------- | --------------------------------------------------------- | ---------------------------------------------------- | ---------------------------- |
| 誰以何種資格參與？           | [IAM](../../docs/domain/iam.model.md#scope)               | 身分、邀請、有效資格                                 | 來源作業的最終裁決           |
| 工作如何納入計畫？           | [Project](../../docs/domain/project.model.md#scope)       | 收錄、欄位、計畫狀態                                 | 修改或關閉來源工作           |
| 何項作業已成立？             | [Repository](../../docs/domain/repository.model.md#scope) | 工作狀態、協作及公告版本                             | 核定營運投入                 |
| 哪些投入可承諾、使用或引用？ | [Resource](../../docs/domain/resource.model.md#scope)     | 額度、固定版次；其他投入由 Workforce 或 Channel 提供 | 自動建立來源作業或取得查閱權 |

**跨域不變量**　資格須在來源操作生效時成立。共同承諾一併成立或一併失敗。獨立採納遭拒時，來源事實仍有效。移交紀錄見[權責移轉](responsibility-transfer.md)。

**閱讀範圍**　日常開發查[現行權責](#bounded-contexts界限上下文)、[協作](#context-map上下文關係)及[模組](#domain-module-map)。候選、目標及建議僅供已核定的設計或遷移任務參考，不授予實作、移轉資料或新增依賴的權限。

本文件是 DDD Strategic Design 的權威：定義業務問題空間、子域分類、界限上下文及戰略協作關係。從業務目的與不變量推導架構，不以 UI、資料表、SDK 或目錄數量反推領域。

章程、詞彙、模組規格、程式安置及匯入權限見[文件權威與驗收](#文件權威與驗收)。本文不改變交付狀態。

## Domain（領域）

企業業務資源治理與協作（Business Resource Governance and Collaboration）。以企業營運為產品目標，排除程式碼及軟體開發專屬用途，而非可重用的協作語意。企業定策略，組織協調資源，Repository 發起作業並彙整已授權結果，Resource 管理投入。讓審批與權限連結人員、工時、預算及專案資源的配置、追蹤和排程。

使使用者與系統在可信身分、明確資源歸屬、存取資格及業務規則下，管理工作、協作內容及其狀態與事件。Repository 提供來源資源的預設歸屬及協作邊界；Project 組織工作；Repository 文件區塊持有工項與 Issue 的引用。LINE MINI App、Messaging API、Web、HTTP 與 RPC 是交互入口，不是領域本身。

工程業務是適用場景之一，不因此將所有業務資源限定為工程案件。以 GitHub 的資源與協作語意為優先參考，依[產品語意對齊](../../docs/development/foundations/product-alignment.md)直接沿用適用概念，僅在業務目的需要時作最小必要轉譯；不複製程式碼版本控制的技術實作或追求完整功能對等。未建模的 ERP、人資、採購等能力不因本文件而成為交付承諾。

## Problem Space 與 Solution Space

| 概念                 | 定義                                                                                                                         |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Domain               | 系統要解決的整體業務問題                                                                                                     |
| Subdomain            | 依業務目的與能力拆分的問題空間                                                                                               |
| Business Capability  | 使用者或組織從可識別操作取得業務結果的能力，例如管理工項引用或收錄工作。一個能力可以經多個 Context 協作交付。                |
| Core Domain          | 對產品核心價值及差異化有直接貢獻的子域                                                                                       |
| Supporting Subdomain | 支撐核心能力、需要本產品特定規則但非主要差異化來源的子域                                                                     |
| Generic Subdomain    | 可由通用業務能力或標準服務充分滿足的子域                                                                                     |
| Bounded Context      | 同一套語言、模型和契約成立的範圍。哪個[事實所有者](#bounded-contexts界限上下文)能拒絕這項變更？                              |
| Ubiquitous Language  | 團隊在模型、用例與測試共用的[來源詞彙](README.md#領域文件閱讀索引)。訂閱、到期與送達各代表什麼？                             |
| Domain Model         | 哪些身分、狀態與規則決定合法行為？例如[Notification Inbox](../../docs/domain/notification.model.md#model) 持有個人已讀狀態。 |
| Aggregate Boundary   | 哪些狀態必須一起維持不變量？訂閱與其送達憑據一起更新。跨域交易也能協調多個獨立聚合。                                         |
| Domain Module        | 同一 Context 內依業務能力分組的[模型與規則](#domain-module-map)。哪些規則一起演進？                                          |
| Context Map          | 誰提供什麼事實、誰消費？[關係圖](#context-map上下文關係)以提供方指向消費方。                                                 |
| Context Mapping      | 雙方怎麼協作、採用或翻譯哪些詞彙？從[協作模式](#context-mapping-patterns)追到具名契約。                                      |

子域與 Context 不必一對一；一個 Context 可承擔數個相關子域能力，一個子域也可由數個 Context 協作完成。Context 不等於 Firestore 集合、Aggregate、Domain Module、部署單元或路由。分類是產品戰略決策，不是程式品質、技術重要性或安全風險的排序。

## Subdomain Mapping（子域分類與映射）

下列為現況能力的價值分類，L2 的整體分群見本文末尾；分類可隨經驗證的產品價值與業務需求演進，不直接觸發程式搬移。

| 子域               | 分類       | Context／實現邊界                                                | 分類理由                                                  |
| ------------------ | ---------- | ---------------------------------------------------------------- | --------------------------------------------------------- |
| 業務資源管理       | Core       | Repository                                                       | 提供來源資源、穩定識別、歸屬及協作邊界                    |
| 工作規劃與協作     | Core       | Project；Repository 提供來源工作                                 | 跨資源組織工作並保留來源所有權                            |
| 人力參與與工時核定 | Core       | Workforce                                                        | 組織班表、跨庫場次與工時屬同一核定語意                    |
| 個人發布與社群呈現 | Supporting | Gist、Social、Recognition                                        | 個人發布、收藏、追蹤與成就互不授權                        |
| 個人通知治理       | Supporting | Notification                                                     | 訂閱、讀取及送達狀態不修改源事實                          |
| 介面語言偏好       | Generic    | Preference                                                       | 只維護本人選擇，不裁決業務日期                            |
| 帳戶與組織治理     | Supporting | Organization                                                     | 供應帳戶、組織及所有者結構                                |
| 存取與權限治理     | Supporting | IAM                                                              | 維護身分、邀請與有效角色規則；屬安全關鍵能力              |
| 業務交互治理       | Supporting | Channel                                                          | 維護外部介面綁定與能力窗口                                |
| 對話理解與證據把關 | Core       | Channel.Conversation                                             | 讓非結構化聯繫能轉化為可核對、可撤回的業務意圖            |
| 業務流程自動化     | Supporting | Repository 庫內 Actions                                          | 具名跨資源重複作業需要可約束的委派與結果                  |
| 受治理的內容資產   | Supporting | Repository.Content 公告；Resource.Information 檔案與固定版次     | 獨立保管用途具版控、重用與保存生命週期                    |
| 費用核銷與結算     | Supporting | Resource.Financial 費用申請與核銷                                | 支出、核准與實付需可查證的不同決定                        |
| 可驗證的知識策展   | Core       | Resource.Information 管理主張及固定證據，Repository 提供來源資格 | 讓團隊持續查閱經驗證且能停止披露過時來源的主張            |
| 企業獎勵積分       | Supporting | Resource.Financial 的 Points 積分帳本                            | 獎勵計畫、餘額、異動及沖銷具有獨立生命週期                |
| 身分驗證           | Generic    | Firebase Auth 等技術服務；非獨立 Context                         | 通用憑證驗證可由成熟平台提供，業務授權仍屬 IAM 與來源用例 |
| 訊息傳輸           | Generic    | LINE 等傳輸 Adapter；非獨立 Context                              | 通用訊息交付不決定接收資格、群組政策或業務意圖            |

Generic 指通用問題，不指 SDK 本身是子域。Firestore、TanStack、OpenAI API、Vercel 等是技術實現手段，不能僅因使用這些服務而建立 Context。交互治理若經產品驗證成為主要競爭優勢，可重新評估分類。

## Bounded Contexts（界限上下文）

目前已成立的 Bounded Context 以 [strategy.json](strategy.json) 為準。Preference 判定私人介面語言。Organization 維護名冊，IAM 判定有效資格，Gist 管理個人發表。Content 指 Repository 公告，Channel 管理群聊證據及確認事項，Notification 判定摘要時窗。名稱區分各自的資料、政策及生命週期。詳見[領域文件閱讀索引](README.md#領域文件閱讀索引)。

以下清冊統一維護現有 Context 的戰略責任及排除邊界；詳細資源、用例與交付狀態以來源章程為準。

| Context      | 主要事實與責任                                                                                                                             | 不擁有的相鄰事實                                                             | 來源章程與詞彙                                                                                               |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| IAM          | 身分綁定、角色、存取資格、邀請核銷。協調登入與帳戶刪除                                                                                     | 名冊、來源作業與內容                                                         | [IAM](../../docs/domain/iam.model.md#scope)                                                                  |
| Organization | User、Organization、Enterprise、名稱、名冊、Team、直接 Owner、歸附與世代                                                                   | 授權判定                                                                     | [Organization](../../docs/domain/organization.model.md#scope)                                                |
| Gist         | 個人發表、可見性、容量與修訂                                                                                                               | 帳戶存在性                                                                   | [Gist](../../docs/domain/gist.model.md#scope)                                                                |
| Repository   | 儲存庫與來源資源（Issue、Discussion、Wiki、Label、Milestone 等）、庫內 Actions、來源事件、協作事件與來源派送資格。公告與 AI 助理的來源授權 | Project 收錄與視圖、個人期限提醒、LINE 傳輸、Resource.Information 檔案與知識 | [章程](../../docs/domain/repository.model.md#scope) · [詞彙](../../docs/domain/repository.model.md#language) |
| Project      | 專案容器、項目收錄、草稿、已儲存視圖及專案連結                                                                                             | 被收錄 Issue 的來源事實與來源授權                                            | [章程](../../docs/domain/project.model.md#scope) · [詞彙](../../docs/domain/project.model.md#language)       |
| Workforce    | 出勤、移動、班表、假別及更正                                                                                                               | 來源領域的其他操作權                                                         | [章程](../../docs/domain/workforce.model.md#scope)                                                           |
| Social       | 公開資料、追蹤、贊助頁與收藏                                                                                                               | 來源領域的其他操作權                                                         | [章程](../../docs/domain/social.model.md#scope)                                                              |
| Recognition  | 成就判定與首次授予                                                                                                                         | 來源領域的其他操作權                                                         | [章程](../../docs/domain/recognition.model.md#scope)                                                         |
| Channel      | 端點、配對、綁定及群組交互收據、會話、證據與每日推論額度                                                                                   | 來源領域的其他操作權                                                         | [章程](../../docs/domain/channel.model.md#scope)                                                             |
| Preference   | 私人介面語言                                                                                                                               | 公開狀態、業務時區及訂閱                                                     | [章程](../../docs/domain/preference.model.md#scope)                                                          |
| Notification | 私訊同意、訂閱、提醒、摘要、收件匣與已讀                                                                                                   | 來源領域的其他操作權                                                         | [章程](../../docs/domain/notification.model.md#scope)                                                        |
| Resource     | Financial 與 Information 的容量、使用證據及固定資產；Physical 尚未啟用                                                                     | 出勤核定、薪資、會話及推論額度、訂閱                                         | [章程](../../docs/domain/resource.model.md#scope)                                                            |

Payroll 與 Sponsorship 僅保留目標。採用[移交矩陣](responsibility-transfer.md#operations-and-communication)解讀切換前的歷史案例。

單一事實由來源 Context 維護，IAM 評估存取資格，來源用例維護業務政策。衍生索引、通知、畫面、快取與引用不得取得來源事實所有權。實際持久化根集合依[集合清冊](collections.json)；不得由此表推定每個事實各有獨立集合或交易。

**收斂決策。** Organization 提供名冊、版本與世代，IAM 計算資格。[Repository.Content](../../docs/domain/repository.model.md#scope-41) 持有公告，Repository 判定來源存取資格。Channel 管理會話，Notification 判定摘要時窗。各聚合保留原交易邊界及鍵。既有 Operation ID 由[操作清冊](../../docs/development/operations.md)追查，前綴不決定所有權。

## 統一治理模型

本節是 **Unified Resource Governance Contract（統一資源治理契約）** 的唯一共同權威，衍生自根目錄的 Ownership、Responsibility、Dependency、Consistency、Authorization 與 Contract 公理。RG-01～RG-08 適用所有 Context 的業務資源及操作，不限定資料庫、介面或傳輸。來源章程、模型與具名 Operation 契約決定各資源實際支援的能力、角色、合法轉移與保存義務。

以下規則是治理目標，不是現行所有操作已符合的證明。既有可觀察契約仍須相容；已知差距由來源權責方記錄與驗收，尚未核定的業務政策不得因本節自動啟用。統一的是語義、可觀察保障與取證責任，不是 Aggregate、Schema、共用基類、CRUD 引擎或全域狀態機。

產品的帳戶、組織治理及協作旅程依[產品語意對齊](../../docs/development/foundations/product-alignment.md)選擇適用語意；採用前以來源必要需求及不變量驗證，不以參考產品功能推定必要能力。[GitHub 帳戶類型](https://docs.github.com/en/get-started/learning-about-github/types-of-github-accounts) · [GitHub 資源角色](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization)

### GitHub 式工作協作的能力收斂

Calendar、Scheduling、Work、Tasks、Reminders 與 Announcements 是產品入口，不是新增 Context 或持久根的理由。以下是已決定的工作協作方向，並非交付聲明；各來源章程維護實作及啟動條件。

| 入口          | 來源所有者及模型                                                        | 不得混淆的事實                                               |
| ------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------ |
| Calendar      | Project 的 Date Field、Iteration、Roadmap View；Repository 的 Milestone | Channel.Conversation 持有已確認的對話日期                    |
| Scheduling    | Repository Actions 的 Workflow Trigger；Project 的 Iteration            | 工作週期不是執行觸發；跨庫後續工作歸 Repository.Issue        |
| Work / Tasks  | Project、Project Item、Draft Issue；Repository Issue 與關係圖           | Project 規劃狀態不等於 Issue 結案，收錄不移轉來源            |
| Reminders     | Notification 管理訂閱與送達；Repository／Project 提供授權期限           | 提醒意圖及已讀／送達不修改來源工作                           |
| Announcements | Repository Discussion 的公告格式為協作公告方向                          | Content 的獨立公告具版本及撤回規則，與 Discussion 關閉不等價 |

Table、Board、Roadmap 是同一組已授權 Project Items 的視圖版型；Iteration 與 Status 由 Project Field 管理，不另建工作或行事曆權威副本。既有 ProjectTask 及 Content Announcement 保留至等價能力、正式入口、資料及來源權限驗收完成後，才依明確遷移決策調整所有權。Conversation 的來源證據、人工判斷與已確認事項保持原所有權。禁止為達到名詞一致而提前退役具獨立業務語意的資源。

### Tools 來源接線與退役門檻

Tasks 直接選取獲授權 Project 並操作其 Item、Draft Issue 及 Field Value；Calendar 使用同一 Project 的 Date／Iteration 投影與已儲存視圖，以及當前庫的 Milestone、Actions。Announcements 以 Repository 的 announcement 分類操作原始 Discussion，包含關閉但未撤回的公告；Reminders 讀取 Notification 的期限訂閱及實際送達收據。這些入口沿用正式來源契約，不寫入另一份行事曆、待辦或公告副本，不建立新的跨域資料所有者。

| 保留模型                      | 不可直接替換的事實／保存義務                                                                                                      |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| ProjectTask                   | 不屬於專案收錄的獨立待辦、指派文字、完成時間、重開及刪除後的識別保存；群組確認亦可採納此事項。Project Status 與這些事實並不等價。 |
| Content Announcement          | 獨立發布及撤回、版次、來源引用、既有個人收件匣及 Conversation 群組確認。Discussion 的作者、互動與個人閱讀收據具有不同契約。       |
| Channel.Conversation 確認事項 | 原始來源、人工確認及後續修正／撤回規則；投影不得把確認事項重新建立為另一個來源。                                                  |

後續退役候選依 GitHub 公開資源設計逐筆評估：ProjectTask → 個人或組織 Project 的 Draft Issue／Repository Issue；直接 Content Announcement → Discussion Announcement。Conversation 的原始來源與人工確認保持所有權。個別候選須先明示目的 Project／Repository、原始身分、完成及撤回等終態、權限與讀取收據映射；限制來源的群聊公告不可直接轉為一般 Repository 讀者可見的 Discussion。

本階段已合併 Repository 作用域選擇、Project 已儲存視圖分派及篩選排序，日期驗證共用 Core 的純日期格式解析（非日期事實所有者）。協作公告採 Repository Maintain／Admin 來源權限；不改變獨立 Content 公告契約。

已接線的個別移交：本人可明示將未完成、未指派的個人 ProjectTask 移至同 Owner 的開啟 Project，目的日期欄位由使用者選取；Draft Issue 與原任務終態收據同交易成立，原任務停止列出及異動，保留既有識別防重送。此操作不適用 Repository／LINE 來源待辦、已完成或跨 Owner 待辦；不執行批次歷史移轉。詳見 [Project 模型](../../docs/domain/project.model.md#model-3)。

此階段收斂產品入口及資料存取路徑，並非歷史資料所有權移交。上述模型依現有契約仍有獨立語意；未證實特定既有記錄可無損替代，故未啟動實體退役。後續如有重複事實，須明示遷移範圍及身份／版本／引用映射、驗證授權與所有生命週期等價、完成保留義務與來源切換驗收，再依明確遷移決策處理。不得依名稱或標題比對猜測對應、擅自回填或重建歷史，亦不得刪除正式或共用資料。

### 共同治理不變量

按編號對照[驗收證據](#共同驗收義務)。例如從專案根目錄執行 `git grep -nE '^[-|].*RG-07 ' -- src/contexts/domain-map.md` 可同時查重送規則與驗收列。

- **MUST** **RG-01 Identity**：由來源定義穩定識別及其唯一性作用域；名稱、路由、可變屬性與當前歸屬是定位或治理事實，不是可任意替換的身分。合法改名、移轉或父資源變更須保留來源身分；刪除後不得讓舊引用、延遲命令或舊授權誤認新資源為原資源。既有複合識別及公開引用保持相容。
- **MUST** **RG-02 Ownership**：每項權威事實、規則與寫入具有唯一來源 Context；區分事實所有權、資源 Owner、容納作用域及有效治理資格。具有治理歸屬的資源須能唯一解析其當前歸屬；多位直接 Owner 是治理資格，並非多重資源所有權。變更歸屬須經來源具名契約，維持應保存的來源事實與歷史歸屬。引用或衍生資料不取得來源權威。
- **MUST** **RG-03 Authorization**：按可信 Actor、實際資源、具名 Action、當前資格及來源政策預設拒絕；對可競爭的授權事實在提交邊界重驗。區分目錄／摘要、完整讀取、管理及各操作資格；所有揭露含明細、清單、計數、衍生結果均受當前來源資格限制。角色與名冊、平台身分與業務授權分別判定；匿名僅依來源明示的公開揭露契約取得資料。
- **MUST** **RG-04 Relationship**：由具名來源契約定義每種關係的兩端識別、權威、建立／解除／失效、兩端揭露及操作資格。不得僅因 Ownership、Containment、Membership、Grant、Association、Reference、Binding 或 Derivation 中一種關係存在，就推定其他關係成立；明示來源政策可將關係事實作為資格輸入。同域跨資源、跨 Owner 及跨 Context 分別依其適用邊界驗證，關係本身不授予未明示的存取權。
- **MUST** **RG-05 Lifecycle**：來源定義適用狀態、合法轉移、Actor、前置／後置條件及失敗結果。對建立、封存／關閉、恢復、移轉、刪除等實際支援的治理意圖，識別受影響的進行中業務、子資源、跨域關係、授權、外部綁定、延遲效果與保存義務；由各事實所有者明定阻止、保留、解除、失效或其他合法處置，並在充分一致性邊界保證必要條件。不能證明合法處置時不得接受破壞性轉移；不得以容器刪除或改名自行推導跨域刪除、履約完成或重寫歷史。
- **MUST** **RG-06 Concurrency**：由業務競爭邊界決定版本、世代、條件寫入或等效機制，保護過期意圖與並行不變量。當舊意圖可能覆寫新事實時，明定可比較的預期狀態及衝突／重讀語義；Owner 資格版本、歸屬世代、內容、關係、消費串流的版本不能互相代替。單一全庫版本並非必要。
- **MUST** **RG-07 Replay**：對可重送且可能產生重複業務效果的命令，定義意圖身分、作用域、必要指紋或等效識別、適用期限及結果對帳。相同有效意圖不得再次產生業務效果；相同識別但不相容意圖須拒絕，舊結果只在來源允許的重讀資格內揭露。區分成功、拒絕、衝突及不確定結果；重試不能復活失效資源或覆蓋後續已成立事實。
- **MUST** **RG-08 Consistency**：依來源不變量選擇充分且最小的共同一致性邊界，原子提交必須共同成立的決策、寫入、必要歷史、收據及待送事實。跨 Context 強一致協作使用具名來源 Port 與同一 TransactionScope；獨立後續效果按具名事件交付及重送規則處理。拒絕不得留下不合法的業務效果；後續效果失敗不得否定已成立的獨立來源事實。

### 業務實體與資源詞彙

以下定義約束模型語意。能力是否已啟用以各來源章程為準。

- **User** 有獨立身分，可擁有個人資源、參與企業或組織，依授權執行操作。
- **Enterprise** 有獨立身分、治理權與責任，制定策略與政策，協調跨組織資源。
- **Enterprise Team** 依治理責任、專業與協作需求組成，透過明確關係參與跨組織治理。
- **Organization** 可獨立或歸屬企業，保有獨立身分、治理權與責任，負責人員、資源配置及作業執行。
- **Organization Team** 依職能與任務組成，依成員、團隊階層與授權關係參與作業。
- **Relationship** 判定所有權、歸附、成員、治理存取、有效角色、邀請與團隊階層。關係事實仍由來源持有，不另建治理層。
- **Project** 有自己的身分、所有權與生命週期，以收錄、規劃、協調及追蹤達成目標。收錄保留來源所有權。
- **Repository** 以穩定身分、明確所有權與獨立生命週期界定內容、存取、協作、版控、執行及追溯範圍。使用資源不移轉所有權。
- **Resource** 是治理主體依權責取得、管理、配置與使用的投入。各類分別維護需求、可用量、承諾、實際使用及成果證據。
- **Human** 保留人力容量與配置語意。名冊由 Organization 維護，排班、出勤與請假由 Workforce 維護。
- **Intangible** 為可授權使用的能力分類。Channel 裁定推論額度及收集資格，Notification 判定摘要時窗。
- **Financial** 涵蓋資金、預算、額度與支付能力，記錄配置、支出、審批、核銷、交易、結算及成本。
- **Physical** 涵蓋設備、工具、車輛、物料與空間；目前僅預約候選，清冊與保管待真實需求。
- **Information** 涵蓋資料、文件、知識與證據，管理蒐集、分類、編目、索引、驗證、存取、版次、引用、發布、保存、撤回與出處，維持正確、完整、有效及可追溯性。

### 治理通用語言

| 概念                            | 事實與權威                                                                                                                                                            |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actor                           | 信任邊界以已驗證身分解析操作者。現行 LINE 的渠道和 Subject 經 Account 綁定到平台 UID；委派若採納，另記實際執行 Actor 與原操作者。                                     |
| Resource、Owner                 | 來源 Context 持有資源身分、當前 Owner、狀態與原始事件。Container 是提供歸屬與治理作用域的資源；父資源的歸屬定義子資源作用域，收錄或引用保留來源所有權。               |
| Membership、Owner               | Account 持有名冊與直接 Owner。同帳戶內仍在籍的直接 Owner 才有治理資格。成為成員提供可評估的名冊事實，各資源採自己的操作政策。                                         |
| Role、Permission、Grant         | Role 是對應能力的名稱，Permission 是具名動作可否執行，Grant 是來源範圍提供的授權事實。Account 持有組織及 Team 事實；Repository 持有庫的角色指派。IAM 依當前事實評估。 |
| Action、Authorization、Policy   | 先解析實際資源與具名操作，向 IAM 與來源公開契約查資格，再由來源用例驗證政策。跨域命令逐端按用途判定；摘要授權只能取得摘要。                                           |
| State、Event                    | 唯一來源驗證版本與業務不變量，再原子提交必要變更。已成立事實提供具名事件；派送、索引、分析及收錄各擁有自己的衍生狀態。                                                |
| Lifecycle、Revision、Generation | Lifecycle 描述合法狀態與轉移；Revision 描述同一事實的競爭版本；Generation 區隔不同歸屬或身分世代。三者依來源規則獨立判定。                                            |
| Reference、Intent               | Reference 以來源認可的穩定身分定位資源或固定版次；Intent 表示具名業務決定及其重送身分，不等同傳輸請求或技術執行嘗試。                                                 |

實作使用 [Organization 名稱空間政策](governance/domain/organization-ownership-access-owner.policy.ts) 及[有效角色](governance/domain/iam-authorization-permission.policy.ts)與 [Repository 來源操作](collaboration/domain/repository-access.policy.ts)。Bootstrap 注入名冊和資源查詢。來源用例在同一次交易嘗試內重驗資格，持久化端依來源決定執行條件寫入。Project 草稿轉正同時要求 Project 管理與 Repository 建立 Issue，來源與 Item 在同一交易成立。[Project 章程](../../docs/domain/project.model.md#scope)

### Resource Scope 與 Business Capability

Resource Scope 描述業務操作或查詢所在的治理邊界。Business Capability 描述操作所交付的業務結果。來源 Context 為具名操作決定適用作用域、資源關係、當前授權及業務政策。下列是現行治理作用域清冊，不是封閉列舉；資源種類不等於治理作用域，新增作用域須先核定來源責任及契約。

| 治理作用域              | 現有資源及關係                                             |
| ----------------------- | ---------------------------------------------------------- |
| User                    | 個人帳戶及個人所有資源                                     |
| Enterprise              | Enterprise 及其已關聯的 Organization                       |
| Enterprise Team         | 隸屬 Enterprise 的 Team，可依已成立的關係連結 Organization |
| Organization            | Organization、名冊及直接 Owner                             |
| Organization Team       | 隸屬 Organization 的 Team，允許同組織的團隊階層            |
| User Repository         | User 擁有的 Repository                                     |
| Organization Repository | Organization 擁有的 Repository                             |

Team 與 Repository 的治理語意由當前父資源或所有者解析，沿用原有資源識別。Project 保留自己的容器、來源授權及合法連結。每個操作仍依來源資源、現行資格及具名政策判定。

### 治理適用與驗收

所有 RG 不變量適用於各資源的實際業務能力；不支援的轉移不因共同契約而啟用。以下為第一批容器的現行權責及驗收定位，不是新增操作清單。其他資源依來源章程及相同不變量逐一核對。

| 資源容器     | 權威與治理歸屬                      | 現行操作與適用邊界                                                                                                                                     |
| ------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| User         | Account；本人身分及個人資源         | 註冊、個人資料、帳戶移除；保護 UID、身分綁定及依賴。[章程](../../docs/domain/iam.model.md#scope)                                                       |
| Enterprise   | Account；企業治理、有效 Owner       | 建立、名稱及治理變更、依賴檢查後移除；企業關聯不取得組織來源權威。[章程](../../docs/domain/iam.model.md#scope)                                         |
| Organization | Account；獨立或企業歸附             | 建立、名稱、成員與 Owner、企業歸附及依賴檢查後移除；維持有效 Owner 與歸附世代。[章程](../../docs/domain/iam.model.md#scope)                            |
| Team         | Account；Enterprise 或 Organization | 建立、名稱、成員、適用父子與指派關係、依賴檢查後移除；維持原歸屬及有效 Team 世代。[章程](../../docs/domain/iam.model.md#scope)                         |
| Repository   | Repository；User 或 Organization    | 建立、名稱、封存／解除、所有權移轉、空庫刪除、來源授權與可見性；其他 Context 仍持有各自的業務事實。[章程](../../docs/domain/repository.model.md#scope) |
| Project      | Project；User 或 Organization       | 建立、名稱、關閉／重開、刪除、摘要可見性；Item 收錄和導覽連結不改變來源 Issue 或 Repository 的所有權。[章程](../../docs/domain/project.model.md#scope) |

#### 共同驗收義務

來源 Context 在既有模型記錄不變量與依賴處置，在 Ports 記錄適用操作、契約與驗收證據；已知差距依來源章程列明目前行為、目標及負責方。下表是共同驗收義務，依操作風險與適用性使用既有測試入口，不能以文字、型別或靜態掃描替代交易與正式入口的行為證明。

| 契約  | 適用的可觀察證據                                                                             |
| ----- | -------------------------------------------------------------------------------------------- |
| RG-01 | 改名或合法移轉後同一資源仍可重新定位；舊引用不命中新身分；拒絕歸屬錯配。                     |
| RG-02 | 唯一寫入權威與具名公開契約；解除收錄不刪來源；移轉維持合法歷史及來源識別。                   |
| RG-03 | 實際 Actor、摘要／完整讀權、跨 Owner、撤權及提交競爭的允許與拒絕；授權拒絕時權威狀態不變。   |
| RG-04 | 建立／解除／失效兩端驗收；不從關係推導額外授權或事實；適用時檢查跨域及循環。                 |
| RG-05 | 存在進行中業務或保存依賴時的轉移；合法轉移後重讀來源及各受影響權威；延遲效果不操作失效資源。 |
| RG-06 | 同資源並行命令、過期意圖及歸屬／資格變更競爭；無靜默覆寫，衝突後重讀。                       |
| RG-07 | 相同意圖重送、不同意圖共用識別、結果遺失後對帳、撤權後重讀及失效資源不復活。                 |
| RG-08 | 共同必要事實原子成立、失敗回滾、後續獨立效果失敗與重送；透過來源入口重新核對。               |

## Resource Relationship

[IAM](../../docs/domain/iam.model.md#model) 判定治理資格，[Repository](../../docs/domain/repository.model.md#model) 判定庫操作、Issue 指派及參與者。下表的來源事實、交易與揭露權威不變。

以兩端來源的穩定參照辨識關係；每個關係由能執行其建立、解除與失效規則的來源發布具名契約。讀取關係、讀取對端及操作對端分別由相應來源判定。不存在可通用推導授權的關係邊。

| 關係                                      | 權威來源                                                                   | 查詢用途與授權差異                                                                                        |
| ----------------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Owner 容器歸屬                            | Repository／Project 保存各自當前歸屬；Account 保存名稱空間與成員           | 列出指定 Owner 的資源。Owner 範圍、有效成員與個別資源讀權分開檢查；移轉後重驗當前歸屬。                   |
| Repository 容納 Issue／Discussion         | Repository                                                                 | 庫內路由與跨庫候選查詢。僅有庫摘要讀權時只揭露核准的庫摘要。                                              |
| Repository 容納 Resource.Information File | Resource.Information 持有檔案與固定版次；Repository 提供來源歸屬及當前讀權 | Issue、Financial、Knowledge 依用途驗證固定版次。已發布的引用保留原版識別，每次使用重新查核。              |
| Project Item 收錄 Issue                   | Project 持有 Item 與收錄；Repository 持有 Issue                            | 可跨 Owner。查看 Item 依 Project；呈現來源欄位與開啟 Issue 依 Repository。解除或封存使用 Project 的狀態。 |
| Project 連結 Repository                   | Project 持有導覽 Link                                                      | 同 Owner 的導覽，目標摘要與內容仍依 Repository 當前讀權。                                                 |
| Membership、直接角色與團隊授權            | Account 持名冊與 Team；Repository 持庫直接角色等來源事實；IAM 評估有效資格 | 產生候選範圍及來源資格。Summary Grant 僅可揭露摘要，Team 存取使用有效世代。                               |
| Issue 指派、Repository Watch、通知串      | Repository 持有來源指派；Notification 持有 Watch 與個人通知串              | 「指派給我」、事件接收與個人通知狀態各自查詢。收到事件、訂閱或收藏皆不授予來源讀權。                      |
| Issue 父子與阻擋關係                      | Repository 的 Issue relation graph                                         | 兩端來源資格及同種關係圖的不變量獨立核對；跨庫不必然跨 Context。                                          |
| Finance 與知識條目引用 File Revision      | 引用由使用端模組持有；固定版次由 Resource.Information 持有                 | 依具名用途查固定證據；引用不授予新的來源讀權，也不改寫歷史版次。                                          |
| LINE Group 綁定資源                       | Channel 持有綁定；各來源持有資源與具名能力                                 | 核對實際資源、歸屬世代及能力資格；群組成員或 Bot 在席不授予資源讀寫權。                                   |
| Fork 衍生 Repository                      | Repository 版本控制模組                                                    | 譜系記錄來源與被接受的版本；衍生資源不繼承未授予的來源權限，合法保留副本沿既有版本契約。                  |

資源查詢透過上述來源契約解析、篩選或聚合；索引保存必要的派生引用即可。新增關係時先定義所有者、生命週期、兩端的資料揭露與操作資格，再按具名映射接線。

## Context Map（上下文關係）

### Information 的供需邊界

[供需圖](../../docs/development/refactoring.md#diagram-information-boundaries)呈現業務事實及用途。跨域依賴透過 Bootstrap 組裝，固定引用和知識驗證沿用呼叫端的交易。[發布與回復](../../docs/domain/resource.invariants.md#ports-8)

群組別名及規則只在對話來源有效時參與回答。公告的群組採納與一般發布分開保存，Notification 只對收件人仍有權閱讀的公告記錄已讀。知識條目要求獨立的草稿、驗證、發布與撤回。

### 交易與來源協作

[單次預約](collaboration/application/repository-appointment.command.ts)由 Repository 判定到期、歸屬世代及終態。Project 判定待辦可寫性，於同一 Scope 建立待辦。Workforce 提供參與事實並在提交後協調私訊；IAM 與 Channel 提供當前同意及有效端點，來源重驗資格，LINE 只負責技術送達。

表中箭頭表示業務事實的提供方 → 消費方或共同協作者。直接跨域匯入查 [context-mapping.json](context-mapping.json)，執行順序另核對具名入口、Port、Bootstrap 接線、交易與事件訂閱。

以規劃與費用為例，提供方與消費方可分屬不同 Context，也可在同一 Context 內協作。

- Organization（名冊與直接 Owner）→ IAM.Access；Channel（群組綁定）→ Channel.Conversation；IAM.Access（資格）→ Repository。
- Channel.Conversation（確認的待辦來源）→ Project；Repository（工項識別）→ Project；Resource.Information（固定收據版次）→ Resource.Financial。
- Workforce（簽退事件）→ Resource.Financial；Financial 預算、意圖與 Points 帳本同交易。

| 提供方                                     | 消費方或協作者                                                           | 供需事實及邊界                                                                                                                                                                                                           |
| ------------------------------------------ | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Organization ↔ IAM.Access（跨域）          | 雙方                                                                     | 帳戶與組織結構、成員資格及 Owner 治理；共同維持有效 Owner 不變量                                                                                                                                                         |
| Organization                               | Repository、Project                                                      | 所有者類型、存在性及版本；寫入交易依既有契約查核                                                                                                                                                                         |
| IAM                                        | Channel.Conversation                                                     | 帳戶與組織識別、管理資格；Channel 核對有效綁定與收集資格                                                                                                                                                                 |
| Repository、Project ↔ IAM                  | 雙方                                                                     | 來源容器提供當前歸屬、可見性與授權事實；IAM 提供資格決定，來源命令決定可提交的轉移。                                                                                                                                     |
| IAM                                        | Organization、Repository                                                 | 同交易核銷：IAM 驗本次邀請的狀態與世代，Account 或 Repository 寫入各自的授權事實，結果與授權共同成立。                                                                                                                   |
| IAM                                        | Notification 收件匣、資源查詢                                            | 當下來源授權；撤權不因通知或搜尋索引延遲而失效                                                                                                                                                                           |
| Repository                                 | Project                                                                  | 來源 Issue 與穩定識別；Project 收錄不移轉來源事實                                                                                                                                                                        |
| Resource.Information                       | Repository、Resource.Financial                                           | 透過具名 Information 入口取得同庫固定版次、檔案存在性及最新檔名。消費者沿用原交易重驗來源資格。                                                                                                                          |
| Repository                                 | Recognition                                                              | 已提交的 `issue.closed` 經事件訂閱送交 Recognition 判定首次完成成就。Repository 自己的 Actions Run 有獨立消費結果。[訂閱組裝](../bootstrap/events/bootstrap-repository-event-bus.server.ts)                              |
| Repository、Channel                        | Notification、Workforce                                                  | Repository 供應來源資格，Channel 供應群組綁定、在席與能力窗口；Notification 協調群組通知。Channel 判定群組打卡目標並記錄互動收據，Workforce 判定參與並寫入場次。                                                         |
| Organization、Repository、Project          | [全域資源檢視](../../docs/design/collaboration/global-resource-views.md) | Account 提供候選 Owner。Repository 提供公開瀏覽與直接授權摘要，並與 Project 各自核對讀權。Organization 目錄用例依類別協調來源、搜尋與排序，Bootstrap 注入查詢，App 負責呈現。                                            |
| Repository、Project                        | Notification                                                             | 來源提供有權讀取的 Milestone 或 Item Date Field。Notification 同交易重驗來源、判斷 UTC 期限並更新個人訂閱與應用內收據。[期限接線](../bootstrap/operations/account/reminder/account-source-reminder.server.ts)            |
| Project（候選協作）                        | 通知（候選）                                                             | 啟動 Project 事件通知前須核定事件與消費者；涉及來源項目時須重驗讀權。現行指派與關閉通知的來源是 Repository                                                                                                               |
| Channel.Conversation                       | Project、Resource.Financial                                              | 確認與採納共用交易。來源提供政策世代與版本，Project 裁定待辦，Financial 裁定費用草稿，受限公告由 Repository.Content 裁定。[採納接線](../bootstrap/operations/line-messaging/line-messaging-conversation-tools.server.ts) |
| Project                                    | Channel.Conversation                                                     | 摘要提交時重讀有權查看的目的域狀態，Notification 核對訂閱並依群組政策時區選取未結項目。[摘要接線](../bootstrap/operations/line-messaging/line-messaging-conversation-digest.server.ts)                                   |
| Channel.Conversation                       | Notifications／Tools 畫面                                                | 具名入口依當前有效來源呈現審核、事項與摘要設定。                                                                                                                                                                         |
| IAM、Repository                            | Resource                                                                 | 同一來源讀取取得 Repository 歸屬世代、完整讀權與有效 Owner 資格。Resource.Financial 與 Resource.Information 的知識條目模組依各自用途驗證固定 File Revision。                                                             |
| IAM                                        | Points                                                                   | 當前 User、名冊、企業歸附世代與有效 Owner；Points 裁定發放、扣除、沖銷及帳本讀權。                                                                                                                                       |
| Resource.Financial ↔ Points ledger（同域） | 雙方                                                                     | Finance 持有根預算生效、額度與財務意圖；Points 持有合法餘額及不可變交易。已啟用的發放與完整沖銷在同一 TransactionScope 提交；直接入口不得繞過預算治理。                                                                  |
| Resource                                   | Repository、Finance／Points 既有入口                                     | Workforce 提供參與判定；Financial 與 Points 同一 Resource 內部交易；Information 提供固定版次；Physical 尚無正式用例。                                                                                                    |

詳細授權、交易、事件交付與測試依 [具名跨域契約](README.md#具名跨域契約) 及各來源章程。候選方案的協作與實施判準如下。

### Domain Module 邊界審查

先追蹤 Actor 透過 Action 作用於哪個 Resource。Authorization 讀當下資格；Policy 裁定允許的 State；Event 表達已成立且具業務意義的變更。要一起維持的不變量決定提交範圍；可獨立發展的語意決定模組。跨域資料形狀經公開契約或消費方 Port 翻譯，持久化、傳輸及外部排程由 Adapter 實作。

| 戰術構件       | 判定依據                                                                                       | 現行例子                                                                            |
| -------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Aggregate      | 為維持一組不變量而需要共同提交的狀態。透過 Aggregate Root 判定操作，以根的識別或版本處理競爭。 | Account 的治理名冊，Conversation 的收集政策快照。                                   |
| Entity         | 在其範圍內有持續身分，內容改變後仍可定位原對象。                                               | Project Item、文件區塊、Conversation Candidate。                                    |
| Value Object   | 以語意值及組成比較；由來源定義合法格式、組合及正規化。                                         | ResourceRef、候選欄位、Repository Address。                                         |
| Domain Service | 根據數個值或實體完成純業務判斷，沒有自己的持久生命週期。                                       | IAM 有效 Repository 權限服務。                                                      |
| Domain Policy  | 一條具名的允許、拒絕或轉移規則，可置於聚合、值或純函式。                                       | 保留最後一位有效 Owner、Issue 關係圖的唯一父項與無循環。                            |
| Domain Event   | 來源確認已發生的業務事實。對外有實際消費者時使用具名整合契約。                                 | Repository 的 Issue 指派、關閉與 Workforce 的簽到簽退事實，來源及待送工作原子處理。 |

#### Domain Module Map

現行模組以具有 TypeScript 模型的目錄為準。Human 保留[配置分類](../../docs/domain/resource.model.md#domain-human-model)，不建立空殼模型。契約與共同交易依下列各域的來源說明。

| Context                                                       | Domain Modules                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | 操作與一致性                                               |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| [Gist](../../docs/domain/gist.model.md#model)                 | [publication](../../docs/domain/gist.model.md#domain-publication-cases)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | [契約](../../docs/domain/gist.invariants.md#ports)         |
| [Project](../../docs/domain/project.model.md#model)           | [planning](../../docs/domain/project.model.md#domain-planning-cases)、[repository-link](../../docs/domain/project.model.md#domain-repository-link-cases)、[tracking](../../docs/domain/project.model.md#domain-tracking-cases)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | [契約](../../docs/domain/project.invariants.md#ports)      |
| [Repository](../../docs/domain/repository.model.md#model)     | [actions](../../docs/domain/repository.model.md#domain-actions-cases)、[content](../../docs/domain/repository.model.md#domain-content-cases)、[delivery](../../docs/domain/repository.model.md#domain-delivery-cases)、[discussion](../../docs/domain/repository.model.md#domain-discussion-cases)、[insights](../../docs/domain/repository.model.md#domain-insights-cases)、[issue](../../docs/domain/repository.model.md#domain-issue-cases)、[issue-relation-graph](../../docs/domain/repository.model.md#domain-issue-relation-graph-cases)、[label](../../docs/domain/repository.model.md#domain-label-cases)、[location](../../docs/domain/repository.model.md#domain-location-cases)、[milestone](../../docs/domain/repository.model.md#domain-milestone-cases)、[repository](../../docs/domain/repository.model.md#domain-repository-cases)、[review](../../docs/domain/repository.model.md#domain-review-cases)、[version-control](../../docs/domain/repository.model.md#domain-version-control-cases)、[wiki](../../docs/domain/repository.model.md#domain-wiki-cases) | [契約](../../docs/domain/repository.invariants.md#ports)   |
| [Channel](../../docs/domain/channel.model.md#model)           | [confirmed-item](../../docs/domain/channel.model.md#domain-confirmed-item-cases)、[conversation](../../docs/domain/channel.model.md#domain-conversation-cases)、[endpoint](communication/domain/channel-endpoint-chat-link.aggregate.ts)、[group-binding](../../docs/domain/channel.model.md#domain-group-binding-cases)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | [契約](../../docs/domain/channel.invariants.md#ports)      |
| [Preference](../../docs/domain/preference.model.md#model)     | [localization](platform/domain/preference-localization-interface-locale.vo.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | [契約](../../docs/domain/preference.invariants.md#ports)   |
| [Notification](../../docs/domain/notification.model.md#model) | [daily-digest](../../docs/domain/notification.model.md#domain-daily-digest-cases)、[inbox](../../docs/domain/notification.model.md#domain-inbox-cases)、[reminder](../../docs/domain/notification.model.md#domain-reminder-cases)、[subscription](../../docs/domain/notification.model.md#domain-subscription-cases)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | [契約](../../docs/domain/notification.invariants.md#ports) |
| [Recognition](../../docs/domain/recognition.model.md#model)   | [achievement](../../docs/domain/recognition.model.md#domain-achievement-cases)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | [契約](../../docs/domain/recognition.invariants.md#ports)  |
| [Social](../../docs/domain/social.model.md#model)             | [follow](../../docs/domain/social.model.md#domain-follow-cases)、[profile](../../docs/domain/social.model.md#domain-profile-cases)、[sponsors](../../docs/domain/social.model.md#domain-sponsors-cases)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | [契約](../../docs/domain/social.invariants.md#ports)       |
| [Iam](../../docs/domain/iam.model.md#model)                   | [authorization](../../docs/domain/iam.model.md#domain-authorization-cases)、[identity](../../docs/domain/iam.model.md#domain-identity-cases)、[invitation](../../docs/domain/iam.model.md#model-5)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | [契約](../../docs/domain/iam.invariants.md#ports)          |
| [Organization](../../docs/domain/organization.model.md#model) | [account](../../docs/domain/organization.model.md#domain-account-cases)、[membership](../../docs/domain/organization.model.md#domain-membership-cases)、[ownership](governance/domain/organization-ownership.policy.ts)、[structure](governance/domain/organization-structure-hierarchy.policy.ts)、[username](../../docs/domain/organization.model.md#domain-username-cases)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | [契約](../../docs/domain/organization.invariants.md#ports) |
| [Resource](../../docs/domain/resource.model.md#model)         | [financial](../../docs/domain/resource.model.md#domain-financial-cases)、[information](../../docs/domain/resource.model.md#domain-information-model)、[physical](../../docs/domain/resource.model.md#domain-physical-model)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | [契約](../../docs/domain/resource.invariants.md#ports)     |
| [Workforce](../../docs/domain/workforce.model.md#model)       | [attendance](../../docs/domain/workforce.model.md#domain-attendance-model)、[leave](operations/domain/workforce-leave.aggregate.ts)、[movement](operations/domain/workforce-movement.entity.ts)、[review](operations/domain/workforce-review-request-review.policy.ts)、[scheduling](operations/domain/workforce-scheduling-schedule.aggregate.ts)、[working-time](operations/domain/workforce-working-time-time-interval.vo.ts)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | [契約](../../docs/domain/workforce.invariants.md#ports)    |

靜態跨域引用仍依 [Context Mapping](context-mapping.json)。同步執行、同交易協作與事件投遞另見[具名跨域契約](README.md#具名跨域契約)。Firestore 清冊記錄根集合，子集合、同文件欄位、技術索引及讀取投影的業務語意依來源模型解讀。

### 候選協作

| 待核定供需                                                     | 使用條件                                                                                |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 對話候選 → Resource.Financial 或 Resource.Information 知識條目 | 目的 Actor 從有效來源查證，另發正式操作。若需要失效事件，依具名消費者定義最小公開事實。 |
| Repository.Content → 下游的長期證據保存                        | 只由實際資產所有者提供固定版本，另定保存承諾及停止披露責任。                            |
| 知識條目 → 通知（候選）                                        | 實際派送需求核定後接入，提交及送達各自重驗資格。                                        |

### Actions、Activity 與簽退審核

- 成員從 Actions 或頁首提交本人簽退。既有 Activity 入口呼叫 [Human 用例](../../docs/domain/resource.invariants.md#ports)，不產生 Workflow Run 或工作流程寫權。
- Human 依 IAM 資格與 Repository 作用域判定參與及配對。同次交易記錄場次、配對指標、收據、Repository 事件與必要待投遞工作。
- 提交成功後回覆簽退結果。重送須重驗資格與原收據。
- Repository Activity → Finance：activity.checked-out，失敗可重試
- Finance → Finance：驗原世代、現行資格及庫預算；按場次去重
- 適用時：成功建案
  - Finance → Finance：固定費率，試算不給付
  - 另一位合格 Owner → Finance：審核，核准時指定數量
  - 若：核准且交易成功
    - Finance → Points：原子提交決策、預算消耗及不可變積分交易
    - 註（Repository Activity,Points）：沖銷保留活動及原交易
  - 否則：駁回
    - Finance → Finance：保存決策，不入帳

[Activity 參與投影](operations/application/workforce-project-human-activity.query.ts)僅取 Human 已授權的紀錄欄位。庫存移交尚未啟用，版次發布仍由 Information 持有。未建立對應 Activity 消費者前，作業引用不能推導異動成功。

Activity、收件匣、本人 Points 帳本共用本人查詢。Finance 提供進度與決策，Repository 逐次授權原始時段。[使用者操作](../../docs/domain/resource.invariants.md#domain-financial-governance) · [Actions](../../docs/domain/repository.model.md#domain-actions-cases) · [Activity](../../docs/domain/repository.model.md#scope-20) · [Finance](../../docs/domain/resource.invariants.md#domain-financial-governance) · [Points](../../docs/domain/resource.model.md#domain-financial-points-scope) · [費率與試算](../../docs/domain/resource.invariants.md#domain-financial-governance)

依[移交驗收](../../docs/development/architecture.md#變更與驗收)核對公開識別、歷史讀取、拒絕、並行與重送。切換只留一個寫入權威。

### 交接時的責任矩陣

[職責移交映射](responsibility-transfer.md)逐項記錄已有職責的歸位與首批新用例，以及仍待裁定的合作。

### 建議實施順序與未決事項

各域的現行責任依上方矩陣與來源章程。後續依獨立旅程、依賴成熟度及來源覆蓋推進；資格、保存及更正的擴展須經來源權責方核定，未定政策不授予能力。

### Context Mapping Patterns

| 模式                  | 在本專案的採用原則                                                                              |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| Published Language    | 跨域使用提供方公開詞彙及契約；現有 IssueClosed 為明確例子                                       |
| Open Host Service     | 以實際公開用例及契約提供能力；不因此新增服務或網路層                                            |
| Customer–Supplier     | 消費需求透過來源公開契約協調；需有具體雙方關係才標記                                            |
| Partnership           | 需要共同維護的業務不變量須共同協調，例如 IAM 邀請核銷與 Repository 角色授予；不等於共享私有模型 |
| Anti-Corruption Layer | 外部或其他模型的語意不相容時在邊界翻譯；按需建立，不為模式完整新增層                            |
| Conformist            | 消費方可直接採用來源語意時按需使用；不得放棄自身不變量                                          |
| Shared Kernel         | 僅在雙方確實共同維護同一穩定模型時採用；core/ 不自動等於 Shared Kernel                          |
| Separate Ways         | 無共享業務事實或協作需求時保持獨立                                                              |

具名現行案例：IAM 邀請核銷與 Repository 角色授予共用交易，屬 Partnership。Account 與 Access 維護有效 Owner，Financial 與 Points 共同提交預算，兩者分別屬 IAM、Resource 內部協作；Repository 的 IssueClosed 事件及 Resource.Information 的固定 File Revision 公開契約採 Published Language，Resource.Information 的具名固定證據查詢提供 Open Host Service 語意。來源與消費端仍保有各自不變量。其餘關係依實際協作證據裁定，未標記不代表缺少邊界。上述模式不新增靜態匯入許可。同步、交易、事件是 Runtime 協作方式，與 Context Mapping Pattern 不同。關係可雙向供需，但不得形成靜態依賴循環。

## Evolution（演進決策）

- **MUST** 新增能力先辨識業務目的、子域、來源事實、通用語言與不變量，再決定由既有 Context 承擔、跨域協作或新增 Context。以 [七項業務操作語意](README.md#七項業務操作語意) 及來源章程形成可驗證用例。
- **MUST** 新增、拆分或合併 Context 時，說明語意差異、資源與事實所有權、變更原因、一致性邊界、跨域契約、現況與目標及驗收證據。先核對實際消費者，不因新頁面、技術、CRUD、集合或模式名稱而劃域。
- **MUST** 戰略邊界改變時同步維護本文件、來源章程與詞彙，並依實際變更更新具名協作規格、集合清冊及直接匯入登記；遵守現行架構、資料政策與最小充分驗收。
- **SHOULD** 優先在既有 Context 內新增具名 Domain Module；只有語意、責任或演進邊界確實需要獨立時才拆分。產品價值變動可調整子域分類，但不自動要求重構程式。
- **MUST NOT** 把目標分類、保留目錄、概念圖或文件更新當作已交付功能、已通過驗收或新增匯入權限的證據。

決策方向：Business（問題及事實）→ Architecture（Context、模型、Port 與契約）→ Technology（Adapter 與原生能力）→ Verification（行為及必要架構證據）。

## 邊界複核

下表依[來源章程](README.md#領域文件閱讀索引)列出各域的不變量與後續驗證問題。歷次移交見[職責移交映射](responsibility-transfer.md)。

| Context      | 可識別的業務所有權與獨立不變量                                                       | 判定與後續問題                                                                               |
| ------------ | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| IAM          | 身分、當前資格、邀請版本、世代及單次核銷；來源授權與核銷共同提交                     | 不擁有名冊；刪除工作仍須協調各來源清理。                                                     |
| Organization | 三種帳戶、企業與組織名冊、Team 及版本；最後有效 Owner 不可移除                       | IAM 查詢有效資格，Organization 持有名冊、世代及治理寫權。                                    |
| Repository   | 來源庫、Issue、Discussion、Wiki、固定提交、分支與庫內 Actions。公告及來源資格        | 保留；庫內版本與 Resource.Information 原檔版次仍不同模型，需另驗證分支化範圍。               |
| Project      | Item 身分、收錄、欄位與視圖；收錄／解除不改來源 Issue                                | 保留；草稿轉正需要 Repository 來源建立與 Item 同提交。                                       |
| Resource     | Financial（含 Points）、Information；Physical 僅候選，Human 與 Intangible 僅投入分類 | 保留；檔案保存與知識驗證分屬不同聚合，財務與帳本不變量依共同交易驗證，Wiki 仍歸 Repository。 |

### 靜態依賴與執行期協作

[直接匯入登記](context-mapping.json)記錄跨域靜態依賴，各域的集合清冊記錄持久化所有權。執行期協作另依 Bootstrap 接線、來源用例與交易驗收核對。

| 具名協作                                             | 必須維持的契約                                                                       | 來源與既有驗收                                                                                                                                                                                                                                                                                                                       |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Repository 生命週期／移轉與 IAM、Project             | 同交易重驗 Owner／版本，查有保存義務的來源、讀後再清理、拒絕不留異動                 | [Repository Adapter](./collaboration/adapters/outbound/persistence/repository/firestore/repository-main.server.ts)、生命週期、移轉                                                                                                                                                                                                   |
| Project 草稿轉正 → Repository                        | 共用 Scope、雙端資格、重送不建立第二個 Issue                                         | [Project Adapter](./collaboration/adapters/outbound/persistence/project/firestore/project-main.server.ts)、轉正                                                                                                                                                                                                                      |
| IAM.Access 邀請 → Organization／Repository           | Application 裁定邀請狀態；授權及核銷同提交                                           | [邀請用例](governance/application/iam-access-invitation.command.ts)、邀請驗收                                                                                                                                                                                                                                                        |
| Resource.Information／Resource.Financial             | 固定版次、當前來源讀權及各用途政策分開；拒絕不產生新事實                             | 來源跨域驗收                                                                                                                                                                                                                                                                                                                         |
| Repository Event → Recognition／庫內收件匣與 Actions | 來源事實及待送同提交，訂閱端獨立語意、冪等重送與撤權                                 | [訂閱接線](../bootstrap/events/bootstrap-repository-event-bus.server.ts)、事件重試                                                                                                                                                                                                                                                   |
| Channel → Repository                                 | 有效綁定及世代、收集用途與派送資格分開                                               | 群組通知、Conversation                                                                                                                                                                                                                                                                                                               |
| Resource.Financial ↔ Points ledger（同域）           | 預算消耗、財務意圖及帳本異動同交易；直接入口不得繞過已啟用預算治理，拒絕不留部分異動 | [Finance 用例](operations/application/resource-operate-disbursement.command.ts) · [Points 用例](operations/application/resource-operate-points.command.ts) · [Finance Port](../../docs/domain/resource.invariants.md#domain-financial-ports) · [Points Port](../../docs/domain/resource.invariants.md#domain-financial-points-ports) |

此項整併保留資料結構、歷史、業務政策與部署邊界。Bootstrap、跨域操作及 Adapter 的執行期耦合仍須沿具名用例驗證。

### 待驗證優先序

依業務不變量、授權風險及重複責任排序。以下為長期複核條件。已確認缺口及進度見[遷移計畫](../../docs/development/refactoring.md#尚未完成)。保留現行 Context，僅在實際消費者、獨立語意及一致性證據支持時調整；不以目錄數量或模式完整度作為目標。

| 優先級 | 複核範圍                                                       | 最小充分驗收                                                                                                                                                                                |
| ------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0     | Finance／Points、IAM／來源資源                                 | 預算守恆與帳本原子性；直接與共同交易入口、沖銷、重送、撤權、最後有效 Owner、邀請與 Grant；拒絕及並行不得產生非法狀態或部分寫入。                                                            |
| P0     | Aggregate Boundary／TransactionScope                           | 由各來源模型列出必須共同成立的不變量、身分、版本、寫入及競爭範圍；代表性正式入口驗證回滾、衝突及重送。共同交易不等於合併 Aggregate。                                                        |
| P1     | Runtime Context Mapping／Bootstrap／Adapter                    | 追蹤實際消費者、來源公開契約、同步讀取、共同交易及事件；區分接線與業務決策，確認沒有隱性寫入、授權或不變量所有權。涵蓋 Repository 生命週期、Content／收件匣及固定證據協作。                 |
| P1     | Repository／Account Domain Module；Project／Content 的重疊能力 | 依語意、生命週期與不變量核對模型是否具有獨立責任；查重複事實及權威寫入。Task、Calendar、Announcement 依本文件既有退役門檻逐項裁定，不提前搬移資料。                                         |
| P1     | Ubiquitous Language 與跨域模型                                 | 對照來源模型的業務用語 及實際公開契約；Owner、Account、Authorization、Run、Version、Claim 等只在跨域歧義處限定語意或翻譯，不強制統一不同模型。                                              |
| P2     | Repository Actions、文件重複                                   | 資源查詢沿用來源讀取模型；只有實際獨立口徑、生命週期或消費需求才擴展。庫內 Workflow Run 與跨庫 Issue 收據分別保有來源責任，不提前抽取通用引擎；導覽引用權威清冊，不重複維護數量與業務規則。 |

使用 [AST 架構檢查](../../docs/development/verification/ast.md) 驗證靜態與契約邊界，使用 [驗收入口](../../docs/development/workflow/pnpm.md#驗收入口) 及各域既有測試驗證行為。逐項記錄實際範圍、基準、結果及未覆蓋條件；未執行的驗收保持待驗證。具體問題回到來源章程、模型或 Port 維護，不另建通用審查框架或平行事實清冊。

## 現況取證

[LINE 群組助理](./communication/adapters/inbound/line/line-group-events.adapter.ts)只將有效 Bot 提及中的一般文字轉成現有問答意圖。Repository 在私訊前重驗收件人、政策與版次。群組只取得交付狀態。

Channel.Conversation 的[歷史問答](communication/application/channel-answer-conversation.query.ts)檢索文字與已授權的附件解析內容，並保留窗口媒體問答。模型在交易外推論，交付前重新核對政策與引用。

合成評估透過 Repository 問答操作觀察檢索、回答、引用與拒答，只輸出彙總與案例編號。

Repository 以已確認事項回答含完整標題的問題。

問答按來源時間排序，已確認事項遇後續變動提示核對。

歷史檢索補查同群同政策的關鍵詞與本機概念向量索引。

Repository 的私人搜尋僅在本人驗證後合併明選群組，LINE 成員只能查核准公開事項。

Repository 在有效政策交易內修復歷史索引。

語意檢索由 Repository 選用，模型與資料庫查詢在交易外完成。

群組別名與規則共用候選審核，確認後參與 Repository 問答。

LINE 私聊指令透過 Repository 交易讀寫個人筆記，交付前逐群重驗。

Channel.Conversation 在同一授權快照內[檢索歷史文字](communication/application/channel-search-evidence.query.ts)，沿用既有證據讀取 Port。

Channel.Conversation 持有[群組訊息證據](communication/domain/channel-conversation-evidence.service.ts)。每個 Bot、群組及政策世代各自保存歷史，最近處理窗口上限 100 則。歷史查詢須重新核對儲存庫、操作者、有效綁定與期限。

Channel.Conversation 的 Conversation 決定可引用的證據、候選變更與私訊資格。[AI Adapter](./communication/adapters/outbound/integrations/integrations-conversation-providers.server.ts) 投影必要欄位並轉換模型失敗。[LINE Adapter](./communication/adapters/outbound/messaging/line/messaging-conversation-response.server.ts) 依原事件派送，Infrastructure 負責供應商格式、重送期限與接受證明。

Channel.Conversation 判定附件政策並在提交時重驗 Repository 來源授權。[輸出 Adapter](./communication/adapters/outbound/integrations/integrations-conversation-media.server.ts) 依歸檔及解析用途轉換結果。[LINE 下載](../infrastructure/integrations/line/messaging/group/line-conversation-content.server.ts) 與 [AI 解析](../infrastructure/integrations/openai/files/openai-documents.server.ts) 與 [音訊轉錄](../infrastructure/integrations/openai/audio/openai-transcription.server.ts) 各自解讀供應商協定及錯誤。

以 [全域文件矩陣](README.md#領域文件閱讀索引) 查各域的現行／候選定位與七類文件。從 [LINE Conversation 接線](../bootstrap/operations/line-messaging/line-messaging-line-conversation.server.ts)回查[已確認投影](communication/domain/channel-confirmed-item-confirmed-tools.service.ts)、[摘要用例](communication/application/channel-summarize-conversation.command.ts)與 [Firestore Adapter](./communication/adapters/outbound/persistence/channel/firestore/channel-conversation.server.ts)。

[LINE 設定](../interfaces/routes/api/line/group-notifications/route.ts)與 [Webhook](../interfaces/webhooks/line/route.ts)是現行接入。快照世代、期限、附件解析與候選決定依 [現行交易文件](../../docs/design/line/ARCHITECTURE.md)，佐以 Webhook 測試、群聊整合測試與正式瀏覽器旅程。其餘既有能力證據由各候選章程連至來源模型、契約及測試。上述案例支撐現行判定，候選的目標驗收依各 Port 執行。

Channel.Conversation 持有[群組每日推論預算](communication/domain/channel-conversation-daily-budget.vo.ts)，Account 與 IAM 提供身分和資源授權，外部模型費率換算及帳本持久化由 Infrastructure 實作。

## 文件權威與驗收

| 需要回答的問題                             | 權威                                                                               |
| ------------------------------------------ | ---------------------------------------------------------------------------------- |
| 為何劃分子域與 Context？                   | 本文件                                                                             |
| Context 的精確業務語意、規則、狀態及交付？ | [領域文件索引](README.md#領域文件閱讀索引)所列章程、詞彙、模型、操作規格及來源程式 |
| 構件安置、具名協作及六邊形依賴？           | [README](README.md) · [現行架構](../../docs/development/architecture.md)           |
| 哪些直接跨域 import 被允許？               | [context-mapping.json](context-mapping.json) 與架構檢查                            |
| 哪些集合由來源持有？                       | [集合清冊](collections.json)                                                       |
| 開發治理及驗收？                           | `AGENTS.md` · `../../AGENTS.md`                                                    |

維護時核對 Context 清冊、來源章程、關係與現有實作證據；文件更新以範圍、連結及語意一致性驗收，程式或依賴變更另依適用命令驗收。架構背景見 [基礎模型指南](../../docs/development/foundations/foundational-models.md)。

Project 提供專案身分與所有權，IAM 判定管理資格，Channel 維護群組配對。 [群組綁定設計](../../docs/design/line/SPEC.md)

## Target partition under ADR-0003

[Strategy register](strategy.json) defines L2 membership and design maturity. The existing subdomain table classifies current capabilities by business value. Core, Supporting and Generic are strategic roles independent of L2. See [proposals](responsibility-transfer.md) for the actual decisions, retained writers and acceptance tests.

| L2 charter                               | L3 example   | L4 decision family  | L5 model and test                                         |
| ---------------------------------------- | ------------ | ------------------- | --------------------------------------------------------- |
| [Governance](governance/AGENTS.md)       | Organization | Membership          | Membership removal cannot restore an old owner assignment |
| [Collaboration](collaboration/AGENTS.md) | Repository   | Issue relationships | Dependency graph rejects a cycle                          |
| [Operations](operations/AGENTS.md)       | Workforce    | Working time        | An interval contributes at most once                      |
| [Engagement](engagement/AGENTS.md)       | Recognition  | Achievement         | One award per qualifying occurrence and rule scope        |
| [Communication](communication/AGENTS.md) | Channel      | Group binding       | Prior incarnation cannot authorize a recreated scope      |
| [Platform](platform/AGENTS.md)           | Preference   | Localization        | Only the expected account may choose its language         |
