# 業務邊界 · 目標架構

[Decision, source fact and verification trace](../../docs/architecture/adr/0009-decision-trace.md)

## 模組化單體的設計順序

1. 從業務結果找決策者。依身分延續辨識 Entity，依值相等辨識 Value Object。由 Aggregate Root 守住同時必須成立的條件。純判定放 Policy，跨模型且無自然持有者的領域運算才放 Domain Service。
2. 寫入由 Command 協調授權、冪等與交易。Query 按讀者資格投影，不透過讀取改變業務狀態。兩者可共用儲存。跨用例重用且需來源 Port 的協調才放 application/*.service.ts，例如 [IAM 邀請](governance/application/iam-invitation-authority.service.ts)。
3. 入站 Adapter 解析外部意圖。出站 Port 由消費者定義需求，Infrastructure 實現持久化和外部 I/O。組裝層注入實作。Domain 不接觸外部連線。
4. 已成立的事實才發布領域事件。跨域通知經明確契約轉譯，必要待投遞工作與來源共同提交。獨立消費者將效果與確認同提交，重送不能重複生效。

| 公開入口範例                                               | 使用者與限制                                             |
| ---------------------------------------------------------- | -------------------------------------------------------- |
| [client](governance/contracts/iam-client.api.ts)           | 瀏覽器可用的契約與值，禁止傳遞引入持久化實作或伺服器憑證 |
| [application](governance/contracts/iam-application.api.ts) | 伺服器用例與組裝，依操作重新確認資格                     |
| [persistence](governance/contracts/iam-persistence.api.ts) | 儲存 Adapter 所需的來源型別與轉換，不能作為 UI 入口      |

**驗證**　雙向比對[靜態引用](context-mapping.json)，另查動態注入。以拒絕、重送、過期來源與中途失敗檢查交易界線。集合登記代表資料責任，實體路徑可因相容性保留舊名。

從要保護的業務事實決定歸屬，再依同一次提交必須成立的條件劃定聚合。模組是閱讀及修改的單位。一個模組可以包含多個聚合，純查詢也可以沒有寫入根。業務語意與跨域交接以 [Domain Map](domain-map.md#domain-module-map) 和各域模型為準。

## 現行目錄

Domain、Application 與 Contracts 使用 `src/contexts/{subdomain}/{layer}/{module}-{concept}.{role}.ts`。模組前綴對應 [strategy.json](strategy.json) 的有效決策者。[業務索引](../../docs/domain/README.md)連到模型與驗收案例，[集合清冊](collections.json)登記持有者。檔案共用目錄不改變跨模組授權。

| 層          | 範例                                                                                                                                                                        | 責任                                       |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Domain      | `organization-structure-parent-review.policy.ts`                                                                                                                            | 以業務事實判斷父團隊資格                   |
| Application | `iam-register-line-chat.command.ts`                                                                                                                                         | 協調註冊交易                               |
| Ports       | [註冊輸入](governance/ports/inbound/iam-register-line-chat.in-port.ts)                                                                                                      | 由消費端定義輸入與外部能力                 |
| Adapters    | [登入](governance/adapters/inbound/http/iam/identity/line-login.http.server.ts) 與 [帳號資料](governance/adapters/outbound/persistence/iam/firestore/iam-profile.server.ts) | 入站處理協定，出站在既有交易內執行資料操作 |
| Contracts   | `iam-client.api.ts`                                                                                                                                                         | 公開瀏覽器可用的契約                       |

只建立有消費者的目錄。下方按一致性需求列出責任。查實作清冊可執行 `git ls-files "src/contexts/*/domain/*.ts"`。共用同一識別、版本與轉移條件的規則放在一起。只有新增獨立生命週期或需要集中維護的規則時才拆分。

## 依賴邊界

Domain 只引用本域 Domain 與獲准的 Core 協定。Application 在執行及提交時確認來源資格、版本與重送條件。跨 Context 依 [引用清冊](context-mapping.json) 使用來源公開契約。同步共同提交保留各自的決策權。事件只承接可延後的效果。

## 歸屬範例

查詢儲存庫列表時，來源用例決定可見集合與計數。查詢 Issue 時，Repository 提供已授權的事實，[用戶端契約](collaboration/contracts/repository-client.api.ts) 接入 IAM 的指派判定。[檢視規則](collaboration/domain/repository-issue-select-issue-view.service.ts) 只在可見集合中計數與篩選。被指派、參加討論或出現在索引中都不會授予讀權。

## IAM、Organization 與 Gist

[Organization](../../docs/domain/organization.model.md#model) 持有帳戶、名稱、團隊及名冊。[Gist](../../docs/domain/gist.model.md#model) 的發布與修訂共用每位使用者的容量。IAM 負責身分及有效權限。

[身分與治理模型](../../docs/domain/iam.model.md#model) 將帳戶寫入、關係判定與操作准入分開。

| 模組                                      | 一致性與責任                                                                                                              |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| user、identity、username、profile         | 自然人識別延續。登入綁定、可變名稱與公開資料各有生效條件，名稱不可取代穩定 ID。                                           |
| enterprise、organization、ownership、team | 每個治理帳戶以自身版本保護名冊、有效 Owner 與 Team。Team 是帳戶內實體，重建後須區分世代。組織歸附及團隊連結須核對兩端。   |
| relationship                              | 判定治理資格與有效角色。Repository 判定來源操作與 Issue 參與。Team 變更消費父子政策。邀請核銷由來源交易連同授權一起提交。 |
| follow、sponsors、achievement、reminder   | 追蹤、個人內容、刊登、成就及提醒依各自的身分與來源判定。首次成就只消費已提交的 Issue 事實。                               |

## Project

[規劃模型](../../docs/domain/project.model.md#model) 區分容器、規劃狀態與被引用的工作。Planning、Tracking 與 Repository Link 分別處理計畫、追蹤與來源連結。

| 模組                                      | 一致性與責任                                                                                                                            |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| project                                   | Project 根保護 Owner 範圍內的識別、編號、生命週期與摘要可見性。                                                                         |
| project-item、project-field、project-view | Item 是專案內實體。欄位值依當前定義驗證，視圖以自己的版本防止覆寫。草稿轉正保留 Item ID 與欄位值，並與 Repository 建立 Issue 共同提交。 |
| repository-link                           | 導覽連結限同 Owner。解除連結不會刪除 Item，也不會改變 Issue。                                                                           |
| task                                      | 個人或庫內清單的工作有自己的完成狀態。移交草稿保留終止收據，重送不得復活工作。規劃完成與 Issue 關閉各自判定。                           |

## Repository

[協作模型](../../docs/domain/repository.model.md#model-7) 以穩定庫 ID 定位資料。庫內的業務資源各自維護版本與合法轉移。

| 模組                                             | 一致性與責任                                                                                                                                                                    |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| repository、location                             | 容器控制歸屬、封存與來源 Grant。移轉保留識別並重驗兩端。建立容器與合法初始分支必須一起成功，因此 version-state.ts 留在建立模型。位置只提供值與計算。                            |
| issue、issue-relation-graph                      | 單筆 Issue 的工作、內容及留言各自核對版本。跨庫關係按種類核對整圖與兩端資格。IAM 提供主體資格，Repository 判定圖規則並持有圖版本、寫入及揭露。                                  |
| discussion、label、milestone、wiki、announcement | 討論控制答案與回覆。標籤及里程碑可獨立維護，指派限同庫。Wiki 頁面身分與 slug 分離。公告須依來源重新授權。                                                                       |
| version-control                                  | [六個子模組](../../docs/domain/repository.model.md#domain-version-control-cases) 共用提交血緣。分支移動核對預期 HEAD，標籤引用固定提交，Fork 有新庫識別，合併提案核對兩端快照。 |
| actions、delivery、subscription、inbox           | 工作流程、執行與嘗試保留各自語意。訂閱、收件者通知串和群組送達分別處理撤銷、重送及未知結果。                                                                                    |
| contribution、pulse、traffic                     | 期間統計、活動量與訪問觀測分別計算。投影不持有原始 Issue 或成員資格。                                                                                                           |

僅有文件的 [action](../../docs/domain/repository.model.md#domain-action-cases) 與 [geofence](../../docs/domain/repository.model.md#domain-geofence-cases) 是候選設計。[activity](../../docs/domain/repository.model.md#domain-activity-cases) 說明跨域流程。現行簽到與圍欄判定歸 Workforce。複數 actions 是自動化流程。

## Resource

[五類資源模型](../../docs/domain/resource.model.md#model) 各自定義身分、計量單位、承諾與證據。跨類別提交須逐一確認來源，沒有共用的 Resource 聚合。

| 模組                                                                        | 一致性與責任                                                                                                           |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| [Workforce](../../docs/domain/workforce.model.md#domain-attendance-model)   | 以全域 User 配對進行中的場次。簽到指標、場次、必要收據及事件一起提交。無有效場次不得簽退。                             |
| [financial](../../docs/domain/resource.model.md#domain-financial-model)     | 父子預算調撥共同守住容量。費用申請、補件、核銷及撥款各有轉移條件。Points 帳戶餘額與不可變交易共同維持帳本一致性。      |
| [physical](../../docs/domain/resource.model.md#domain-physical-model)       | 物品及持有異動未接入正式用例，僅保留設備預約候選規則及歷史集合。                                                       |
| [information](../../docs/domain/resource.model.md#domain-information-model) | File 以固定 Revision 提供可驗證引用。附件、知識條目及工項擷取依當前來源資格採用結果。                                  |
| [intangible](../../docs/domain/resource.model.md#domain-intangible-model)   | Channel 管理推論額度、收集政策和證據。確認事項保留來源版本，摘要核對訂閱及當前資格。外部推論在交易外，採用前重驗來源。 |

## Repository 多地點

[地點設定](collaboration/domain/repository-location-address.vo.ts) 沿用 set-address。additionalSites 省略時保持原值，空陣列表示清除附加地點。替換必須攜帶 expectedVersion，主地址不可獨自清除。每筆附加地點需要地址與合法中心，正整數半徑可省略。沒有啟用半徑的地點不參與 [圍欄判定](operations/domain/workforce-attendance-check-geofence.specification.ts)。

## 組織地圖

組織地圖是 repository.repository.list 的具名 RPC 查詢模式。登入主體須與預期身分相符，且具備組織成員資格。交易內重新檢查成員與來源授權。[投影規則](collaboration/domain/repository-location-organization-map.service.ts) 排除外部組織、已封存、僅摘要和無讀權資料。附加地點只提供給具維護權的讀者。未提供座標的地址不在瀏覽器自動送往外部服務。

## 構件放置與職責

| Component                         | Placement and Responsibility                                                                                                  |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Aggregate / Entity / Value Object | domain/ business module; classify by lifecycle, identity, and invariants                                                      |
| Domain Policy / Service           | domain/; expresses business rules, no I/O                                                                                     |
| Domain Event                      | domain/*.event.ts; internal source semantics                                                                                  |
| Command / Query / Event Handler   | application/; named use cases, queries, event consumption                                                                     |
| Inbound / Outbound Port           | ports/inbound/_.in-port.ts and ports/outbound/_.out-port.ts; defined by the Context requiring the capability                  |
| Driving adapter                   | adapters/inbound/ maps HTTP, Server Functions and channel requests to named operations. Routes retain URL registration.       |
| Driven adapter                    | adapters/outbound/ implements source persistence and delivery capabilities using injected providers or shared infrastructure. |
| Integration Event                 | Published by source Context via `contracts/<module>-public.api.ts`                                                            |
| Transport Contract                | contracts/*.contract.ts; Valibot schema, stable Operation ID                                                                  |
| Tests / Charter / Language        | tests/ and docs/domain/; verify and define business boundaries                                                                |

Keep events beside the owning model as `*.event.ts`. Publish integration events through the owning module's public contract. Keep one definition per fact and only expose named exports with consumers.

Do not divide Aggregates by database table or technical SDK, or create empty directories, generic Aggregate Base Classes, or global Buses for formal completeness.

## Module boundaries

[ADR-0003](../../docs/architecture/adr/0003-strategic-boundaries.md) preserves semantic ownership. The module prefix identifies the owner for dependency checks and the context map. A shared directory conveys no authority.

## Platform

[Preference](../../docs/domain/preference.invariants.md#ports) publishes supported values. The account transport consumes them. Composition selects a command and supplies persistence. No reverse dependency on IAM or Social.

## Context adapters

入站由 HTTP、ServerFn 或通道協定轉成具名操作。出站負責來源資料映射與技術結果轉譯。共用 SDK、交易執行與協定解碼保留在 Infrastructure。Bootstrap 注入跨來源能力，保留每個來源的授權、提交與重送條件。
