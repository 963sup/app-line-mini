# 全庫基礎能力驗收矩陣

每列驗收一項操作。「已打通」須從正式入口追至持久化或外部回應；「已驗證」須有指定環境的實測結果。缺少外部條件時標記受阻。

## 從系統入口到來源資源

| 層級與入口 | 契約及可觀察結果 | 驗證入口 |
| --- | --- | --- |
| Bootstrap、Session、Provider | 直接開啟工作區或恢復視窗時確認身分。訪客只見公開內容；切換帳戶或登出後，原帳戶的私人畫面與資料立即消失。 | [工作區父路由](../../src/routes/_workspace.tsx) · [登入](../../tests/browser/scaffold.spec.ts) · [私人頁面撤權](../../tests/browser/resource-operation.spec.ts) |
| Layout、Sidebar、Workspace、Team | 同一工作區外框提供帳戶切換、全域與工具導覽。切換工作區或團隊時，URL 反映選取；撤權後清除失效選取。Enterprise 工作區隱藏 Repository 與 Project 建立入口。 | [父路由組裝](../../src/routes/_workspace/-workspace-shell.tsx) · [桌面與手機](../../tests/browser/team-switcher.spec.ts) |
| 首頁、儀表板、Explore、Notifications、Profile | 個人檔案、搜尋結果及通知來源可直接定位。從組織團隊開啟個人專案與設定後重載，再前往 Profile 或工具，工作區及 Team 均保留。 | [跨 Owner 與來源定位](../../tests/browser/workspace-navigation.spec.ts) · [Profile](../../tests/browser/profile.spec.ts) |
| Repository、Project、設定與次級資源 | 路徑識別來源 Owner，頁面以該來源權限組裝子路由。側欄依工作區列資源。設定成功後重新讀取來源，刪除成功後返回原工作區。 | [Repository 導覽契約](repository-navigation.md) · [Project 詳情、視圖與設定](../../tests/browser/projects.spec.ts) |
| Tools 與外部整合 | 工具首頁定位至定位頁。個人模板儲存有序的 Issue 標題，可從合約項依序建立並連結工作。裝置權限、輸入與供應商回應由各工具處理。 | [定位](../../tests/browser/geolocation.spec.ts) · [工具互動](../../tests/browser/external-tools.spec.ts) · [編輯器](../../tests/browser/rich-menu.spec.ts) |
| 新增頁面與功能契約 | 工作區頁繼承無路徑父 Layout；獨立入口依契約登記。生成前核對公開 URL，同一路徑更換參數名稱或移入無路徑 Layout 時仍能查出衝突。 | [生成與同步](../../tests/generators/decision.test.ts) · [依賴方向](../../tests/integration/ui-boundaries.test.ts) |

## 身分、授權與容器

| 能力與前置 | 正式入口、持久化與最小驗收 | 狀態與證據 |
| --- | --- | --- |
| User、Profile、Session | 登入後以 Session 讀取本人，登出後私人查詢失敗。LINE 驗證後取得 Firebase UID。 | 本機 Profile 與 Session 路徑已驗證；使用 LINE 測試身分提供者。正式 Channel 真機受阻。[Profile](../../tests/browser/profile.spec.ts) |
| Account Follow、Following／Followers | 已識別的不同 User 可追蹤及取消；依同一去重關係分別回讀兩端，刪除帳戶後清理關係。 | 本機已驗證。[公開摘要](../features/account.read-public-profile.md) · [關係持久化](../../src/contexts/account/tests/application/set-follow.test.ts) · [雙向清單](../../tests/browser/profile.spec.ts)。 |
| Enterprise、Organization、有效 Owner | 工作區建立、改名、移轉或刪除。切換器提供建立，後續治理經正式 HTTP 命令。Account 保存關係與版本，IAM 保護最後一位 Owner。 | 本機已驗證。[並行治理](../../tests/integration/ownership.test.ts) · [工作區](../../tests/browser/resource-lifecycle.spec.ts) |
| Enterprise Team、Organization Team、成員 | 透過 Account 與 IAM 的 HTTP 命令管理 Team 及成員，在工作區切換器選取 Team 並重讀。授權依有效指派。 | 本機已驗證。[成員](../../tests/integration/team-membership.test.ts) · [切換器](../../tests/browser/team-switcher.spec.ts) |
| Repository、Settings | User 或 Organization 建庫後依穩定 ID 進入；改名、封存、解封及空庫刪除後重讀；封存時拒絕內容寫入。 | 本機已驗證。[容器瀏覽器](../../tests/browser/repositories.spec.ts) |
| Repository 讀權 | 組織基礎權及同組織 Team grant；撤權後來源清單、詳情與 Project 收錄均隱藏。 | 本機已驗證。[撤權瀏覽器](../../tests/browser/repository-access.spec.ts)。細分角色屬後續授權能力。 |
| Project、Settings | Owner 內編號定位；建立、改名、關閉、重開、刪除。重新載入及重送保持資源識別。 | 本機已驗證。[專案瀏覽器](../../tests/browser/projects.spec.ts)。逐專案角色屬後續授權能力。 |
| 容器的公開摘要 | Owner 公開或撤銷後，匿名請求以 Owner 與容器定位，只能讀取標題。 | [Repository](../features/repository.set-visibility.md) · [Project](../features/project.set-visibility.md) · [瀏覽器](../../tests/browser/repositories.spec.ts) |
| Repository 移轉 | 操作者有雙方管理權、庫未封存、目的名稱可用；提交後重讀新舊定位。 | [移轉契約](../features/repository.transfer-repository.md) · [Firestore Emulator反例](../../src/contexts/repository/tests/application/transfer-repository.test.ts) |

## 來源與跨資源關係

| 能力與前置 | 正式入口、持久化與最小驗收 | 狀態與證據 |
| --- | --- | --- |
| Document、Revision | Repository Documents → 建立 → 追加版本 → 直接讀回原版本；由來源庫控制讀寫。 | 本機已驗證。[瀏覽器](../../tests/browser/repositories.spec.ts) |
| Contract、Contract Item、版本證據 | Contracts → 登錄生效基準與履約標的，重新開啟合約並連回當時的證據版本。 | 本機已驗證。[契約](../features/contract.write-contract.md) · [瀏覽器](../../tests/browser/repositories.spec.ts) |
| Contract Item ↔ Issue | 同庫有效標的可連結來源 Issue，重載、開啟及解除追溯，保留原工作與條款。 | 本機已驗證。[契約](../features/contract.manage-issue-traces.md) |
| Issue ↔ Document | 同庫兩端存在且可見，建立、解除、重讀關係，保留兩端和歷史證據。 | 本機已驗證。[證據引用契約](../features/repository.manage-issue-evidence.md)。 |
| Issue | 從 Issues 獨立建立、定位、指派、結案及重開；舊版本命令失敗。 | 本機已驗證。[瀏覽器](../../tests/browser/repository-issues.spec.ts) |
| Sub-issue、Dependency | 已有兩筆 Issue；建立及解除邊，保持來源 ID。兩種圖各自無環。子項最多一個父項。 | 本機已驗證掛接、解除、雙向讀取、跨庫授權與原子更換父項。[關係契約](../features/repository.manage-issue-relations.md)。[圖交易反例](resource-model-acceptance.md) |
| Label、Issue／Discussion 指派 | 由同庫有效 Owner 在 Issues → Labels 建立、編輯及刪除。Issue 詳情管理指派，重開頁面可讀回；刪除標籤保留 Issue。 | 本機已驗證兩種同庫來源共用標籤管理；資料庫各自維護來源外鍵。[操作契約](../features/repository.manage-labels.md) |
| Milestone、Issue 歸屬 | 同庫有效 Owner 建立、改期、關閉及重開；每個 Issue 同時至多一個里程碑，替換比對舊歸屬。刪除保留 Issue 與已核發編號。 | 本機已驗證。[操作契約](../features/repository.manage-milestones.md) · [Firestore Emulator](../../src/contexts/repository/tests/application/manage-milestones.test.ts) |
| Discussion、Category、Comment | 有權成員在本庫分類發起討論、留言並以穩定位置讀取。 | 本機已驗證分類、發起討論、留言、問答採納和開關，跨討論採納、封存或撤權會被拒絕。[操作契約](../features/repository.manage-discussions.md) |
| Wiki、Page、Revision | 有權編輯者在本庫建立及修訂頁面，依路徑和版本回讀。 | 本機已驗證建頁、修改、舊版定位、撤權及並行版本保護。[更名與舊路徑解析](../features/repository.rename-wiki.md)保留原版本及來源權限。[讀取](../features/repository.read-wiki.md) · [修訂及並行測試](../../src/contexts/repository/tests/application/revise-wiki.test.ts) |
| Repository ↔ Project 導覽 | 同 Owner 管理者在 Repository 的 Projects 頁籤連結、重載、開啟 Project、解除；保留收錄及來源。 | 本機已驗證。[操作契約](../features/project.manage-repository-links.md) |
| Project Item ↔ 來源 Issue | 專案管理者可收錄不同 Owner 的可讀 Issue，移除後仍可在來源庫定位。 | 本機已驗證。[收錄契約](../features/project.manage-issue-items.md) · [撤權](../../tests/browser/repository-access.spec.ts) |
| Project Draft、來源轉正 | 草稿僅歸 Project；登入後寫入、重載及依 Item ID 定位。轉正需目的庫建立權。 | 本機已驗證。[草稿建立與重讀](../features/project.create-draft-issue.md) · [雙權限轉正及並行保護](../features/project.convert-draft-issue.md)。[Project 基準](../../src/contexts/project/CONTEXT.md) |
| Project Field、Field Value、Iteration、View | 專案保存定義，Item 只持有專案值；依 View ID 載入同一授權清單。 | 部分打通。[動態視圖](../features/project.manage-views.md)支援表格、標題篩選及排序；欄位與值尚待實作。Board、Roadmap、規劃狀態同步及 Workflow 為後續能力。 |
| Explore | 個人或組織的 Repository 與 Project，從搜尋表單跨 Owner 或限工作區搜尋；重載及重新撤權查詢。 | 本機已驗證。[容器搜尋](../features/explore.search-resources.md)。主題、選集與排名另案。 |
| Star | 有來源讀權者可加星、在 Profile → Stars 定位並取消；重送及撤權後重讀。 | 本機已驗證。[星標契約](../features/repository.set-star.md) |
| Notification、Watch、Subscription | 接收者以事件、原因與資源定位通知。個人的關注／訂閱可各自解除。撤權後開啟舊通知不能讀到內容。 | 部分打通。[Issue Assignment 事件與收件匣](../features/notification.read-inbox.md)、[個人狀態](../features/notification.set-notice-state.md)已接通；Repository Watch 與資源 Subscription 尚待實作。 |
| Actions、Insights／Pulse | Repository 的 Actions 入口受來源保護。Insights 投影應從已授權資料推導。 | Issue 關閉後分別記錄 Run 與判定成就，依來源權限讀取 Run。Pulse 可查詢 7 或 30 天的 Issue 關閉活動。自訂 Workflow 屬進階範圍。 |

## Integration 與交付

| 能力與前置 | 入口及可觀察的驗收結果 | 狀態與證據 |
| --- | --- | --- |
| LINE MINI App、Firebase Auth | LIFF 啟動、驗證 ID token、建立平台 Session，RPC、HTTP 共享可信 Actor。另須以已設定 Channel 真機登入及登出。 | 本機登入、Session 及撤銷已以測試身分提供者驗證；正式 Channel 真機受阻。[權限與身分](context-map.md) |
| Messaging API、Webhook、Inbox、Worker、Outbox | 驗簽後接收事件、保存、去重、映射 Actor；worker 重讀並依投遞結果完成。 | 本機整合已驗證，LINE 真實投遞受阻。[接收](../../tests/integration/webhook.test.ts) · [派送](../../tests/integration/worker.test.ts) |
| LINE Rich Menu、Service Message | 編輯、序列化、渲染及管理 CLI；發布後需以對應 Channel 驗證選單及回呼。Service Message 需有效 notification token。 | 渲染及發布契約可本機測試，正式平台結果待驗。[發布測試](../../tests/rich-menu-publish.test.ts) |
| Firestore | 新使用者在正式工作區建立、讀回並修改資源，交易保護跨資源不變量。 | 以 Emulator 驗證並行互指、證據追溯與越權拒絕。[切換驗收](firebase-migration.md) |
| HTTP | 私人 Route 與 Server Function 由 Session 取得 Actor，驗證來源、輸入與用例結果。 | 本機已驗證。[查詢及拒絕](../../tests/browser/projects.spec.ts) |
| Browser Geolocation | 瀏覽器請求授權、取得位置或呈現拒絕。 | 瀏覽器授權、拒絕與呈現已在測試環境驗證；實體裝置定位待驗。[瀏覽器](../../tests/browser/geolocation.spec.ts) |
| CWA、OpenAI、Google Maps | 氣象、辨識、測距各經對應 Integration；輸入驗證後呼叫供應商，回傳資料或明確錯誤。 | 本機傳輸契約與瀏覽器已驗證；供應商實際回應受測試專案及有效授權限制。[整合](../../tests/integration/external-tools.test.ts) · [瀏覽器](../../tests/browser/external-tools.spec.ts) |
| 路由、Layout、基礎 UI 與生成器 | TanStack 路由經公開 UI 組裝；功能契約生成 RPC，重跑同步保留實作。 | 架構與生成驗收由全量指令執行。[生成規則](feature-generation.md) · [指令](commands.md) |

## 仍需獨立驗收的項目

| 能力 | 目前狀態與依賴 | 通過條件 |
| --- | --- | --- |
| Project 自訂欄位及值、Iteration | 未開始。以 Project 定義及 Item 身分作為前置。 | 在同一 Project 保存欄位與值，轉換 Draft 後保留；跨 Project 指定欄位或不屬該欄位的選項時拒絕。 |
| Project Item 封存及還原、草稿編輯 | 部分打通。[封存與還原](../features/project.set-item-archived.md)已接通，編輯草稿仍需獨立驗收。 | 封存隱藏於一般視圖，還原後保有同一 ID、欄位值與來源；編輯草稿須攔截過期版本。 |
| Contract 基準修訂、部分驗收、更正與終止 | 部分打通。現有登錄保存當事人、複數標的與證據版本。 | 兩個驗收人同時對同一剩餘量提交時不可超量。更正、後續修訂及終止可還原原判定與證據。 |
| Watch 與 Subscription | 未開始。來源指派事件與個人收件匣已接通。 | 兩人各自關注／訂閱、解除及重新讀取。事件不重複，取消只影響本人；來源撤權後無法讀到通知內容。 |
| LINE Channel 與供應商實際結果 | 受阻。須有核准的測試 Channel、裝置及各外部工具的測試專案。 | 真機登入並登出；驗證訊息送達、選單發布與還原、氣象資料、影像辨識及地圖回應。 |

## 戰略、戰術與構件驗收

| 判斷 | 所有者、適用條件與實際驗收 |
|---|---|
| 戰略模型 | [子域](subdomains.md)定義七個 Context 的寫入權。[Context Mapping](context-map.md)指向跨域事實提供端。Core、Supporting、Generic 是產品投資分類，需以業務需求重審，編譯器無法證明此分類。 |
| Aggregate、Root、Entity、Factory、Invariant | Contract 登錄時一次驗證當事人、條款及全部標的並固定證據版本。Repository 工廠正規化所有者與名稱。獨立 Issue 使用自己的資料版本。[合約登錄](../../src/contexts/contract/tests/application/write-contract.test.ts) · [Repository 建立](../../src/contexts/repository/tests/domain/repository.test.ts) |
| Value Object、Policy、Specification、Domain Service | Label 顏色及 Milestone 日期以值驗證。Account 判斷變更後是否仍有有效 Owner，IAM 判斷當前 Actor 是否具有此權限，兩者有不同的輸入與結果。單一述詞可以直接表達規則；目前無需再建立獨立的 Specification 類別或 Domain Service 包裝。[標籤](../../src/contexts/repository/tests/application/manage-labels.test.ts) · [帳戶治理](../../tests/integration/ownership.test.ts) |
| Domain Event 與投影 | Issue 指派及其版本由來源提交，Notification 重新解析接收者能讀取的來源。Explore 搜尋沒有狀態轉換，自有聚合、寫入埠及事件不適用。[收件匣](../../src/contexts/notification/tests/application/read-inbox.test.ts) · [搜尋](../../src/contexts/explore/tests/application/search-resources.test.ts) |
| Use Case、Port、Adapter、Composition | 以移轉為例，設定頁經具名命令，組裝點驗證兩個所有者，寫入埠保證所有權、舊授權與 Project 導覽一併提交。失敗後核對歸屬，重送核對來源及目的。其他功能按各列契約追蹤。[移轉](../features/repository.transfer-repository.md) |
| 七層、63 構件 | [生成矩陣](component-matrix.md)驗收可獨立生成、可組合與依賴方向。未選構件依實際責任省略，產物數量不作為產品交付證據。 |

## 適用性與證據邊界

- Account 與 IAM 的治理涵蓋本人更新／刪除、Organization 加入或解除 Enterprise、Enterprise Team 連結與解除、同組織父子 Team、有效成員及最後 Owner。各命令、路由及版本前提見[生命週期](resource-lifecycle.md)。Session 驗證只證明身分，仍須逐項履行來源權限。
- Contract 的後續生效基準、修約、驗收與終止各有自己的狀態條件。現有登錄支援首份基準、一項或多項標的、證據與履約追溯；生效後變更標的、部分驗收及歷史事件尚待實作。[Contract Context](../../src/contexts/contract/CONTEXT.md)
- 本輪覆蓋 Repository 整庫移轉、封存、非空刪除保護與摘要可見性。單 Issue 跨庫移轉、細分資源角色、證據到期銷毀各需獨立契約。已知收錄在來源撤權後可由 Project 管理者解除，已由雙 Session 瀏覽器驗證。Field／Field Value 的最小驗收以[Project Context](../../src/contexts/project/CONTEXT.md)為準。
- Explore 的 Topic、Collection、Trending、Repository Pulse、Insights 圖表、Project Workflow、Actions 執行及 LINE 擴充自動化留列進階範圍。其入口不計入已驗證業務操作。
- LINE 真機、Rich Menu 與供應商測試的前提見下節。

資料關係、授權與生命週期詳見[資源模型](resource-model.md)。生產建置通過僅證明可產出部署檔；供應商實機驗收各自保留。

## 基礎封版閘門

### 封版規則

- **MUST** 同一工作樹通過 `pnpm verify:full` 與 `pnpm context:check`。切換部署版本或資料庫後，在目標環境重跑探測。
- **MUST** 驗收 LINE 時使用同一 Provider 的測試 channel、獲授權帳號與裝置。Rich Menu 另驗證可限定受眾的發布及還原。CWA、OpenAI 與 Google Maps 各使用可用的測試專案與憑證，記錄實際回應。

下表保留既有業務行為的驗收紀錄。Firebase-first 放行須在同一工作樹補齊正式入口與 Emulator 證據。

| 範圍 | 判定 | 證據或重現步驟 |
|---|---|---|
| Account、IAM、Membership、Session 撤銷及私人快取 | PASS | ownership、team-membership 與 workspace-navigation 測試涵蓋授權、撤權及跨分頁重新讀取。 |
| Repository、Contract、Project、Explore、Notification | PASS | resource-lifecycle、repository-access、projects 與 workspace-navigation 逐項核對來源寫入、跨庫收錄、可見性及重新定位，適用操作見上表。 |
| Workspace、Layout、Sidebar 與操作入口 | PASS | 桌面與行動視窗切換來源、設定與工具，重新整理後核對工作區和團隊。 |
| 生成、同步、組裝、公開契約及索引 | PASS | 全量檢查含生成衝突、手寫檔保護、私有依賴及正式建置；索引重建後另跑一致性檢查。 |
| Firebase-first | 正式工作區驗收 | 從全新 Emulator 與新帳戶走正式入口，逐項記錄身分、授權、資源讀寫及即時同步結果。 |
| 正式部署、監控、資料復原及回滾 | BLOCKED | 需目標部署、前一版產物、資料庫快照及可隔離還原的目的庫；依 README 的發布與回滾程序演練。 |
| LINE 真機、訊息、選單及外部工具 | BLOCKED | 同 Provider 測試 Channel、測試帳號、真機及有效供應商授權到位後，按上表逐一登入、投遞、發布與還原，並實際呼叫三個工具。 |
| Actions 執行、Insights 統計、Project 自訂欄位與 Workflow 等進階能力 | NOT_APPLICABLE | 本輪封存既有基礎；各自的業務驗收保留於上列獨立項目。 |
