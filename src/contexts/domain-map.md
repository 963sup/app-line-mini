# Domain Map（領域地圖）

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
| Core Domain | 對產品核心價值及差異化有直接貢獻的子域 |
| Supporting Subdomain | 支撐核心能力、需要本產品特定規則但非主要差異化來源的子域 |
| Generic Subdomain | 可由通用業務能力或標準服務充分滿足的子域 |
| Bounded Context | 一套通用語言、模型、事實所有權與公開契約一致成立的解決方案邊界 |
| Context Map | 上下文之間的業務事實供需、語意翻譯及協作關係 |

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
| 業務流程自動化 | Supporting（暫定） | 現行 Repository Actions；Automation 尚待界定 | 先驗證跨庫自動化用例及其價值，不提前移轉 Workflow／Run |
| 身分驗證 | Generic | Firebase Auth 等技術服務；非獨立 Context | 通用憑證驗證可由成熟平台提供，業務授權仍屬 IAM 與來源用例 |
| 訊息傳輸 | Generic | LINE 等傳輸 Adapter；非獨立 Context | 通用訊息交付不決定接收資格、群組政策或業務意圖 |

Generic 指通用問題，不指 SDK 本身是子域。Firestore、TanStack、OpenAI API、Vercel 等是技術實現手段，不能僅因使用這些服務而建立 Context。Interaction 與 Automation 若經產品驗證成為主要競爭優勢，可重新評估分類。

## Bounded Contexts（界限上下文）

以下清冊統一維護現有 Context 的戰略責任及排除邊界；詳細資源、用例與交付狀態以來源章程為準。

| Context | 主要事實與責任 | 不擁有的相鄰事實 | 來源章程與詞彙 |
| --- | --- | --- | --- |
| Account | 帳戶、組織結構、公開 Profile、Follow、個人成就 | IAM 成員資格與授權決策；來源資源內容 | [章程](account/CONTEXT.md) · [詞彙](account/language.md) |
| IAM | 成員資格、角色指派、存取決策、存取邀請 | 帳戶結構、來源資源業務規則及狀態 | [章程](iam/CONTEXT.md) · [詞彙](iam/language.md) |
| Repository | 儲存庫與來源資源（Issue、Discussion、Wiki、File、Label、Milestone 等）、庫內 Actions、來源事件 | Project 收錄與視圖、Contract 履約結果、通知收件匣 | [章程](repository/CONTEXT.md) · [詞彙](repository/language.md) |
| Project | 專案容器、項目收錄、草稿、已儲存視圖及專案連結 | 被收錄 Issue 的來源事實與來源授權 | [章程](project/CONTEXT.md) · [詞彙](project/language.md) |
| Contract | 合約當事人、權利義務、履約標的、生效基準、證據引用、Issue Trace | File Revision 原始證據及 Issue 來源狀態 | [章程](contract/CONTEXT.md) · [詞彙](contract/language.md) |
| Notification | 個人收件匣狀態、訂閱、通知派送資格 | 來源事件、外部群組綁定及訊息傳輸協定 | [章程](notification/CONTEXT.md) · [詞彙](notification/language.md) |
| Interaction | 外部介面綁定、能力、交互紀錄、群組訊息政策、摘要及來源候選決策 | 來源資源業務操作、Notification 派送政策、LINE SDK 協定 | [章程](interaction/CONTEXT.md) · [詞彙](interaction/language.md) |
| Explore | 依授權探索、搜尋與瀏覽資源；索引及選集依交付狀態 | 來源資源權威、來源授權與業務狀態 | [章程](explore/CONTEXT.md) · [詞彙](explore/language.md) |
| Automation | 保留章程及詞彙，待界定跨庫自動化能力 | 現行 Workflow、Run、授權及事件仍由 Repository 維護 | [章程](automation/CONTEXT.md) · [詞彙](automation/language.md) |

單一事實由來源 Context 維護，IAM 評估存取資格，來源用例維護業務政策。衍生索引、通知、畫面、快取與引用不得取得來源事實所有權。實際持久化根集合依各 Context 的 firestore-collections.json；不得由此表推定每個事實各有獨立集合或交易。

## Context Map（上下文關係）

以下以「提供方／共同協作者 → 消費方／共同協作者」描述業務語意供需，不代表靜態 import 或固定執行順序。僅整理章程與既有具名協作，不宣告新增接線。

| 提供方 | 消費方或協作者 | 供需事實及邊界 |
| --- | --- | --- |
| Account ↔ IAM | 雙方 | 帳戶與組織結構、成員資格及 Owner 治理；共同維持有效 Owner 不變量 |
| Account | Repository、Project | 所有者類型、存在性及版本；寫入交易依既有契約查核 |
| Account、IAM | Interaction | 帳戶與組織識別、管理資格；Interaction 判定綁定與能力 |
| Repository、Project ↔ IAM | 雙方 | 資源歸屬、可見性與存取決策；來源政策與授權不可互相替代 |
| IAM | Notification、Explore | 當下來源授權；撤權不因通知或搜尋索引延遲而失效 |
| Repository | Project | 來源 Issue 與穩定識別；Project 收錄不移轉來源事實 |
| Repository | Contract | Repository 歸屬、授權、File Revision 證據與 Issue 工作追溯；履約認定屬 Contract |
| Repository | Notification | Issue 指派及關閉等已定義來源事件；消費方依當下資格處理 |
| Interaction | Notification | 外部群組綁定與有效能力；通知派送資格屬 Notification |
| Repository、Project、Account | Explore | 來源查詢、可見資源與公開摘要；Explore 維護搜尋語意 |
| Project | Notification | 涉及來源項目的通知仍須重驗來源讀權；具體交付依章程 |
| Interaction | Repository | 已核准交互意圖依來源 Operation 處理；Repository 仍維護活動與工作事實 |

詳細授權、交易、事件交付與測試依 [具名跨域契約](README.md#具名跨域契約) 及各來源章程。Automation 不列為已有實作的依賴或提供者。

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

## 文件權威與驗收

| 需要回答的問題 | 權威 |
| --- | --- |
| 為何劃分子域與 Context？ | 本文件 |
| Context 的精確業務語意、規則、狀態及交付？ | 各 CONTEXT.md、language.md、來源模組規格 |
| 構件安置、具名協作及六邊形依賴？ | [README](README.md) · [現行架構](../../docs/development/architecture.md) |
| 哪些直接跨域 import 被允許？ | [context-mapping.json](context-mapping.json) 與架構檢查 |
| 哪些集合由來源持有？ | 各 Context 的 firestore-collections.json |
| 開發治理及驗收？ | [AGENTS.md](AGENTS.md) · [根指引](../../AGENTS.md) |

維護時核對 Context 清冊、來源章程、關係與現有實作證據；文件更新以範圍、連結及語意一致性驗收，程式或依賴變更另依適用命令驗收。架構背景見 [DDD 圖面](../../docs/architecture/domain-driven-design-overview.svg)、[跨域模式圖](../../docs/architecture/context-mapping-patterns.svg) 與 [基礎模型指南](../../docs/development/foundational-models.md)。
