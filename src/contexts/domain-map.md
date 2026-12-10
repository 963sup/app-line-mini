# Domain Map（領域地圖）

**閱讀範圍：** 現行所有權用於日常開發；標記候選、目標或建議的內容僅用於經核定的設計或遷移任務。候選章程及建議順序不授予實作、資料移轉或依賴權限。

本文件是 DDD Strategic Design 的權威：定義業務問題空間、子域分類、界限上下文及戰略協作關係。從業務目的與不變量推導架構，不以 UI、資料表、SDK 或目錄數量反推領域。

具體業務規則依各 Context 的 CONTEXT.md、language.md 及來源模組規格；程式安置與具名協作契約依 [README](README.md)，直接跨域匯入依 [context-mapping.json](context-mapping.json) 與現行架構檢查。本文件不新增匯入權限，也不宣布尚未交付的能力已完成。

## Domain（領域）

企業業務資源治理與協作（Business Resource Governance and Collaboration）。

使使用者與系統在可信身分、明確資源歸屬、存取資格及業務規則下，管理工作、合約與履約、協作內容及其狀態與事件。Repository 提供來源資源的預設歸屬及協作邊界；Project 組織工作；Contract 管理權利義務及履約事實。LINE MINI App、Messaging API、Web、HTTP 與 RPC 是交互入口，不是領域本身。

工程業務是適用場景之一，不因此將所有業務資源限定為工程案件。GitHub 的資源與協作語意可供參考，但不代表需複製程式碼版本控制或所有 GitHub 功能。未建模的 ERP、人資、採購等能力不因本文件而成為交付承諾。

## Problem Space 與 Solution Space

| 概念 | 定義 |
| --- | --- |
| Domain | 系統要解決的整體業務問題 |
| Subdomain | 依業務目的與能力拆分的問題空間 |
| Business Capability | 使用者或組織從可識別操作取得業務結果的能力，例如管理履約基準或收錄工作。一個能力可以經多個 Context 協作交付。 |
| Core Domain | 對產品核心價值及差異化有直接貢獻的子域 |
| Supporting Subdomain | 支撐核心能力、需要本產品特定規則但非主要差異化來源的子域 |
| Generic Subdomain | 可由通用業務能力或標準服務充分滿足的子域 |
| Bounded Context | 一套通用語言、模型、事實所有權與公開契約一致成立的解決方案邊界 |
| Context Map | 上下文之間的業務事實供需、語意翻譯及協作關係 |
| Domain Module | 在同一 Context 內，依共同業務目的、語言及不變量聚合模型與規則。單一模組可包含一個或多個 Aggregate，也可只包含查詢政策。 |

子域與 Context 不必一對一；一個 Context 可承擔數個相關子域能力，一個子域也可由數個 Context 協作完成。Context 不等於 Firestore 集合、Aggregate、Domain Module、部署單元或路由。分類是產品戰略決策，不是程式品質、技術重要性或安全風險的排序。

## Subdomain Mapping（子域分類與映射）

下列為目前產品定位採用的戰略基準；分類可隨經驗證的產品價值與業務需求演進，不直接觸發程式搬移。

| 子域 | 分類 | Context／實現邊界 | 分類理由 |
| --- | --- | --- | --- |
| 業務資源管理 | Core | Repository | 提供來源資源、穩定識別、歸屬及協作邊界 |
| 工作規劃與協作 | Core | Project；Repository 提供來源工作 | 跨資源組織工作並保留來源所有權 |
| 合約與履約治理 | Core | Contract；Repository 提供證據與工作來源 | 權利義務、履約基準與驗收事實是差異化業務能力 |
| 帳戶與組織治理 | Supporting | Account | 供應帳戶、組織及所有者結構 |
| 存取與權限治理 | Supporting | IAM | 維護本產品的資源存取與成員、角色規則；屬安全關鍵能力 |
| 業務交互治理 | Supporting | Interaction | 維護外部介面綁定、能力、訊息政策與交互結果 |
| 業務通知管理 | Supporting | Notification | 依來源事實、接收資格與訂閱傳達資訊 |
| 業務資源探索 | Supporting | Explore | 依授權提供來源資源的發現與查詢 |
| 對話理解與證據把關 | Core（候選）       | Interaction 現行能力；Conversation 目標                              | 讓非結構化聯繫能轉化為可核對、可撤回的業務意圖            |
| 業務流程自動化     | Supporting（候選） | 現行 Repository Actions 及各自有用例；Automation 目標                | 具名跨資源重複作業需要可約束的委派與結果                  |
| 受治理的內容資產 | Supporting（候選） | 現行 Repository、Account、Project 與 Interaction 各自管理內容；Content 目標 | 獨立保管用途具版控、重用與保存生命週期 |
| 業務度量與解釋     | Supporting（候選） | 現行各來源統計；Analytics 目標                                       | 跨來源指標需要另有口徑、覆蓋及可解釋性                    |
| 行程承諾與時間協調 | Supporting（候選） | Interaction 行程投影、Repository Milestone 等日期來源；Schedule 目標 | 可承諾、改期或撤銷的時段與工作期限各由不同責任決定        |
| 費用核銷與結算     | Supporting（候選） | Interaction 費用投影；Finance 目標                                   | 支出、核准與實付需可查證的不同決定                        |
| 可驗證的知識策展   | Core（候選）       | Repository Wiki、Interaction 問答等為參考來源；Knowledge 目標        | 讓團隊持續查閱經驗證且能停止披露過時來源的主張            |
| 身分驗證 | Generic | Firebase Auth 等技術服務；非獨立 Context | 通用憑證驗證可由成熟平台提供，業務授權仍屬 IAM 與來源用例 |
| 訊息傳輸 | Generic | LINE 等傳輸 Adapter；非獨立 Context | 通用訊息交付不決定接收資格、群組政策或業務意圖 |

Generic 指通用問題，不指 SDK 本身是子域。Firestore、TanStack、OpenAI API、Vercel 等是技術實現手段，不能僅因使用這些服務而建立 Context。Interaction 與 Automation 若經產品驗證成為主要競爭優勢，可重新評估分類。

## Bounded Contexts（界限上下文）

領域地圖共列 15 個 Context，其中 8 個已承擔現行業務責任，7 個仍在候選設計階段。各域的交付狀態與章程見[領域文件閱讀索引](README.md#領域文件閱讀索引)。

以下清冊統一維護現有 Context 的戰略責任及排除邊界；詳細資源、用例與交付狀態以來源章程為準。

| Context | 主要事實與責任 | 不擁有的相鄰事實 | 來源章程與詞彙 |
| --- | --- | --- | --- |
| Account | 帳戶、組織名冊與 Team、直接 Owner、Profile、Follow、個人成就 | IAM 資格政策與授權決策；來源資源內容 | [章程](account/CONTEXT.md) · [詞彙](account/language.md) |
| IAM | 資格異動政策、有效角色評估、存取決策、邀請及邀請核銷 | Account 名冊與直接 Owner、Repository 角色紀錄、來源資源業務規則 | [章程](iam/CONTEXT.md) · [詞彙](iam/language.md) |
| Repository | 儲存庫與來源資源（Issue、Discussion、Wiki、File、Label、Milestone 等）、庫內 Actions、來源事件 | Project 收錄與視圖、Contract 履約結果、通知收件匣 | [章程](repository/CONTEXT.md) · [詞彙](repository/language.md) |
| Project | 專案容器、項目收錄、草稿、已儲存視圖及專案連結 | 被收錄 Issue 的來源事實與來源授權 | [章程](project/CONTEXT.md) · [詞彙](project/language.md) |
| Contract | 合約當事人、權利義務、履約標的、生效基準、證據引用、Issue Trace | File Revision 原始證據及 Issue 來源狀態 | [章程](contract/CONTEXT.md) · [詞彙](contract/language.md) |
| Notification | 個人收件匣狀態、訂閱、通知派送資格 | 來源事件、外部群組綁定及訊息傳輸協定 | [章程](notification/CONTEXT.md) · [詞彙](notification/language.md) |
| Interaction | 外部介面綁定、能力、交互紀錄、群組訊息政策、摘要及來源候選決策 | 來源資源業務操作、Notification 派送政策、LINE SDK 協定 | [章程](interaction/CONTEXT.md) · [詞彙](interaction/language.md) |
| Explore | 依授權探索、搜尋與瀏覽資源；索引及選集依交付狀態 | 來源資源權威、來源授權與業務狀態 | [章程](explore/CONTEXT.md) · [詞彙](explore/language.md) |
| Conversation（候選） | 收集授權與來源、候選、人工決策與失效                                                           | 外部綁定、目的領域的正式資料                           | [章程](conversation/CONTEXT.md) · [詞彙](conversation/language.md) |
| Automation（候選）   | 跨資源工作流程、委派觸發及執行結果                                                             | Repository Actions、各來源用例、LINE 交付與技術租約    | [章程](automation/CONTEXT.md) · [詞彙](automation/language.md)     |
| Content（候選）      | 明示接收的新用途內容資產、固定版次、重用及保存                                                             | Repository File、Contract 履約認定及知識發布           | [章程](content/CONTEXT.md) · [詞彙](content/language.md)           |
| Analytics（候選）    | 跨來源度量口徑、聚合結果與資料覆蓋                                                             | 來源業務事實、財務對帳及 Explore 搜尋                  | [章程](analytics/CONTEXT.md) · [詞彙](analytics/language.md)       |
| Schedule（候選）     | 正式行程、時段與適用的協調規則                                                                 | 期限、聊天提案、Notification 派送時間                  | [章程](schedule/CONTEXT.md) · [詞彙](schedule/language.md)         |
| Finance（候選）      | 正式費用、核銷決定、經核對的結算事實                                                           | 聊天報帳列、履約認定、外部金流                         | [章程](finance/CONTEXT.md) · [詞彙](finance/language.md)           |
| Knowledge（候選）    | 主張、證據驗證、策展分類、發布與撤回                                                           | Wiki 修訂、群聊摘要、附件原檔、搜尋索引                | [章程](knowledge/CONTEXT.md) · [詞彙](knowledge/language.md)       |

單一事實由來源 Context 維護，IAM 評估存取資格，來源用例維護業務政策。衍生索引、通知、畫面、快取與引用不得取得來源事實所有權。實際持久化根集合依各 Context 的 firestore-collections.json；不得由此表推定每個事實各有獨立集合或交易。

## 統一治理模型

產品以 GitHub 的個人帳戶、組織所有權、資源範圍授權與協作旅程為基準。個人使用者代表自己或在獲授權時代表組織。資源具有一個來源所有者和可追溯的作用域。Enterprise 聚合組織治理；現行 Repository 與 Project 的所有者是 User 或 Organization。[GitHub 帳戶類型](https://docs.github.com/en/get-started/learning-about-github/types-of-github-accounts) · [GitHub 資源角色](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization)

| 概念 | 事實與權威 |
| --- | --- |
| Actor | 信任邊界以已驗證身分解析操作者。現行 LINE 的渠道和 Subject 經 Account 綁定到平台 UID；委派若採納，另記實際執行 Actor 與原操作者。 |
| Resource、Owner | 來源 Context 持有資源身分、當前 Owner、狀態與原始事件。父資源的歸屬定義其子資源作用域；收錄或引用保留來源所有權。 |
| Membership、Owner | Account 持有名冊與直接 Owner。同帳戶內仍在籍的直接 Owner 才有治理資格。成為成員提供可評估的名冊事實，各資源採自己的操作政策。 |
| Role、Permission、Grant | Role 是對應能力的名稱，Permission 是具名動作可否執行，Grant 是來源範圍提供的授權事實。Account 持有組織及 Team 事實；Repository 持有庫的角色指派。IAM 依當前事實評估。 |
| Action、Authorization、Policy | 先解析實際資源與具名操作，向 IAM 與來源公開契約查資格，再由來源用例驗證政策。跨域命令逐端按用途判定；摘要授權只能取得摘要。 |
| State、Event | 唯一來源驗證版本與業務不變量，再原子提交必要變更。已成立事實提供具名事件；派送、索引、分析及收錄各擁有自己的衍生狀態。 |

實作使用 [IAM 名稱空間政策](iam/domain/authorization/effective-owner.ts) 及[來源 Repository 權限](iam/domain/authorization/can-read-repository.ts)。Bootstrap 載入 Account 名冊及資源事實，交易內按來源契約重驗。Project 草稿轉正同時要求 Project 管理與 Repository 建立 Issue，來源與 Item 在同一交易成立。[0010](../../docs/decisions/README.md#decision-0010)

## Context Map（上下文關係）

[Context Map 圖](../../docs/architecture/context-map.svg)呈現現行事實所有權、業務供需和候選邊界。

以下以「提供方／共同協作者 → 消費方／共同協作者」描述業務語意供需，不代表靜態 import 或固定執行順序。僅整理章程與既有具名協作，不宣告新增接線。

| 提供方 | 消費方或協作者 | 供需事實及邊界 |
| --- | --- | --- |
| Account ↔ IAM | 雙方 | 帳戶與組織結構、成員資格及 Owner 治理；共同維持有效 Owner 不變量 |
| Account | Repository、Project | 所有者類型、存在性及版本；寫入交易依既有契約查核 |
| Account、IAM | Interaction | 帳戶與組織識別、管理資格；Interaction 判定綁定與能力 |
| Repository、Project ↔ IAM | 雙方 | 來源容器提供當前歸屬、可見性與授權事實；IAM 提供資格決定，來源命令決定可提交的轉移。 |
| IAM | Account、Repository | 同交易核銷：IAM 驗本次邀請的狀態與世代，Account 或 Repository 寫入各自的授權事實，結果與授權共同成立。 |
| IAM | Notification、Explore | 當下來源授權；撤權不因通知或搜尋索引延遲而失效 |
| Repository | Project | 來源 Issue 與穩定識別；Project 收錄不移轉來源事實 |
| Repository | Contract | Repository 歸屬、授權、File Revision 證據與 Issue 工作追溯。合約詳情以同一快照解析來源讀權、基準及追溯；履約認定屬 Contract |
| Repository | Account | 已提交的 `issue.closed` 經事件訂閱送交 Account 判定首次完成成就。Repository 自己的 Actions Run 有獨立消費結果。[訂閱組裝](../bootstrap/events/repository-event-bus.server.ts) |
| Repository | Notification | Issue 指派及關閉等已定義來源事件；消費方依當下資格處理 |
| Interaction | Notification | 外部群組綁定與有效能力；通知派送資格屬 Notification |
| Repository、Project、Account | Explore | 來源查詢、可見資源與公開摘要。Repository 提供跨帳戶直接授權的最小摘要；Explore 維護搜尋語意 |
| Project（候選協作） | Notification | 啟動 Project 事件通知前須核定事件與消費者；涉及來源項目時須重驗讀權。現行指派與關閉通知的來源是 Repository |
| Interaction | Repository | 同步指派渠道已解析的出勤意圖。Repository 重新判定活動資格及場次，Interaction 保存交互結果。群聊候選確認依現行 Interaction 政策維護。 |

詳細授權、交易、事件交付與測試依 [具名跨域契約](README.md#具名跨域契約) 及各來源章程。候選方案的協作與實施判準如下。

### Domain Module 邊界審查

先追蹤 Actor 透過 Action 作用於哪個 Resource。Authorization 讀當下資格；Policy 裁定允許的 State；Event 表達已成立且具業務意義的變更。要一起維持的不變量決定提交範圍；可獨立發展的語意決定模組。跨域資料形狀經公開契約或消費方 Port 翻譯，持久化、傳輸及外部排程由 Adapter 實作。

| 戰術構件 | 判定依據 | 現行例子 |
| --- | --- | --- |
| Aggregate | 為維持一組不變量而需要共同提交的狀態。透過 Aggregate Root 判定操作，以根的識別或版本處理競爭。 | Account 的治理名冊，Contract 的固定基準，Interaction 的政策世代。 |
| Entity | 在其範圍內有持續身分，內容改變後仍可定位原對象。 | Project Item、Contract Item、Conversation Candidate。 |
| Value Object | 以語意值及組成比較；由來源定義合法格式、組合及正規化。 | Contract Evidence、候選欄位、Repository Address。 |
| Domain Service | 根據數個值或實體完成純業務判斷，沒有自己的持久生命週期。 | IAM 有效 Repository 權限服務、Explore 標題比對及排序。 |
| Domain Policy | 一條具名的允許、拒絕或轉移規則，可置於聚合、值或純函式。 | 保留最後一位有效 Owner、Issue 關係圖的唯一父項與無循環。 |
| Domain Event | 來源確認已發生的業務事實。對外有實際消費者時使用具名整合契約。 | Repository 的 Issue 指派、關閉和出勤事實，來源及待送工作原子處理。 |

#### Domain Module Map

現行的程式分組以路徑或具名符號標示。已存在業務但尚未需要獨立 Domain 程式目錄的能力，沿用其來源用例。候選分組只描述模型，接線需依各域的決策條件。

| Context | 業務能力與 Domain Module | 一致性邊界、現行所有權與協作 |
| --- | --- | --- |
| [Account](account/model.md) | `identity` 身分綁定；`ownership` 名冊與 Owner；`team` 團隊、企業歸附及連結；`profile` 資料與狀態；`follow` 追蹤；`gist` 個人庫；`sponsors` 刊登、收藏；`achievement` 首次成就。Directory 組合讀取。 | 帳戶治理以帳戶版本守住名冊與 Owner 交集；歸附由組織寫入並核對企業端。身分綁定、Gist 版本／容量、追蹤配對、刊登／收藏及徽章各自有範圍。消費 Repository 的關閉事實。 |
| [IAM](iam/model.md) | `authorization` 存取評估；`membership` 成員與 Team 資格異動；`access-invitation` 邀請與核銷。 | 資格從來源事實計算。Account 寫名冊，Repository 寫庫角色，IAM 管邀請與 attempt。核銷與來源 Grant 同交易。 |
| [Repository](repository/model.md) | `repository` 庫與歸屬、存取指派；`issue` 工作與證據；`issue-relation-graph` 父子／依賴；`discussion` 討論與答案；`label` 標籤；`milestone` 里程碑；`file` 文件版次；`wiki` 頁面版次；`activity` 出勤；`contribution`、`pulse` 依來源統計；`actions` 流程與 Run。星標與私人清單沿用具名用例。 | 容器、Issue、討論、檔案及 Wiki 依各自識別與版本；關係圖以類型版本同步多端；出勤按作用域與參與者保護唯一開放場次。Repository 提供 File／Issue、發布指派／關閉／出勤事實。 |
| [Project](project/model.md) | `project` 容器；`project-item` 規劃收錄及草稿；`project-view` 視圖；`repository-link` 同 Owner 導覽。 | Item 原身分在轉正交易中保留；建立來源 Issue 需目的庫資格。視圖按設定版本，清單按看得見的來源投影。導覽連結的同 Owner 條件獨立於跨庫收錄。 |
| [Contract](contract/model.md) | `contract` 合約基準，含標的與證據；Issue Trace 由具名關係用例維護。 | Contract 的登錄與修訂使用版本及收據；Evidence 固定引用同庫 Repository 檔案版次。Trace 維護標的配對，來源 Issue 的關閉不形成履約結果。 |
| [Notification](notification/model.md) | `inbox` 收件匣；`delivery` 群組派送政策；Repository Watch 沿用訂閱接線。 | 收件者／庫／Issue 識別通知串，Watch 以收件者與庫識別。Repository 發布事件；Interaction 提供綁定及能力；通知端管理資格與自己的結果。 |
| [Interaction](interaction/model.md) | `binding` 群組綁定；`capability` 渠道能力；`interaction` 渠道意圖及分派；`conversation` 收集、附件與候選審核；`confirmed-item` 事項投影／完成；`daily-digest` 個人摘要。 | 綁定以資源世代與群組事件作用域查核。會話來源、候選、確認及摘要訂閱依當代政策狀態協調。Repository 保有正式出勤，候選設計仍依 0001。 |
| [Explore](explore/model.md) | `discovery` 資源探索，提供搜尋與瀏覽的標題比較、比對及排序。 | 無寫入聚合；依 Account、Repository、Project 的有權來源即時組合。 |
| [Conversation](conversation/model.md) 候選 | 來源證據、候選審核。 | 在同一收集世代裁決來源可用性與受審版次。Interaction 是現行寫入方。目的命令重新授權。 |
| [Automation](automation/model.md) 候選 | 流程定義、執行歷程。 | Workflow 版本固定條件及委派；Run 以來源事件和流程版次定位。目的效果與技術租約各有生命週期。 |
| [Content](content/model.md) 候選 | 資產與版次。 | Asset 維持不可變 Revision 與保存／清除防護；新用途需明示接收，現行 File 由 Repository 持有。 |
| [Analytics](analytics/model.md) 候選 | 指標計算及觀測。 | 值與純計算服務從有權來源及覆蓋證據推導，首切片無持久根。 |
| [Schedule](schedule/model.md) 候選 | 單次正式安排。 | 行程根裁定版本及時段；議程重疊限當前讀者可見的安排。期限及聊天日期由原來源維護。 |
| [Finance](finance/model.md) 候選 | 費用申請與核銷。 | Claim 根保護同版次的一次有效核銷；原幣與收據版次是值。結算依另案證明。 |
| [Knowledge](knowledge/model.md) 候選 | 策展、驗證與發布。 | Entry 根維護修訂及其驗證、發布決定。必要證據失效阻止披露；Wiki、File 各有自己的版次。 |

靜態跨域引用仍依 [Context Mapping](context-mapping.json)。同步執行、同交易協作與事件投遞另見[具名跨域契約](README.md#具名跨域契約)。Firestore 清冊記錄根集合，子集合、同文件欄位、技術索引及讀取投影的業務語意依來源模型解讀。

### 候選協作

以下為業務供需的目標，所有箭頭在各切片核准及驗收後才可能接線。資料仍採現行所有權。接線以提供者公開契約或消費者的出站能力需求，由 Bootstrap 轉接。順序是資訊供需，直接匯入仍依現行映射。

| 上游 → 下游                                                           | 模式及傳輸                                                                      | 事實、授權、一致性與失敗                                                                                                                                                                  |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account、IAM、Repository → 有關的候選用例                             | Open Host Service，同步                                                         | 帳戶及組織歸屬、原資源資格與範圍。每次使用及提交重查適用資格，找不到或撤權即拒絕。不複製角色或擁有者狀態。                                                                                |
| LINE → Interaction → Conversation                                     | Anti-Corruption Layer，驗簽輸入及同步確認綁定                                   | LINE 渠道和群組事實經 Interaction 解析。Conversation 判定用途授權、來源狀態與審核。不明作者、離群、綁定世代不符停止收集。                                                                 |
| Conversation → Repository 工作／Schedule／Finance／Content／Knowledge | Open Host Service 加目的語意翻譯，同步查證；未來最小 Published Language 事件    | 候選確認只供目的操作者查證。目的端另作正式且授權的建立或採用操作。來源失效事件清理受限衍生物，查閱同時重驗，目的正式紀錄走各自保存及更正規則。                                            |
| Conversation → Notification                                           | Open Host Service，查閱及提交審核委由具名操作                                   | Notification 或既有收件匣畫面只提供入口與呈現，審核仍在 Conversation 用例。派送資格由 Notification 維護，Interaction 供渠道能力；個人摘要訂閱的現行責任仍屬 Interaction。                 |
| Repository → Automation → 目的 Repository 用例                        | Published Language 事件、Open Host Service 同步呼叫                             | 由組裝接線接收已成立的 Issue 關閉，再以受限委派調用後續命令。事件重送依版本去重，目的拒絕或結果未確認依 [Automation Port](automation/ports.md) 收斂，Repository 執行不需匯入 Automation。 |
| Repository／Content → Contract、Finance、Knowledge                    | Open Host Service，同步解析固定證據                                             | 依現行 Repository File 或候選 Content 的實際資產所有者查版本及權限。同一資產只有一個所有者。Contract 維持既有證據契約；新用途若須保留承諾，參照 [Content 模型](content/model.md)。        |
| Repository、Project、Contract → Analytics 或畫面組合                  | Open Host Service，同步讀來源                                                   | Project 的收錄只定位來源；來源 Issue／期限與 Contract 履約仍可獨立讀。第一個 Analytics 切片只讀 Project／Repository。跨來源的一致性與缺頁回報依 [Analytics 模型](analytics/model.md)。    |
| Schedule、Finance、Automation → Analytics                             | Open Host Service，候選同步摘要                                                 | 按實際核定的指標才取必要版本及狀態。Finance 小計仍以 Finance 口徑作權威，Analytics 只對具名跨來源問題增加口徑。讀者撤權時失效。                                                           |
| Repository、Content、Knowledge、Schedule 等來源 → Explore             | Open Host Service，先同步查閱；有實際索引需求時才接 Published Language 失效事件 | Explore 維護搜尋和索引，逐來源核對讀權與有效版本。清理可以延後，撤權及失效必須立刻阻止揭露。                                                                                              |
| Schedule／Knowledge → Notification                                    | Published Language，僅在有實際派送需求時非同步                                  | 發布方提交後提供穩定 ID 與版本。Notification 查當前收件資格及來源狀態，過期或無權則停止。LINE 結果由現行接線處理。                                                                        |

下游無須取得上游私有型別及集合。以現有組裝分別實作讀取及命令 Port，目標 Context 的私有用例不直接互相呼叫。上表沒有列出的候選協作維持 Separate Ways，例如 Schedule 不調用 Finance，Project 收錄不改寫行程，Finance 核銷不改寫 Contract 履約。端到端的循環觸發亦須驗收，即使靜態依賴圖無循環。

### 交接時的責任矩陣

| 易混淆的事實                                      | 現行唯一所有者                                             | 目標採用決定                                                                                        |
| ------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 群組綁定、在席、渠道能力                          | Interaction                                                | Interaction 保留。Conversation 只解析已有資格的證據                                                 |
| 群聊來源、已確認工具投影、摘要訂閱                | Interaction                                                | 來源到人工決策可在核准後移交 Conversation；通知呈現、訂閱及投遞協作另有契約，未決前沿用 Interaction |
| 庫內 Workflow、Run 及已確認的來源事件             | Repository                                                 | 保留。Automation 只在獨立用例成立後管理新的跨資源流程                                               |
| 庫內 File、Wiki、Issue、Milestone 與 Project 收錄 | Repository 擁有來源資源，Project 擁有收錄                  | 保留各來源。獨立內容、知識、正式行程須經具名目的命令成立                                            |
| 合約義務、履約與費用確認                          | Contract 擁有合約及履約；Interaction 擁有對話費用投影      | Finance 可另行建立正式費用與核銷。既有財務義務或來源投影各自維護                                    |
| 用量、來源查詢、衍生指標                          | 各現行查詢由自己的 Context 管理                            | Analytics 只擁有核准的跨來源口徑與其衍生結果                                                        |
| 存取判定、通知／搜尋投影                          | IAM 評估資格；Notification 和 Explore 各持有自身狀態與查詢 | 各候選仍重驗資源與讀者，投影及通知不取得來源權威                                                    |

### 建議實施順序與未決事項

各項提案、狀態與定案依據集中於[編號決策索引](../../docs/decisions/README.md)。例如群聊權威移交見 [0001](../../docs/decisions/README.md#decision-0001)，跨庫委派見 [0006](../../docs/decisions/README.md#decision-0006)。下列順序用於評估切片。

1. **Conversation** 先驗證一條現有來源與人工決策旅程的獨立演進需求。核定政策世代、重送、失效與權威切換，現行 Interaction 仍有效。
2. **Schedule、Finance、Knowledge** 各有獨立的最小手動旅程，可在章程條件成立後啟動。先用 Repository、IAM 與 File 的現行權威。Schedule 需安排角色及時區，Finance 需核銷與保存政策，Knowledge 需證據驗證及發布責任。群聊採用各自晚於有效的來源查證契約。
3. **Content** 在第一個獨立保存需求核定時啟動。採用現行 File 即能滿足的交付不被此設計阻擋。內容取得與重用授權、引用約束及清除責任須明示。
4. **Automation、Analytics** 分別在有受委派且能去重的目的命令，以及有可信賴資料覆蓋和口徑擁有者時啟動。可從現行 Repository 事件與 Project／Repository 讀取獨立切入，不須等待七個 Context 全數實作。

各 Context 章程維護個別的交付觸發、非目標和驗收。通用待決事項包含新作用域的角色策略、合法保存期間、正式發布和來源失效保證。每個切片在開工時依現行架構重新檢查需用的契約與接線，經批准的所有權切換才可更動保存與資料路徑。產品來源的 [135 項能力](../../docs/design/groupscribe-capability-extraction.md#固定版本的來源產品能力)用於對照旅程，實施以核定切片為準。

### Context Mapping Patterns

| 模式 | 在本專案的採用原則 |
| --- | --- |
| Published Language | 跨域使用提供方公開詞彙及契約；現有 IssueClosed 為明確例子 |
| Open Host Service | 以實際公開用例及契約提供能力；不因此新增服務或網路層 |
| Customer–Supplier | 消費需求透過來源公開契約協調；需有具體雙方關係才標記 |
| Partnership | 需要共同維護的業務不變量須共同協調，例如 Account／IAM Owner 治理；不等於共享私有模型 |
| Anti-Corruption Layer | 外部或其他模型的語意不相容時在邊界翻譯；按需建立，不為模式完整新增層 |
| Conformist | 消費方可直接採用來源語意時按需使用；不得放棄自身不變量 |
| Shared Kernel | 僅在雙方確實共同維護同一穩定模型時採用；core/ 不自動等於 Shared Kernel |
| Separate Ways | 無共享業務事實或協作需求時保持獨立 |

除已具名的實際模式與案例外，上表是選擇準則，不是現行模式實作清冊。同步、交易、事件是 Runtime 協作方式，與 Context Mapping Pattern 不同。關係可雙向供需，但不得形成靜態依賴循環。

## Evolution（演進決策）

- **MUST** 新增能力先辨識業務目的、子域、來源事實、通用語言與不變量，再決定由既有 Context 承擔、跨域協作或新增 Context。以 [七項業務操作語意](README.md#七項業務操作語意) 及來源章程形成可驗證用例。
- **MUST** 新增、拆分或合併 Context 時，說明語意差異、資源與事實所有權、變更原因、一致性邊界、跨域契約、現況與目標及驗收證據。先核對實際消費者，不因新頁面、技術、CRUD、集合或模式名稱而劃域。
- **MUST** 戰略邊界改變時同步維護本文件、來源章程與詞彙，並依實際變更更新具名協作規格、集合清冊及直接匯入登記；遵守現行架構、資料政策與最小充分驗收。
- **SHOULD** 優先在既有 Context 內新增具名 Domain Module；只有語意、責任或演進邊界確實需要獨立時才拆分。產品價值變動可調整子域分類，但不自動要求重構程式。
- **MUST NOT** 把目標分類、保留目錄、概念圖或文件更新當作已交付功能、已通過驗收或新增匯入權限的證據。

決策方向：Business（問題及事實）→ Architecture（Context、模型、Port 與契約）→ Technology（Adapter 與原生能力）→ Verification（行為及必要架構證據）。

## 現況取證

以 [全域文件矩陣](README.md#領域文件閱讀索引) 查各域的現行／候選定位與六類文件。下列 c5585f7 紀錄是七個候選域的前期設計取樣。全域複核見[本輪證據](README.md#全域文件複核證據)。

取證基準為本機 c5585f7 的工作樹，含當時已存在的未提交變更。Graphify 的 7e40e4e 索引只用來定位正向與反向依賴。Repomix 1.19.0 封裝了 30 個選定檔案，再以本機程式和測試逐項回查。TypeScript Native LSP 7.0.2 從 [LINE Conversation 接線](../bootstrap/operations/line-messaging/line-conversation.server.ts)解析三條定義。工具讀取連到 [已確認投影](interaction/domain/confirmed-item/confirmed-tools.ts)，摘要連到 [Interaction 用例](interaction/application/commands/conversation/summarize-conversation.ts)，交易讀取連到 [Firestore Adapter](../infrastructure/persistence/interaction/firestore/conversation.server.ts)。

[LINE 設定](../routes/api/line/group-notifications/route.ts)與 [Webhook](../routes/api/line/webhook/route.ts)是現行接入。快照世代、期限、附件解析與候選決定依 [現行交易文件](../../docs/design/line-conversation-architecture.md)，佐以 [Webhook 測試](../../tests/integration/webhook.test.ts)、[群聊整合測試](../../tests/integration/line-conversation.test.ts)與[正式瀏覽器旅程](../../tests/browser/line-group-notifications.spec.ts)。其餘既有能力證據由各候選章程連至來源模型、契約及測試。上述案例支撐現行判定，候選的目標驗收依各 Port 執行。

## 文件權威與驗收

| 需要回答的問題 | 權威 |
| --- | --- |
| 為何劃分子域與 Context？ | 本文件 |
| Context 的精確業務語意、規則、狀態及交付？ | [領域文件索引](README.md#領域文件閱讀索引)所列章程、詞彙、模型、操作規格及來源程式 |
| 構件安置、具名協作及六邊形依賴？ | [README](README.md) · [現行架構](../../docs/development/architecture.md) |
| 哪些直接跨域 import 被允許？ | [context-mapping.json](context-mapping.json) 與架構檢查 |
| 哪些集合由來源持有？ | 各 Context 的 firestore-collections.json |
| 開發治理及驗收？ | [AGENTS.md](AGENTS.md) · [根指引](../../AGENTS.md) |

維護時核對 Context 清冊、來源章程、關係與現有實作證據；文件更新以範圍、連結及語意一致性驗收，程式或依賴變更另依適用命令驗收。架構背景見 [DDD 圖面](../../docs/architecture/domain-driven-design-overview.svg)、[跨域模式圖](../../docs/architecture/context-mapping-patterns.svg) 與 [基礎模型指南](../../docs/development/foundational-models.md)。
