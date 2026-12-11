# 架構一致性盤點

本頁保留歷史盤點。現行責任、業務詞義及執行順序見[系統架構總覽](../architecture/system-architecture-overview.svg)、[Context 章程及通用語言](../../src/contexts/README.md)與[操作執行流程](../architecture/operation-execution-flow.svg)。V2 目標另見 [Port 與 Adapter 圖](../architecture/bounded-context-ports-and-adapters.svg)及[依賴方向圖](../architecture/hexagonal-architecture-dependency-direction.svg)。

[DDD 總覽](../architecture/domain-driven-design-overview.svg)與[上下文映射](../architecture/context-mapping-patterns.svg)用於區分領域容器、來源資源、投影和跨域契約。[LINE 平台](../architecture/line-platform-overview.svg)、[MINI App](../architecture/app-line-mini-architecture.svg)及[Messaging API](../architecture/line-messaging-api-architecture.svg)用於核對各通道的 Session、Webhook 與傳輸接點。

以 Graphify 和 Repomix 建立來源範圍，再用 AST、ast-grep 及 TypeScript Native LSP 回查入口、依賴及符號。AST 前後視圖從 620 個生產模組增至 626 個，新增的六個模組均為 HTTP 入站 Adapter。可靜態辨識的 111 個 TanStack 入口宣告、42 筆 Firestore 集合所有權與 656 處 Firestore 呼叫一致。執行時行為以 Emulator、瀏覽器和正式建置驗收為準。

| 類別           | 現況與依據                                                                                                                              | 目標及處置                                                                                                                                                                                                                                                                                                                                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 同義異名       | Actions 查詢使用 `repository-action-runs`，同一 Context 的其他查詢使用 `repository.*` 命名空間。                                        | 使用 `repository.actions`，按登入主體、Owner、Repository、Run 或 Workflow 篩選鍵定址。工作區撤權操作使用同一前綴。[Query Key](../../src/app/features/repository/query-keys.ts) · [TanStack Query Keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys)                                                                                                                                 |
| 同名異義       | Actions 是 Repository 能力。IAM Action 是一次授權判斷的操作意圖。Workflow Run 是一次執行，個人成就是 Account 從來源事件獨立判定的事實。 | 各名稱由所屬 Context 定義。事件接線可同時通知兩個消費者，依各自資料所有權提交。[Repository 詞彙](../../src/contexts/repository/language.md) · [事件接線](../../src/bootstrap/events/repository-event-bus.server.ts)                                                                                                                                                                                              |
| 責任錯置       | Actions、Repository 清單、管理與檔案下載、Project 建立與管理原在 Composition 同時處理 HTTP 與用例接線。                                 | Server Route 委派給入站 Adapter，由 Adapter 解析及驗證主體，Composition 接線。查詢和既有讀取 Port 保留來源庫授權。[HTTP Adapter](../../src/routes/api/handlers/repository/actions/repository-runs.http.server.ts) · [Composition](../../src/bootstrap/operations/repository/actions/action-runs.server.ts) · [Project HTTP Adapter](../../src/routes/api/handlers/project/project/manage-project.http.server.ts) |
| 抽象層級       | Conceptual Composition Root 與 Context 內的組裝目錄共用 Composition 一詞。                                                              | App 接線跨域協作，Context 組裝本地用例與 Adapter。此處描述盤點當時的組裝用語。[組裝規則](../../src/bootstrap/AGENTS.md) · [Port 與 Adapter 圖](../architecture/bounded-context-ports-and-adapters.svg)                                                                                                                                                                                                       |
| 歷史遺留       | Automation 章程含尚待填寫的模型及驗收表。Context 目錄的子域清單連回自身。                                                               | 章程說明 Automation 的規劃狀態及現行 Actions 歸屬。Context 目錄可進入各章程與語言，架構檢查核對文件存在且有內容。[Automation](../../src/contexts/automation/CONTEXT.md) · [Context 目錄](../../src/contexts/README.md)                                                                                                                                                                                           |
| 來源與衍生身分 | Repository 的 Issue、Project 的 Item、Contract 的 Issue 追溯各有不同生命週期。Account 的 Owner 與 IAM 直接角色指派也有不同用途。        | 來源 ID、庫內編號、收錄身分與治理角色維持各自語意。跨域引自提供方的公開規則。[跨域規則](../../src/contexts/AGENTS.md) · [Project](../../src/contexts/project/CONTEXT.md) · [Contract](../../src/contexts/contract/CONTEXT.md)                                                                                                                                                                                    |
| 框架慣例       | TanStack 管理 `__root.tsx`、Directory Routes、路由樹及 `.functions.ts` 入口。Firestore 集合名稱與 LINE webhook 欄位是持久化或對外契約。 | 保留框架命名、集合名稱、URL 及協定欄位。依來源用例的權限、交易、重送與定位驗收。[Route 規則](../../src/routes/AGENTS.md) · [Firebase 交易](https://firebase.google.com/docs/firestore/manage-data/transactions) · [LINE webhook](https://developers.line.biz/en/docs/messaging-api/receiving-messages/)                                                                                                          |

## 已核對的入口、讀取投影與共用機制

- 個人 Profile 的 HTTP 接入已移至[入站 Adapter](../../src/routes/api/handlers/account/profile/user-profile.http.server.ts)。Composition 依 Session 主體組裝更名與刪除操作。[個人 Profile](../../src/bootstrap/operations/account/profile/user-profile.server.ts) · [Firebase Session](../../src/bootstrap/operations/account/identity/firebase-session.server.ts)
- Account 的 HTTP 操作仍接受 `inspect`。入站驗證一次後，Composition 把查詢交給既有 Ownership Service 的 `inspect`，它讀取同一帳戶的事實並核對操作者的管理權。其餘操作交給只接受異動的命令。查詢的回應及版本由瀏覽器生命週期測試核對，非 Owner 由 Session 測試驗證拒絕。[HTTP 入口](../../src/routes/api/handlers/account/ownership/manage-owners.http.server.ts) · [讀取與授權](../../src/contexts/account/application/services/ownership/ownership.ts) · [入口驗收](../../tests/integration/resource-lifecycle.spec.ts) · [拒絕案例](../../tests/e2e/session.spec.ts)
- Project 的讀取 Port 以 `ProjectListEntry` 描述當前操作者可見的容器、來源項目與視圖。Firestore 在交易中向 Repository 讀取來源投影，再組合結果；UI 保留既有公開型別名稱 `Project`。Domain 維護標題等容器規則。Table 已交付，Board、Roadmap、Group 和 Slice 的實施狀態由章程維護。[讀取 Port](../../src/contexts/project/application/ports/out/project/list-my-projects.ts) · [公開 UI](../../src/app/features/project/index.ts) · [Project 章程](../../src/contexts/project/CONTEXT.md)
- 依 AST 匯入與來源回查，`adminFirestore` 所在模組提供 Admin SDK 初始化，`withPrincipal` 所在模組取得 Session 主體。Repository 與 Project 的 Firestore Adapter 分別實作來源 Port。交易內跨域讀取使用提供方公開契約。保留各自的初始化與交易所有者。[Session 主體](../../src/bootstrap/operations/account/principal.server.ts) · [Repository Adapter](../../src/bootstrap/dependencies/repository/firestore/repository.server.ts) · [Project Adapter](../../src/bootstrap/dependencies/project/firestore/project.server.ts)

## Repository 的狀態命令

Issue 與 Discussion 的狀態命令各自定義在 Repository Domain。Application 執行操作者授權，Firestore Adapter 在交易中取得目前版本及來源資源，呼叫對應的 Domain，保存結果。跨 Context 傳遞 Issue 的穩定 ID，Contract 維護 Issue Trace，Project 維護 Item 的收錄身分。Issue 的關閉原因及 Discussion 的回答均不構成合約驗收。[Issue 狀態](../../src/contexts/repository/domain/issue/issue.ts) · [Discussion 狀態](../../src/contexts/repository/domain/discussion/discussion.ts) · [Contract 章程](../../src/contexts/contract/CONTEXT.md) · [Project 章程](../../src/contexts/project/CONTEXT.md)

GitHub 以 Issue 追蹤工作，允許從已有討論建立新 Issue；Project 在使用者或組織層級收錄工作。本庫由 Repository 配置新 Issue 的識別與編號、複製討論當時的內容並保存來源引用。這個操作無須 Project 或 Contract 寫入。[GitHub Issues](https://docs.github.com/en/issues/tracking-your-work-with-issues/about-issues) · [GitHub Discussions](https://docs.github.com/en/discussions/managing-discussions-for-your-community/managing-discussions) · [GitHub Projects](https://docs.github.com/en/issues/planning-and-tracking-with-projects/learning-about-projects/about-projects)

| 資源與聚合              | 授權、一致性及生命週期                                                                                                                                                                 |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository              | 單一 User 或 Organization 擁有庫。來源用例解析操作者與權限，交易重讀庫及適用的 Owner 版本；封存限制內容寫入，移轉保留穩定 ID。                                                         |
| Issue                   | Repository 維護 Issue 的穩定 ID、庫內編號、本文、留言、指派及關閉原因。指派重讀受指派人資格；關閉與事件投遞紀錄在同一交易提交，提交後各訂閱者獨立消費。重開保留 Issue 身分與證據引用。 |
| Discussion              | Repository 維護分類、獨立編號、本文及留言。回覆引用同一討論的頂層留言；問答分類可以採納或取消答案。關閉後仍可讀取。建立 Issue 後兩者各自變更狀態。                                     |
| Label                   | Repository 管理名稱與顏色；指派以資源種類及穩定 ID 定位同庫 Issue 或 Discussion。解除指派保留來源資源。                                                                                |
| Milestone               | Repository 管理庫內編號、期限及開關狀態。每個 Issue 同時最多一個 Milestone；替換核對既有指派，刪除時清除其指派。                                                                       |
| Contract、Contract Item | Contract Context 擁有合約、生效基準與修訂。履約標的、數量、幣別、金額與驗收規則隨基準保存；Issue Trace 由 Contract 以標的與穩定 Issue ID 維護。Repository 的狀態命令無合約寫入依賴。   |
| Project Item            | Project Context 擁有收錄身分及欄位。收錄需要 Project 管理權及來源 Issue 讀權。解除收錄保留 Issue；來源撤權時重新判斷可見性。Draft 轉正保留 Project Item 的識別。                       |

跨庫 Sub-issue 的父項唯一、無環及深廣度限制由 [Issue 關係規則](../../src/contexts/repository/domain/issue-relation-graph/relations.ts)決定。Firestore 在同一交易讀取關係圖、相關庫及圖版本，再提交關係變更。來源端管理權與目標端讀取／管理權由關係種類決定。證據固定引用同庫檔案版本，讀取時重新確認來源歸屬。跨域回歸測試在正式事件訂閱者接線下，逐筆比對 Issue 完成前後的合約文件、修訂歷史及 Issue Trace。[履約基準回歸](../../tests/integration/discussion-issue-contract.test.ts)

## 本輪語意核對與處置

| 優先 | 證據與根因                                                                                             | 影響、處置及可觀察的驗收條件                                                                                               |
| ---- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| 高   | Notification 查核以否定比較排除逾期，NaN 與未來時間都會通過。結案派送也以否定比較判斷綁定時間。        | 一次性憑據只能在簽發後十分鐘內使用；派送只接受可確認於結案前或同時生效的綁定。測試期限兩側、已使用、無時間及非有限時間。   |
| 高   | Contract 登錄與入站 Adapter 驗證履約標的，修訂用例直接呼叫 reviseBaseline 時卻接受空清單或無效標的。   | 由既有標的規則驗證新增清單；拒絕修訂時重讀歷史應完全相同，有效修訂仍可提交。                                               |
| 中   | Account 直接 Owner 指派的新增、移除與移轉由命令處理器自行運算。                                        | 將成員資格及 Owner 集合轉換放回既有 ownership Domain。沿用 Port、IAM 決策、最後 Owner 防護及來源交易。既有移轉用例須通過。 |
| 文件 | Profile 的 HTTP 接入已位於 Adapter，但先前的待確認清單仍指向 Composition。Context 文件驗證只要求非空。 | 修正文意；針對 Context 章程與詞彙的相對路徑提供有效與失效參照測試，讓移動來源後的失效連結可被發現。                        |

| Context      | 主要事實與協作界線                                                                        | 回查入口                                                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Account      | 帳戶、所有者關係與版本；由已授權用例提交異動。                                            | [Owner 操作](../../src/contexts/account/application/commands/ownership/manage-owners.ts)                                 |
| IAM          | 成員角色、具名授權及有效權限判定；由來源資源套用判定。                                    | [授權語言](../../src/contexts/iam/language.md) · [具名授權驗收](../../tests/integration/repository-named-access.test.ts) |
| Repository   | 庫內 Issue、Discussion 及關係各有生命週期，來源交易產生可供其他 Context 消費的事實。      | [來源規則與交易入口](../../src/contexts/repository/CONTEXT.md)                                                           |
| Contract     | 生效基準、修訂、標的及 Issue Trace 以 Contract 為交易所有者；Issue 完成後仍保留履約狀態。 | [跨域回歸](../../tests/integration/discussion-issue-contract.test.ts)                                                    |
| Project      | 收錄身分及欄位屬於 Project，來源可見性依來源契約重新判定。                                | [Project 規則與驗收](../../src/contexts/project/CONTEXT.md)                                                              |
| Notification | 個人接收狀態、群組綁定與派送資格；LINE 維護傳輸結果。                                     | [群組與收件匣](../../src/contexts/notification/CONTEXT.md)                                                               |
| Explore      | 讀取已授權來源、匹配、排序與截取結果；來源 Context 保有寫入權。                           | [搜尋用例](../../src/contexts/explore/application/queries/search/search-resources.ts)                                    |
| Automation   | 尚無獨立的執行或持久化契約。跨庫自動化的觸發條件與資料所有者待業務決策。                  | [Automation 章程](../../src/contexts/automation/CONTEXT.md)                                                              |

Watch 與 Subscription 的啟用條件、通知原因及使用者操作仍待定義；目前已交付的指派與結案通知沿用各自的來源事件。

Account 的公開輸入要求 organization:UUID，部分既有來源資料及跨域讀取使用 organization: 前綴辨識類型。對既有非 UUID 資料的可讀性、盤點及遷移政策尚待決策，尤其涉及 IAM 與 Repository 的讀權。[輸入契約](../../src/contexts/account/contracts/account-selection.ts) · [有效權限入口](../../src/bootstrap/operations/iam/resource-owner-access.server.ts)

新增及維護 Context 規則時，從章程或詞彙連到實際來源；架構驗證會檢查其中相對檔案連結的目標是否存在。業務規則由領域測試驗證，同一規則的交易與拒絕結果由正式入口或 Emulator 驗證。操作產生器仍只建立傳輸入口，業務聚合與 Port 由實際用例決定。[架構反例](../../tests/architecture/boundaries.test.mjs) · [Scaffold 驗收](../../tests/architecture/scaffold-operation.test.mjs)

### 排程與刪除工作的測試隔離

在固定 SHA `9073e526c6d57680f0d2677cf3f4db7b86db7ee5` 首次全量驗收時，帳戶刪除案例在 Firestore 已提交、Auth 清理尚未執行的斷點，讀到使用者已被刪除。排程整合測試在同一 Emulator 預設專案掃描所有待處理工作。空佇列案例改用專屬 demo 專案，沿用原排程入口及真實 Emulator；刪除恢復測試仍驗證同一組生產用例。[排程入口驗收](../../tests/integration/retry-repository-events.test.ts) · [刪除與重試](../../tests/integration/resource-lifecycle.test.ts)

桌面團隊案例額外操作建立團隊、指派、解除、子團隊、設定及兩次帳戶更名。首次瀏覽器驗收在重新載入時耗盡整個案例的 30 秒額度，當時頁面仍在載入。依既有 Playwright 慣例標示這個長流程；手機案例及每個畫面斷言沿用原有期限。[團隊端到端驗收](../../tests/browser/team-switcher.spec.ts)

## 需要業務或外部條件的決策

| 事項                  | 可選方案及影響                                                                               | 建議與啟用條件                                                                       |
| --------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 非 UUID 的歷史組織 ID | 維持舊資料讀取能保留既有關聯；全面收緊讀取會影響名冊、來源授權與舊網址。                     | 新寫入維持驗證。由資料所有者提供歷史資料分布、引用與遷移規則，再決定是否收緊舊讀取。 |
| Watch 與 Subscription | 只保留已實作的指派和結案通知，或新增使用者可設定的通知原因；後者牽涉開啟、取消、去重與撤權。 | 等產品指定第一個資源、原因、接收者及取消後待送紀錄的處置，再交付對應用例。           |
| 跨庫 Automation       | 現有庫內 Workflow 由 Repository Actions 維護。跨庫編排需定義觸發者、目標庫執行權與失敗重送。 | 維持現有歸屬，待出現具體跨庫工作與授權模型再啟用 Automation。                        |

## 固定快照驗收結果

本機標籤 `architecture-semantic-review-ce3d54a` 指向提交 `ce3d54aa106385f0275de44b5da9bf08c7fedf3b`，tree 為 `53bdb6ed0b595664d4e8a91d8ce618498d3bc50a`。在獨立工作樹執行 `VERIFY_FORMAT_BASE=HEAD^ pnpm verify:full`，使用獨立 Firebase Emulator 與 LINE 模擬器連接埠。驗收前後 HEAD 與 tree 相同，Git 工作樹乾淨，程序結束碼為 0。

架構檢查、操作契約、lint、格式、建置、型別與 bundle 預算通過。146 項 Node 測試、50 項主要 Playwright 測試、2 項 Firebase 身分測試、3 項 Firebase 瀏覽器測試與 1 項 Rich Menu 渲染測試全數通過。AST 視圖涵蓋 692 個模組、1,718 筆相依、710 處持久化呼叫及 43 筆集合所有權。Graphify 重建 3,744 個節點；Repomix 收錄 602 個檔案。LSP 已回查所有權查詢、命令、Project 清單投影及 Explore 的 Repository 讀取入口。正式 Firebase 與 LINE 服務，以及並行中的 LINE 整合變更，均在此提交驗收範圍之外。
