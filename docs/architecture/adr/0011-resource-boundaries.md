# ADR-0011 · 資源決策與交易邊界

提案日期 2026-12-21。狀態：原提案 Proposed；Phase 4 本次執行的裁決已核定，驗證結果另見重構紀錄。適用於協作與資源治理產品。接續 [ADR-0003](0003-strategic-boundaries.md)、[ADR-0005](0005-operational-boundaries.md)、[ADR-0009](0009-decision-trace.md) 及 [ADR-0010](0010-governance-authority.md)。原提案未移交寫權；Phase 4 決策見下節。

## 結論與判準

L1 成果是讓人能在有效授權下使用、承諾及追溯資源，即使成員退出、資產移轉或訊息重送，先前的責任仍可查證。最先要補的是簽退撥付、沖銷和點數過帳之間的證據。現在將三者分庫會把同一交易可拒絕的錯誤變成跨庫補償。

按「哪項事實改變會令原決策失效」區分 L2 問題。L3 保留最後能拒絕的語言與寫權。L4 按相同變更原因組織能力。L5 以識別、值相等、有效轉換與原子提交區分模型。每次考慮升格先找一個上游接受、下游仍須拒絕的實例，接著證明其生命週期及復原可以獨立。只有第一項證據時先分內部模組。部署沿用模組化單體。

## Phase 4 · 功能凍結與裁決修正

基準 b033ac3、work。維持六個 L2 與十二個有效 L3：分類取決於誰能拒絕承諾而非資源種類。以下修正取代 ADR-0005 的推論額度歸屬；其他未提出獨立需求的候選不升格。下方 As-Is 圖保留基準，To-Be 圖反映現行方向。

- Governance：身分有效不代表在籍 Owner；IAM 判資格，Organization 管名冊與世代，拒絕證據由各來源保留。Preference 管私人介面語言，非身分、時區或訂閱。
- Collaboration：Project 的收錄可撤銷而 Issue 不消失；草稿轉正維持共同交易。Gist 個人發布版次不等於庫內 Wiki。Repository 持有作業、公告及引用，不擁有收件狀態。
- Operations：Workforce 的本人簽退成立不等於給付。Financial 保留 Budget、Expense、Disbursement、Points 的聯合交易，Information 保留固定版次／Knowledge，各有不同拒絕理由；目前不新增獨立寫入者。Human 僅分類，Physical 清冊無實際入口，退役寫入鏈而非歷史資料。
- Communication：有效對話才能預留當日額度，未知結果保留用量，僅原日釋放；Channel 同時持有預留規則及既有唯一寫入，移除 Resource 匯入。Notification 持有收件、訂閱及回執 Adapter，Repository 提供來源存取及合格貢獻者篩選；既有同交易重驗不得拆開。
- Engagement：Social 的公開頁或收藏不成立贊助契約；Recognition 依已完成事件及本人資料首次授予。Platform 僅私人設定；未啟動 Payroll、Sponsorship、Integration、Automation、Audit、Administration。
- UI 僅使用來源公開純決策作預覽；實際授權仍由來源交易執行。不可用測試通過推論業務責任。既有 Operation ID、資料鍵、事件及歷史不遷移，回復須將同批實作、呼叫端、集合登記與證據一起反向套用。

Phase 5.4 復核：前端消費公開契約與 Inbound Adapter；跨域頁面組合不改變最後拒絕者。六個 L2、十二個有效 L3 保留。公開 Profile 讀取及狀態輸入歸 Social，複合 Account HTTP 命令仍按來源分派；Notification 契約由 Notification 提供，頁面篩選／分組由 App 持有。Finance／Information 保持 Resource 內獨立模組，固定版次與必要共同交易不因畫面分離而轉移。未證明獨立復原及移交前不升格候選。

## 基準現況與優先性（As-Is）

依 [策略登記](../../../src/contexts/strategy.json) 有六個子域、十二個已確立情境、一個規劃項及五個候選。下表的核心、支援、通用是按產品差異化提出的投資分類，與部署狀態分開。右欄同時記錄最近替代方案與拒絕理由。實體資料位置以[集合清冊](../../../src/contexts/collections.json)為準，欄位裁決以[事實及交易參與者](../../../scripts/verify/decisions.json)為準。

| L2 問題與分類                           | L3 現有裁決、資料與一致性                                                                                       | 建議及最近反例                                                                                                                                          |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Governance 核心，誰能代表誰             | Organization 管帳戶、團隊、名冊、名稱與隸屬。IAM 管身分、邀請及資格。兌換時重讀目標，來源授權與兌換結果共同提交 | 保留兩者。Account 作為治理帳戶留在 Organization。憑證有效時帳戶仍可能已刪除，合併會混淆撤銷成本                                                         |
| Collaboration 核心，如何共同完成工作    | Repository 管作業場域、存取、議題、討論、評審、版控與公告。Project 管計畫、任務及連結。Gist 管個人片段          | 分別保留。專案可引用已無權讀取的庫，讀取仍由來源拒絕。將所有工作塞入 Repository 會把連結錯當授權                                                        |
| Operations 核心，何時可工作、可消耗多少 | Workforce 管場次與核定流程。Resource 管資金、點數、物品、資訊和推論額度                                         | 分別保留。觀察成立仍可拒絕撥付。Payroll 規劃中，待有核定期間、計價規則及更正責任才啟用                                                                  |
| Engagement 支援，關係與成果如何呈現     | Social 管追蹤、檔案及贊助展示，Recognition 依完成事件裁定成就                                                   | 保留。展示資訊不成立贊助合約，Sponsorship 延後。把成就併入事件投遞容易在重送時重複獎勵                                                                  |
| Communication 支援，能否接收或送達      | Channel 管端點、群組窗口、對話與確認。Notification 管訂閱、提醒、摘要與個人執行緒                               | 保留。群組綁定仍有效時個人可以拒收。以端點代表意願會洩漏通知                                                                                            |
| Platform 通用，個人介面如何呈現         | Preference 決定本人語系，IAM adapter 持有 users 欄位的寫入機制                                                  | 保留。切換顯示語言不重算工作日。Integration、Automation、Audit、Administration 仍為候選，先沿用基礎設施、來源工作流、收據與管理頁，避免提前共用可變狀態 |

### As-Is · 決策依賴

箭頭由使用者指向被詢問的來源。此圖聚焦跨域爭點。基準以 b033ac3 固定；現行檔案級邊以[靜態依賴登記](../../../src/contexts/context-mapping.json)為準。雙方交換事實不代表模組間必然循環。

<a id="diagram-as-is"></a>

```mermaid
flowchart TD
  P["Project"] -->|"連結資格"| R["Repository"]
  R -->|"庫角色"| I["IAM"]
  I -->|"名冊"| O["Organization"]
  R -->|"參與可見性"| W["Workforce"]
  R -->|"收件匣"| N["Notification"]
  W -->|"綁定窗口"| C["Channel"]
  W -->|"組織資格"| O
  C -->|"預留與確認工具"| A["Resource"]
  A -->|"簽退事件型別"| W
  C -->|"訂閱"| N
  S["Social"] -->|"帳戶"| O
  I -->|"語系"| F["Preference"]
```

### To-Be · 決策與資料流

實線是命令、查詢或既有事件，虛線是待證明的演進方向。Finance、Information 仍是 Resource 的有效責任，Inventory 僅候選。Resource 總覽只讀取已授權的投影。下圖為業務關係，不指定原始碼 import 方向。

<a id="diagram-to-be"></a>

```mermaid
flowchart TD
  U["組織管理頁"] -->|"命令 發布與審核"| W["Workforce"]
  W -->|"查詢 名冊與治理"| O["Organization"]
  W -->|"查詢 場域與世代"| R["Repository"]
  W -->|"事件 已簽退"| D["Finance 撥付意圖"]
  W -.->|"核定期間 待需求"| P["Payroll 規劃"]
  D -->|"同交易 消耗或退回"| B["Budget"]
  D -->|"同交易 過帳或沖銷"| L["Points"]
  E["Expense"] -->|"查詢 固定證據"| A["Information"]
  K["Knowledge"] -->|"查詢 有效版次"| A
  R -->|"查詢 議題證據"| A
  C["Channel"] -->|"內部預留與結算"| Q["Conversation 推論容量"]
```

## 資源裁決與選項

同一列記錄裁決者、識別及狀態、最小一致性窗口、替代成本與退出條件。每個來源都要保留拒絕無副作用、已提交同意圖可辨識、異意圖衝突、未知結果先查收據的適用語意。未證實部分列為驗收條件。

| 子問題與決策                             | 事實、識別及原子邊界                                                                                                                                                                                                                                                                                         | 收益、替代與移交風險                                                                                                 |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Human 保留分類，出勤歸 Workforce         | [場次寫入](../../../src/contexts/operations/adapters/outbound/persistence/workforce/firestore/workforce-attendance.server.ts)按本人、場域與世代核對活動指標、收據、事件。休息和移動可各自配對                                                                                                                | 不複製人員名冊。單純加入團隊不能證明到班。人力容量與技能配置待有承諾衝突再做                                         |
| 排班、工時及審核留 Workforce             | [組織時間](../../../src/contexts/operations/application/workforce-organization-time.command.ts)按組織、成員、日期與版次套用班表及核准補卡。重算候選再審，拒絕自審                                                                                                                                            | 共用區間運算，分離工作日、群組日曆與場地預約。以 Repository 各算上限會漏計跨庫總時數                                 |
| Financial 先分內部決策，暫緩獨立 Finance | [預算](../../../src/contexts/operations/domain/resource-financial-budget.aggregate.ts)採企業、組織、庫與隸屬及所有權世代。容量減分配減消耗不可為負。保留原資金父項                                                                                                                                           | 財務拒絕與場域授權可獨立變化，值得先收窄契約。待公開入口、對帳、交易與回復可完整移交才升格，拆分父子預算可能重複計入 |
| Expense 內部分開草稿與申報               | [本人草稿](../../../src/contexts/operations/application/resource-manage-personal-expense.command.ts)依本人與版本更新。[申報](../../../src/contexts/operations/application/resource-manage-expense-claim.command.ts)重驗來源、證據及審批資格                                                                  | 個人與對話入口共享申報決策。核准費用不足以證明已支付，與撥付合併會失去分離審批                                       |
| Disbursement 保留財務協調                | [收簽退](../../../src/contexts/operations/application/resource-receive-checkout.handler.ts)投遞交易按企業及場次去重。符合資格只建 pending，金額空值，可有原始時長估算。[執行](../../../src/contexts/operations/application/resource-operate-disbursement.command.ts)共同提交意圖、預算及帳本。沖銷核對原交易 | 工作時數與獎勵估算有不同語意。不可把事件回執直接充當核准或薪酬。若改非同步須先證明補償與雙發防護                     |
| Points Ledger 內部帳本                   | [過帳](../../../src/contexts/operations/application/resource-operate-points.command.ts)依發行者、持有人、方案、授權與交易參照維護餘額。直接操作另檢查預算治理                                                                                                                                                | 保留獨立的帳戶、方案與不可變交易。獨立服務會引入單邊成功。只有多個獨立結算方與可恢復協議成立才重議                   |
| Physical 延後 Inventory／Custody         | 無正式入口或消費者的寫入鏈已退役，保留歷史 physicalInventory 集合與驗證過的預約候選                                                                                                                                                                                                                          | 不以資料表推定有效產品能力；待簽收、領還或異動需求成立再建來源承諾                                                   |
| Reservation 延後                         | [提案](../../../src/contexts/operations/domain/resource-physical-reservation.entity.ts)核對設備、範圍、可用窗口與重播，仍需原子重驗佔用                                                                                                                                                                      | 可共用純半開區間語意。現有提案不保證兩個並行請求只能成功一個。排班不得成為設備鎖                                     |
| Information 留內部，File 管 Revision     | [版本發布](../../../src/contexts/operations/application/resource-write-file.command.ts)先暫存不可變物件，再依預期版本提交中繼資料。結果未知保留物件                                                                                                                                                          | 版次是歷史值，拆出版本服務會增加懸空引用。Repository 分支合併有不同語意，不合併兩種版本                              |
| Evidence 歸引用端，來源核實版本          | [引用查核](../../../src/contexts/operations/adapters/outbound/persistence/resource/firestore/resource-file-references.server.ts)在 Issue 交易內檢查庫、檔案及版次。引用關係屬業務端                                                                                                                          | 固定引用不攜帶永久授權。避免建立通用 Evidence 寫入者，防止撤權後沿舊引用讀取                                         |
| Knowledge 留 Information 內部            | [條目](../../../src/contexts/operations/application/resource-manage-knowledge-entry.command.ts)核對管理權、封存、世代與證據。草稿、驗證、發布、撤回依版次轉換                                                                                                                                                | 公告可合法發布而知識證據已失效。獨立知識審訂體系或跨庫責任出現再評估升格                                             |
| Content 按事實分流                       | 公告歸 Repository，讀取狀態歸相應讀取流程，檔案與知識仍歸 Resource。Content 組裝及導覽不授權                                                                                                                                                                                                                 | 不新增全域內容聚合。先校對展示、發布及證據的拒絕點，避免移動入口時誤移權限                                           |
| Intangible 僅分類，推論容量收斂 Channel  | [預留](../../../src/contexts/communication/domain/channel-conversation-daily-budget.vo.ts)唯一消費者為[對話](../../../src/contexts/communication/application/channel-daily-budget.command.ts)；同一交易檢查授權及原日額度                                                                                    | 取消 Resource 契約與寫權標示；未改路徑、單位、演算法、重驗或原日結算。獨立 Usage 待共同帳期與跨通道授權需求成立      |

## 垂直責任與資料矩陣

按共同決策路徑合併列示。逐操作 ID、HTTP 路由和 RPC 實作見[既有入口清冊](../../development/operations.md)，逐事實保管者見[移交紀錄](../../../src/contexts/responsibility-transfer.md)。表中為靜態追蹤，未把每一個 UI、動態派送或外部服務視為已實際操作。Bootstrap 在執行前注入交易和 adapter。結果直接返回的路徑不假設存在領域事件。

| UI 或驅動端與輸入                                          | Application → 判定模型                                                                                | Port、持久化與組裝                                                                                                                       | 結果、下游或失效條件                                                                                                             |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 帳戶、登入、邀請 → session、access                         | iam-session-identity、iam-access-invitation → 身分綁定及 Invitation                                   | IAM、Account 組裝，lineIdentities、accessInvitations 及來源名冊                                                                          | 換證與撤銷按現任主體，過期邀請不授權                                                                                             |
| 帳戶管理 → owners、teams                                   | organization-manage-owners、change-team-membership → GovernanceState、Team、Membership                | account-ownership、account-teams → accounts、workspaceAccessChanges                                                                      | 名冊版本與變更事實共同提交，重查來源權限                                                                                         |
| 庫頁 → 議題、評審、版控                                    | repository-manage-issue、manage-version-control → Issue、Review、VersionState                         | repository-main、version-control → issues、repositoryVersionControls 及版本內容                                                          | 議題事件進入[訂閱組裝](../../../src/bootstrap/events/bootstrap-repository-event-bus.server.ts)，指派、提及、成就與工作流各自處理 |
| Project → 計畫、任務與連結                                 | project-manage-project、manage-project-task、manage-repository-links → Project、Task 及共享擁有者判定 | project-main、project-task、project-repository-links → projects、projectTasks、projectRepositoryLinks                                    | 任務版次與連結可見性分開驗證，草稿轉議題須核對目標                                                                               |
| 個人頁 → 片段、追蹤、展示、語系                            | gist-manage-gists、social-set-follow、manage-sponsors、preference-set-interface-locale                | Account 組裝，accountGistLibraries、accountFollows、users 等原保管位置                                                                   | 各自回傳本人或公開投影，語系按 subject 隔離，不能傳遞治理權                                                                      |
| 已完成議題 → 成就                                          | recognition-evaluate-issue-achievement → issueAchievement                                             | profileExists、awardOnce，Account 組裝                                                                                                   | 收件人與徽章去重，無有效檔案不授獎                                                                                               |
| 組織設定、快速操作與庫頁 → workforce/time、activity、human | manageOrganizationTime、operateParticipation、operateHuman → Schedule、Participation、Leave、Review   | Workforce 組裝，WorkEvidence、HumanRecords、activeCheckIns、humanParticipation、holidayCalendars、庫下場次                               | 已簽退事件分送私訊與 Finance，組織、本人及場域世代隔離，不自動核准                                                               |
| 財務工作區 → budget、disbursement、points RPC              | operateBudget、operateDisbursement、operatePoints → Budget、撥付實體、PointsAccount、PointsProgram    | Budget、Disbursement、Points dependencies 綁同一 scope，financeBudgets、financeDisbursements、pointsAccounts、pointsTransactions         | 回傳收據，對帳查原交易。付款結果未知不得盲目再發                                                                                 |
| 個人、Repository、對話 → claims                            | managePersonalExpense 相關草稿流程、manageExpenseClaim → ExpenseClaim                                 | ExpenseClaimStore、草稿與憑證 adapter，由 Finance 組裝至 financeExpenseClaims                                                            | 查詢、申報、批准分權，刷新本人進度、庫列表與摘要                                                                                 |
| 檔案頁 → read、write、extract                              | publishFileRevision、readFiles、extract-work-items → FileRevision                                     | WriteFile、ReadFiles 經 Content/file 組裝至 files、fileRevisions 及物件儲存                                                              | 固定來源供引用，抽取結果不可取代正式 Issue                                                                                       |
| Issue 證據、Knowledge HTTP → entries                       | contentFileRevisionExists、operateKnowledgeEntry → FixedFileReference、KnowledgeEntry                 | 固定版次查詢、KnowledgeEntryDependencies，由 repository-issue-evidence 和 content-knowledge-entry 組裝至 issueEvidence、knowledgeEntries | 連結及發布各自查權。尚未確認所有知識命令均有 UI                                                                                  |
| 公告頁 → announcement                                      | repository-manage-announcement → Announcement                                                         | Content 組裝至 repository-announcement、contentAnnouncements                                                                             | 公告受眾與閱讀狀態各自查核                                                                                                       |
| 設備預約提案（未啟用）                                     | proposeReservation 產生候選                                                                           | 無正式寫入 Port 或入口；歷史 physicalInventory 集合保留                                                                                  | 不宣稱具備原子預約或使用者能力                                                                                                   |
| 群組、對話 → webhook 或助手                                | channel-check-assistant、dailyBudget → 綁定版本與 reserveDailySpend                                   | DailySpend → conversationSpend，LINE 組裝，lineConversationSpend 以目的地、群組、日期索引                                                | 模型回報後在原日結算。對話確認再交目的端授權                                                                                     |
| 通知、收件匣、排程 → watch、reminder、digest               | notification-manage-watch、set-notice-state、來源提醒與摘要規則                                       | repositorySubscriptions、notificationThreads、sourceReminderSubscriptions，摘要由 Channel 同交易保管                                     | 投遞重查訂閱及來源資格。已排隊不保證仍可送達                                                                                     |

### 查詢及耦合審查

- [工作區協調](../../../src/interfaces/app/workflows/financial-operations/financial-operations-workspace.view.tsx)在撥付元件刷新本身後經 onReconcile 刷新 Points 與 Budget。只讀元件會誤判漏刷新。驗收須涵蓋同時掛載、失聯後重查、切換 actor 與撤權，避免把前端快取當授權來源。
- [工時查詢鍵](../../../src/interfaces/app/features/workforce/workforce-operations.model.ts)保留舊操作識別。[共用查詢政策](../../../src/interfaces/app/query/query-policy.model.ts)負責觀察、失敗隱藏與防重送。場域 scope 只界定一次讀寫，跨庫總時數由 Workforce 決定。管理員與本人不能共用不含主體的結果。
- 共用候選限於有相同值語意及失敗條件的 ResourceScope、識別比對及版本遞增。交易 scope 是基礎機制。工作時間與設備時段先比較空區間、端點及精度再抽取。跨域只交付不可變識別、世代、時間、版本和最少事實，禁止傳遞可修改的 Aggregate。
- 靜態圖的 Repository → Workforce → Channel → Resource → Workforce 包含契約、型別及用例層的不同方向。維持注入的查詢與事件訂閱。不以循環的情境名稱推論執行期 import 循環。唯一被依賴掃描標記的檔案迴圈為 router.tsx 與 routeTree.gen.ts，其中回邊只匯入型別。

## 模組、不變量及驗證缺口

以下為 2026-12-21 工作樹快照。依 [strategy 檢查器](../../../scripts/verify/verify-strategy.tool.ts)的 --list 結果，按 modules 連接 declarations、obligations.reviewOwner、operations.intent、catalog.authority。第一欄連至代表模型，實際 Aggregate 根以每次提交的保護範圍判讀。第三欄依序為該責任的操作數、有 Law 連結的操作數、有登記場景的操作數。第四欄為直接歸屬的 Law ID 數與 catalog.checks 中不同 properties 檔數。兩項基礎設施操作另由 render、retry 負責。反例欄是應驗證的切點，含既有回歸及待補項。

| 模組與模型證據                                                                                                                               | 保護的結果                                         | 操作 / 法則連結 / 場景 | 法則 / 性質檔 | 反例               |
| -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------: | ------------: | ------------------ |
| [channel/confirmed-item](../../../src/contexts/communication/domain/channel-confirmed-item-calendar-entry.entity.ts)                         | 確認項目以目的端接受為準，對話確認不能替代日曆寫入 |              0 / 0 / 0 |         0 / 0 | 重放確認           |
| [channel/conversation](../../../src/contexts/communication/domain/channel-conversation.aggregate.ts)                                         | 對話期限及撤回限制證據，保留不等於可用             |              0 / 0 / 0 |         2 / 0 | 撤回後召回         |
| [channel/endpoint](../../../src/contexts/communication/domain/channel-endpoint-chat-link.aggregate.ts)                                       | 配對之後的新觀測才能更新端點                       |              1 / 0 / 1 |         1 / 0 | 亂序到達           |
| [channel/group-binding](../../../src/contexts/communication/domain/channel-group-binding-resource-group.aggregate.ts)                        | 綁定世代切換使舊窗口失效                           |              6 / 6 / 6 |         3 / 1 | 舊群事件重送       |
| [gist/publication](../../../src/contexts/collaboration/domain/gist-publication-gist.aggregate.ts)                                            | 片段發表由自己的版次控制，非庫內檔案               |              4 / 4 / 0 |         1 / 0 | 刪除後舊連結       |
| [iam/authorization](../../../src/contexts/governance/domain/iam-authorization-permission.policy.ts)                                          | 資格輸入不等於來源授權，撤權重算                   |              0 / 0 / 0 |         5 / 1 | 權限快取跨租戶     |
| [iam/identity](../../../src/contexts/governance/domain/iam-identity-line-binding.entity.ts)                                                  | 外部身分只綁定已驗證主體                           |              5 / 5 / 5 |         4 / 1 | 刪戶後恢復         |
| [iam/invitation](../../../src/contexts/governance/domain/iam-invitation.aggregate.ts)                                                        | 邀請接受時重新檢查資格與目標                       |              8 / 8 / 8 |        11 / 1 | 撤回和兌換競爭     |
| [notification/daily-digest](../../../src/contexts/communication/domain/notification-daily-digest-digest-items.service.ts)                    | 摘要依當下可見項目投影，不授權                     |              3 / 3 / 3 |         0 / 0 | 退訂後排程         |
| [notification/inbox](../../../src/contexts/communication/domain/notification-inbox-thread.aggregate.ts)                                      | 執行緒狀態屬收件人                                 |              5 / 2 / 0 |         1 / 0 | 跨收件人標讀       |
| [notification/reminder](../../../src/contexts/communication/domain/notification-reminder-source-reminder.entity.ts)                          | 提醒需來源仍有效                                   |              5 / 0 / 0 |         0 / 0 | 來源刪除競爭       |
| [notification/subscription](../../../src/contexts/communication/domain/notification-subscription-repository-watch.aggregate.ts)              | 訂閱意願不授予讀權                                 |              2 / 0 / 0 |         1 / 0 | 私訊停用後重試     |
| [organization/account](../../../src/contexts/governance/domain/organization-account-governance-state.aggregate.ts)                           | 帳戶與團隊有各自識別，同步治理版本                 |           20 / 20 / 20 |         8 / 4 | 重複建戶           |
| [organization/membership](../../../src/contexts/governance/domain/organization-membership.aggregate.ts)                                      | 名冊異動約束團隊與成員資格                         |              6 / 6 / 6 |         3 / 2 | 移除後列舉         |
| [organization/ownership](../../../src/contexts/governance/domain/organization-ownership-access-owner.policy.ts)                              | 所有權異動保留可治理主體                           |              3 / 3 / 3 |         2 / 0 | 最後管理者退出     |
| [organization/structure](../../../src/contexts/governance/domain/organization-structure-admission.policy.ts)                                 | 企業隸屬和團隊准入有獨立條件                       |           10 / 10 / 10 |         6 / 2 | 企業切換           |
| [organization/username](../../../src/contexts/governance/domain/organization-account-addressing.aggregate.ts)                                | 名稱及歷史別名只指向有效世代                       |              7 / 7 / 7 |         2 / 2 | 同名重建           |
| [preference/localization](../../../src/contexts/platform/domain/preference-localization-interface-locale.vo.ts)                              | 語系只屬本人，不改業務日期                         |              1 / 1 / 1 |         1 / 1 | 過期身分           |
| [project/planning](../../../src/contexts/collaboration/domain/project-planning-project.aggregate.ts)                                         | 專案及任務分別依版次接受更新                       |             22 / 3 / 2 |         1 / 0 | 同時修改           |
| [project/repository-link](../../../src/contexts/collaboration/domain/project-repository-link.vo.ts)                                          | 連結核對雙端所有者                                 |              2 / 2 / 0 |         1 / 0 | 移轉後解除         |
| [project/tracking](../../../src/contexts/collaboration/domain/project-tracking-project-field.entity.ts)                                      | 追蹤欄位只改專案投影                               |              7 / 0 / 0 |         0 / 0 | 刪欄後更新         |
| [recognition/achievement](../../../src/contexts/engagement/domain/recognition-achievement-issue-achievement.entity.ts)                       | 成就只認成立事件                                   |              0 / 0 / 0 |         1 / 0 | 事件重投           |
| [repository/actions](../../../src/contexts/collaboration/domain/repository-actions-appointment.aggregate.ts)                                 | 預約與工作流分別判定，簽退不等於 Run               |             13 / 0 / 0 |         0 / 0 | 手動和重試競爭     |
| [repository/content](../../../src/contexts/collaboration/domain/repository-content-announcement.aggregate.ts)                                | 公告依可見範圍與版本發布                           |              8 / 0 / 0 |         0 / 0 | 撤權後閱讀         |
| [repository/delivery](../../../src/contexts/collaboration/domain/repository-delivery-group-delivery.policy.ts)                               | 群組交付先檢查來源                                 |              0 / 0 / 0 |         1 / 0 | 重新綁定           |
| [repository/discussion](../../../src/contexts/collaboration/domain/repository-discussion.aggregate.ts)                                       | 討論狀態與編輯權共同限制寫入                       |             17 / 0 / 0 |         0 / 0 | 關閉後留言         |
| [repository/insights](../../../src/contexts/collaboration/domain/repository-insights-period.vo.ts)                                           | 洞察依期間及可見性投影                             |              9 / 0 / 0 |         0 / 0 | 隱藏後彙總         |
| [repository/issue](../../../src/contexts/collaboration/domain/repository-issue.aggregate.ts)                                                 | 議題與指派以有效身分為準                           |             18 / 1 / 5 |         1 / 0 | 移除後被指派       |
| [repository/issue-relation-graph](../../../src/contexts/collaboration/domain/repository-issue-relation-graph-dependency-insights.service.ts) | 關係圖拒絕非法依賴                                 |              5 / 3 / 0 |         1 / 0 | 競爭成環           |
| [repository/label](../../../src/contexts/collaboration/domain/repository-label.entity.ts)                                                    | 標籤識別與名稱約束                                 |              6 / 0 / 0 |         0 / 0 | 刪除後套用         |
| [repository/location](../../../src/contexts/collaboration/domain/repository-location-address.vo.ts)                                          | 地址與圍籬提供場域事實                             |              1 / 0 / 0 |         1 / 0 | 邊界半徑           |
| [repository/milestone](../../../src/contexts/collaboration/domain/repository-milestone.entity.ts)                                            | 里程碑狀態約束關聯                                 |              8 / 0 / 0 |         0 / 0 | 關閉與移轉         |
| [repository/repository](../../../src/contexts/collaboration/domain/repository-access.policy.ts)                                              | 庫的存取和世代決定可見性                           |             35 / 0 / 4 |         5 / 1 | 移轉後公開摘要     |
| [repository/review](../../../src/contexts/collaboration/domain/repository-review-pull-request.aggregate.ts)                                  | 審查綁定變更版本                                   |             14 / 0 / 0 |         0 / 0 | 舊版同意           |
| [repository/version-control](../../../src/contexts/collaboration/domain/repository-version-control-blocks.vo.ts)                             | 分支、提交與合併保護歷史                           |             21 / 0 / 4 |         0 / 0 | 並行推送           |
| [repository/wiki](../../../src/contexts/collaboration/domain/repository-wiki.aggregate.ts)                                                   | 頁面依修訂歷史變更                                 |              5 / 0 / 0 |         0 / 0 | 改名後舊版本       |
| [resource/financial](../../../src/contexts/operations/domain/resource-financial-budget.aggregate.ts)                                         | 預算守恆、核銷獨立審批、點數餘額有界               |            40 / 13 / 7 |         3 / 0 | 撥付沖銷中斷       |
| [resource/information](../../../src/contexts/operations/domain/resource-information-file.aggregate.ts)                                       | 檔案與知識條目分別依固定版次及發布狀態             |             11 / 0 / 0 |         0 / 0 | 證據撤權           |
| channel/conversation（Phase 4 移交前為 resource/intangible）                                                                                 | 推論最大預留不可超額                               |              0 / 0 / 0 |         1 / 0 | 跨日結算           |
| [resource/physical](../../../src/contexts/operations/domain/resource-physical-reservation.entity.ts)（候選）                                 | 預約不能重疊                                       |              0 / 0 / 0 |         0 / 0 | 原子排他預約未啟用 |
| [social/follow](../../../src/contexts/engagement/domain/social-follow.entity.ts)                                                             | 追蹤關係只屬本人                                   |              1 / 1 / 0 |         1 / 1 | 解除後清單         |
| [social/profile](../../../src/contexts/engagement/domain/social-profile-status.vo.ts)                                                        | 個人狀態可到期，不改帳戶權限                       |              3 / 0 / 0 |         1 / 1 | 狀態到期           |
| [social/sponsors](../../../src/contexts/engagement/domain/social-sponsors-sponsor-page.aggregate.ts)                                         | 贊助展示頁不代表資金契約                           |              6 / 2 / 0 |         1 / 0 | 隱藏後檢索         |
| [workforce/attendance](../../../src/contexts/operations/domain/workforce-attendance-participation.aggregate.ts)                              | 本人活動場次與定位、收據及指標一致                 |              9 / 4 / 4 |         2 / 0 | 跨庫雙簽           |
| [workforce/leave](../../../src/contexts/operations/domain/workforce-leave.aggregate.ts)                                                      | 請假只能依狀態轉換                                 |              4 / 1 / 0 |         1 / 0 | 撤回與核准競爭     |
| [workforce/movement](../../../src/contexts/operations/domain/workforce-movement.entity.ts)                                                   | 旅程兩端與世代一致                                 |              3 / 2 / 0 |         1 / 0 | 跨世代抵達         |
| [workforce/review](../../../src/contexts/operations/domain/workforce-review-request-review.policy.ts)                                        | 申請與審核分離                                     |              4 / 0 / 0 |         0 / 0 | 自審與重送         |
| [workforce/scheduling](../../../src/contexts/operations/domain/workforce-scheduling-schedule.aggregate.ts)                                   | 工作日綁定假日版次及班段                           |              0 / 0 / 0 |         3 / 0 | 日曆改版           |
| [workforce/working-time](../../../src/contexts/operations/domain/workforce-working-time-assessment.service.ts)                               | 按組織、成員合併有效區間再套限額                   |              3 / 3 / 0 |         3 / 1 | 跨日補卡重算       |

登記為零不能直接推論沒有測試。例見 [固定引用及預約性質](../../../tests/properties/properties-resource.test.ts)、[知識與戰術模型](../../../tests/properties/properties-tactical.test.ts)、[組織工時](../../../tests/properties/properties-workforce-time.test.ts)。整體有 363 項義務，284 項仍標 Pending，96 項有登記場景，110 項連結部分法則，253 項沒有決策連結。這些集合會重疊，沒有按百分比宣稱完整覆蓋。特別要分開檢查核銷審核、請假審核及加班審核，三者的對象、授權時點及結算後果各異。

## 反例、風險與後續驗收

以 df27826 加原工作樹為基準。Repomix 取得 src、tests、scripts 的 2,116 個檔案（排除生成翻譯），Graphify 以四個決策符號查現有索引。索引只供導航。原生 TypeScript 7.1.2 對專案內 1,843 個非 generated 路徑篩選 13 個指定符號並查驗型別與別名。依賴檢查另計 1,842 個模組和 6,740 條邊。未對外部呼叫、反射或所有生產資料作排除性推論。

| 優先級及責任           | 觀察及反例                                                                                                                                       | 獨立驗收與缺口                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| P0 Financial           | 記憶體 port 探測 receiveCheckout。合法 64 位十六進位場次，世代不同零新增，世代相同連送兩次只有一筆 pending、amount 為 null。錯誤場次格式也被拒絕 | 以帳本前後差額獨立對照預算、意圖與收據。測並發批准、撤權、部分失敗、回應遺失、沖銷重播及舊世代。尚未以真實交易探測競爭   |
| P0 Information         | 11 個操作均無直接法則對應。檔案和知識入口以 Content 命名，移動入口容易把公告權當證據權                                                           | 用兩個庫及同名異版資料，換版或撤權後確認不洩漏，交易結果未知時保留可能已發布的物件，驗證非法發布不推進版本               |
| P1 Channel 與 Resource | 記憶體探測 dailyBudget。上限 10 預留 10，追加 1 拒絕。跨 UTC 日撤權拒絕新預留，回報 4 只改原日為 4，第二次結算拒絕                               | 現有 RES-CAP-01 限定純預留。補測授權世代、競爭預留、結算寫入失敗及未知結果。閉包旗標僅在該實例有效，未證明跨程序恰好一次 |
| P1 Workforce 與財務    | 工時候選與 checkoutRate 的原始時長估算可不同                                                                                                     | 以休息、跨日、兩庫重疊及補卡後重新審核對照，確認沒有第二筆獎勵或自動給薪                                                 |
| P2 Physical            | 靜態找到庫存、保管、預約判定，未找到正式閉環                                                                                                     | 若產品確認使用者及責任人，先測移交守恆、同鍵異意圖拒絕及重疊預約只有一個成功。此前不新增寫入端                           |

### 入口追蹤與可重現方式

從 operations.md 的 363 個 intent 取第三欄入口，解碼 URL 並在 dependency-cruiser JSON 依賴圖排除 type-only 邊。363 項均可對到來源，共 139 個不同入口。由各入口分別搜尋 Bootstrap、Application、Domain、Persistence 可達性，362 項可到達四類節點。當時的 Rich Menu PNG RPC 為技術渲染，只到組裝層；該編輯器專用入口已於 Phase 6.3 依授權移除。可達性包含重匯出與共享組裝，不能當作逐分支呼叫、同交易寫入或 UI 可見性的證明。Port 多為型別，改以命令參數、注入位置和交易 scope 查核。已有事件以實際訂閱陣列判定，未替查詢補造事件。

重驗時先用 `node scripts/verify/verify-strategy.tool.ts --list` 留存工作樹基準，配合 `pnpm exec depcruise --config .dependency-cruiser.mjs --output-type json src`。執行 `pnpm test:oracles --seed 42` 後，將完整報告與原快照分別交給同一策略工具的 --report 和 --compare 選項。另跑 check:dependencies、check:contracts、typecheck、lint:prepared、lint:oracles、check:oracles、format:check 與 tests/properties 的 Vitest 設定。架構範例驗證只適用 Order。型別和變異結果不能替代未覆蓋的行為決策。

### 提案證據與變更範圍

本次 66 份 Oracle、95 條法則、4,719 項基準測試通過。固定種子 42、報告識別 f4936a0f17d6，80 個來源的 4,257 個變異均被偵測，漏測與無歸屬均為零。策略工具以報告和變更前快照比對通過。35 份性質測試的 217 項通過。依賴及架構治理、領域、契約、文件、型別、格式及兩種 lint 通過。Order 參考範例依 requirements.txt 建立隔離環境後通過 11 項。未執行瀏覽器、Firestore 競爭、裝置及正式通道驗證。未驗證所有命令分支的端到端可達性。

變更限本提案、架構 README 導覽與 Mermaid 衍生目錄。未更動現有模型、操作、策略登記、規則或測試。原工作樹包含既有未提交變更，結果適用該工作樹而非單獨的 HEAD。

## 遷移順序與回復

| 階段、收益及成本               | 進入條件與範圍                                                                    | 退出條件與回復                                                                           |
| ------------------------------ | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 1 決策盤點，低                 | 既有來源及條件不變，只新增審計與目錄                                              | 比對原清冊、依賴及 Oracle。若證據不足撤回該提案，不更動當前裁決                          |
| 2 財務拒絕鏈，高收益、中成本   | 確認交易參與者與現有收據，先為簽退至撥付及沖銷建立獨立驗證，再按證據收窄內部 port | 正反例、重播、失敗與投影一致。失敗停用新組裝，還原同一交易路徑，依既有收據對帳，禁止補發 |
| 3 資訊版次，高收益、中成本     | 完成來源授權與固定版次切點盤點，分開公告、檔案、知識入口的責任                    | 撤權、換版及未知提交通過才切換組裝。回復舊入口，保留不可變物件與已發行版本               |
| 4 推論結算，中收益、低至中成本 | 先確認 UTC 日與未知回報政策，檢驗共用純結算判定                                   | 併發與跨日對帳無超額。回復原結算呼叫，保留不明預留，禁止補扣                             |
| 5 實體投入，需求驅動、高成本   | 先具備實際操作端、保管責任及競爭規則，再接入首個庫存用例                          | 交易與撤權測試通過。失敗封鎖新寫入，逐筆對帳後恢復原接線。未取得需求即延後               |

所有移交需另記前後裁決者、寫入世代圍欄、檢查點與延遲事件回放。公開操作 ID、資料路徑及舊收據持續有效。任何時點只有一個寫入者。若未能重現跨域成本，優先保留現有結構。

### Phase 2 可直接執行指令

沿用[指定開發環境](../../development/workflow/environment.md)、app-line-mini 儲存庫及 work 分支，依工作樹治理規則選擇工作樹，保留全部變更。依 ADR-0011 先追蹤一次已簽退事件到待審、批准、過帳、對帳與沖銷。先以獨立期望建立 Oracle 與交易競爭測試，覆蓋世代變更、拒絕、重送、同鍵異意圖、未知結果及單邊失敗。確認預算與點數差額守恆及查詢失效後，僅依已證實的重複決策收窄 Resource.Financial 內部責任。保留單交易、授權、收據、路徑與公開契約，不新建 Finance 或 Payroll 寫入者。執行全量 Oracle、變異、契約比對、型別、架構、性質與受影響端到端測試，列明證據及未驗證項目，不提交、不推送、不部署。
