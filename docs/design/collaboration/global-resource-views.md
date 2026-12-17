# 全域資源檢視計畫書

**狀態** · 第一節記錄現行全域入口。後續的索引與投影依各階段驗收啟用。

## 1. 架構

使用者透過單一入口查詢自己有權存取的儲存庫、專案、Issue 和 Discussion。資源原地由來源 Context 維護，Bootstrap 組合查詢結果。Repository 收件匣管理收件者與通知狀態，組織洞察顯示觀看者可見的儲存庫與專案數。

| 元件                   | 現況                                                                                 | 最終責任                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Account、IAM           | 提供帳戶、成員與授權評估                                                             | 提供可信身分、有效 Owner 與授權事實；來源依自己的讀取規則交付資料                      |
| Repository、Project    | 提供來源清單及資源操作，Issue 和 Discussion 以 Repository 為範圍讀取                 | 持有資源生命週期、正式連結、公開讀取契約及已成立的事件                                 |
| Account 目錄與來源查詢 | `/explore` 由 Repository 提供公開摘要，`/search` 及全域清單由 Bootstrap 組合來源查詢 | Account 提供候選範圍，Repository 與 Project 各自驗權，App 排序。全文索引另依階段驗收。 |
| Repository 收件匣      | 已有個人收件匣、指派通知與 Repository 訂閱                                           | 處理來源事件、收件者、通知串和個人狀態；提供授權後的明細與計數                         |
| 組織洞察               | 組織頁與 Dashboard 共用既有查詢                                                      | 兩份清單齊備後分別依 ID 去重計數；不另存統計資料                                       |
| App                    | 已有 Mini App、Explore、Search、Dashboard 與 Notifications 入口                      | 組合前述能力；以 TanStack Query 管理遠端查詢，以 TanStack DB 維護有即時需求的局部集合  |

[公開瀏覽、搜尋與全域清單](../../../src/contexts/README.md#從既有-operation-id-找來源)沿用 `explore.resources.*`。搜尋與清單在單次 RPC 內組合來源，直接授權的儲存庫由 Repository 補入。標題比對共用 [Core 函式](../../../src/core/query/title.ts)，每類標題比對保留前 50 筆。App 負責最佳符合及名稱排序。

Firestore 保存來源事實。全域清單先由伺服器組合有界來源查詢，經量測再決定是否建立可重建的讀取投影。全文搜尋規劃先以 Typesense 驗證，Elasticsearch 的採用以分析器、查詢能力及維運需求為依據。 [架構矩陣](../../development/architecture.md)

### 全域入口

| 入口              | 路徑與預設行為                                             | 來源與操作                                                                                                |
| ----------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Application Entry | `/` 完成 LINE 與 Session 後決定目的地                      | 保留既有搜尋參數及片段；不建立業務資料                                                                    |
| Home              | `/home` 個人工作中心；右側共用時間軸（窄螢幕置於主內容後） | 指派給我的未關閉 Issue、未完成個人待辦首批；個人資料不隨 Owner 選取改變                                   |
| Dashboard         | `/dashboard` 個人現況與目前組織洞察                        | 授權後未關閉指派 Issue 數（不完整時標下限）、未讀通知數、選定 Organization 的可見 Repository／Project 數  |
| Explore           | `/explore` 逐頁瀏覽公開發布的程式庫                        | Repository 依當前公開設定揭露摘要，依穩定 ID 接續                                                         |
| Search            | `/search` 初始等待輸入，網址保存搜尋條件                   | 以名稱比對有權查閱的帳戶、組織、程式庫和專案，可依類型篩選及名稱排序                                      |
| Notifications     | `/notifications` 預設 Inbox                                | 處理通知、邀請與審核，提供未讀、已儲存、已完成、訂閱管理及通知設定                                        |
| Feed              | `/feed` 來源發布的公告；右側共用時間軸                     | 沿用目前 Owner 與 Repository 公告過濾及分頁；時間軸為本人可讀已確認對話事項，不是公告或開發提交的人工資料 |
| All Issues        | `/browse/issues`                                           | 支援狀態及指派給本人篩選，開啟來源 Issue                                                                  |
| All Repositories  | `/browse/repositories`                                     | 開啟來源 Repository                                                                                       |
| All Projects      | `/browse/projects`                                         | 以來源 Owner 與專案編號開啟                                                                               |
| All Discussions   | `/browse/discussions`                                      | 支援狀態篩選，以來源 Repository 和討論編號開啟                                                            |

`workspace` 為既有 URL 搜尋參數，代表 Account Selection，並非領域實體。保留此公開契約、既有 Firestore 存取訊號及 Session Storage 識別，不進行資料遷移。入口僅在登入後改寫 URL；LIFF 擁有的主重導向由 SDK 處理。

四個資源清單預設涵蓋所有可列帳戶，依登入者的資源關聯列出，按 Owner、Repository 和來源 ID 的固定順序接續。每頁重新確認來源讀權，顯示暫時無法讀取的來源與可續讀的範圍。LINE Rich Menu 沿用四個清單的既有網址。

全域頁首提供位置導覽、搜尋、建立、通知與帳戶選單。桌面側欄可收合，手機使用抽屜。右上搜尋或 Ctrl／⌘+K 在原頁開啟快速搜尋對話框，首次載入時維持頁首位置，沿用 Explore 查詢；明確選取結果才導航，進階搜尋保留 /search 與既有深層連結。在完整搜尋頁的快捷鍵重新聚焦輸入。右上帳戶選單直接開啟本人狀態對話框，不經 Profile；舊 status 參數維持相容。側欄不重複搜尋與通知，Home 與 Dashboard 保留獨立入口。Home 下方依序顯示所有議題、所有儲存庫、所有專案與所有討論。Dashboard 下方依序顯示 Explore 與 Feed。Create 以當前 Owner 開啟既有建立表單，來源用例判定建立資格。各頁使用同一登入邊界與依身分隔離的 Query Client。

產品參考涵蓋個人工作起點、通知收件匣、公開探索與 Primer 的位置導覽和操作清單。 [GitHub 個人儀表板](https://github.com/dashboard) · [GitHub 通知](https://docs.github.com/en/subscriptions-and-notifications/concepts/about-notifications) · [GitHub Explore](https://github.com/explore) · [Primer Breadcrumbs](https://primer.style/product/components/breadcrumbs/) · [Primer ActionList](https://primer.style/product/components/action-list/)

## 2. 靜態依賴

下圖只列全域清單的主要直接匯入，箭頭指向被匯入的模組。全庫規則見[整體依賴圖](../../development/architecture.md#整體依賴圖)，執行順序見[第七節](#7-執行流程)。

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Feature["Account Feature · useGlobalResourcePage"] --> RPC["Server Function · list-global-resources"]
    Feature --> Client["Account · client"]
    RPC --> Contract["Account · 操作契約"]
    RPC --> Entry["Bootstrap · account/index.server"]
    Entry --> Actor["listGlobalResourcesForActor"]
    Actor --> Directory["Bootstrap · directory-page"]
    Actor --> Providers["Account、Project、Repository 的 collaboration 組裝"]
    Directory --> Account["Account · listDirectoryPage"]
    Directory --> Project["Project · scanProjects"]
    Directory --> Repository["Repository · scanRepositoryResources"]
```

[查詢組裝](../../../src/bootstrap/operations/account/all/list-global-resources.server.ts)核對觀看者並注入來源讀取能力。[分頁組裝](../../../src/bootstrap/operations/account/all/directory-page.server.ts)依資源種類選擇來源掃描器，經各自的公開 application 契約交給 Account 目錄分頁。全文索引屬後續計畫。

跨域查詢的組裝放 `bootstrap/operations`，事件訂閱放 `bootstrap/events`，跨域依賴提供者放 `bootstrap/dependencies`。來源持久化依架構矩陣放在對應 Context 的 Adapter，外部服務的 SDK 封裝放 `infrastructure/integrations/<platform>`。UI 依賴公開客戶端契約；私密索引及 Admin SDK 留在伺服器。

## 3. 跨邊界依賴矩陣

| 消費方 → 提供方                                   | 公開契約或 Port                                                                    | 授權與一致性                                                         |
| ------------------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Bootstrap → Account                               | 取得觀看者成員範圍、公開帳戶摘要                                                   | Owner 範圍用於選候選來源；資源欄位依來源讀權決定                     |
| Bootstrap → Repository                            | 可讀儲存庫、Issue、Discussion 的分頁摘要                                           | 來源區分容器摘要與內容讀權，支援直接授權                             |
| Bootstrap → Project                               | 可讀專案的分頁摘要                                                                 | Project 決定可讀範圍；專案項目引用的 Issue 仍依來源讀權              |
| 來源用例 → IAM 與授權來源                         | 既有身分、有效 Owner、名冊與資源角色評估                                           | 使用實際觀看者及當前來源世代，授權與業務政策各由既有責任方判斷       |
| Repository 來源事件 → 協作收件匣、群組派送        | [協作通知與群組派送](../../../src/contexts/repository/ports.md#協作通知與群組派送) | 收件匣依當前讀權提供明細與計數。群組派送另查儲存庫狀態、綁定與在席。 |
| Bootstrap → 搜尋 Adapter（規劃中）                | 查詢候選、取得排序與選集資訊                                                       | 結果揭露前確認來源權限、版本及欄位；搜尋索引允許延遲                 |
| 組織洞察 → Repository、Project                    | 沿用各來源授權清單                                                                 | 缺任一來源時不顯示計數，失敗可重試                                   |
| Dashboard → 帳戶目錄、Repository 收件匣、組織洞察 | 公開客戶端查詢                                                                     | 各區塊獨立追蹤載入、授權、失敗及完整性                               |

## 4. 約束

- **識別** · 來源公開契約定義穩定識別與導覽定位。全域命中承載來源參照與可揭露摘要。Repository 移轉時沿用來源穩定庫 ID；以庫內編號導覽的 Issue 與 Discussion 仍依其來源參照去重。共用形狀的准入與 ResourceRef、ActorRef、Authorization、Query、Pagination、Event、Projection 歸屬見 [Core 契約所有權](../../../src/core/README.md#全域資源契約所有權)。跨域關係的查詢、兩端權威及授權差異見 [Resource Relationship](../../../src/contexts/domain-map.md#resource-relationship)。
- **清單契約** · 輸入包括種類、範圍、支援的篩選、排序及不透明游標。輸出包括有界摘要、下一頁游標及涵蓋狀態。排序包含穩定識別作為同值排序鍵。游標綁定觀看者、查詢條件及來源進度，每頁重新確認授權。資料變動時依來源分頁語意處理；需要一致快照的用例須另行證明支援。
- **揭露範圍** · 當前讀權涵蓋明細、搜尋建議、高亮、facets、總筆數和指標。無法證明完整授權選集時，省略全量計數及 facets。分頁不完整時揭露涵蓋狀態。Admin SDK 路徑由用例執行來源授權。 [Firestore 查詢與安全規則](https://firebase.google.com/docs/firestore/security/rules-query)
- **快取與增量** · TanStack Query 以登入觀看者及查詢範圍隔離快取；切換身分、收到授權失效訊號或重新驗證失敗時，移除受影響資料並重新查詢。局部即時集合可沿用 Firestore adapter。鎖檔中的 TanStack DB 透過 `@tanstack/db-ivm` 使用源自 d2ts 的增量維護。Live Query 只對它收到的資料運算；已載入頁面的聚合只代表該資料窗口。 [鎖檔](../../../pnpm-lock.yaml)（在 `snapshots` 搜尋 `@tanstack/db@`，核對其 `dependencies`） · [現有 Adapter](../../../src/infrastructure/integrations/firebase/client/firestore/collection.browser.ts) · [TanStack IVM](https://github.com/tanstack/db/blob/main/packages/db-ivm/README.md)

### 投影與可靠投遞

[Repository Event Bus](../../../src/contexts/repository/CONTEXT.md#repository-event-bus) 將來源事件與各訂閱者的待投遞工作一併提交。每頁消費效果與游標推進同時提交，最後一頁才移除工作。失敗保留工作供重試，單輪零失敗仍可能有待續頁。Issue 關閉的 [Actions 內部訂閱](../../../src/contexts/repository/domain/actions/README.md#內部訂閱觀測)另以獨立交易記錄投遞錯誤，觀測失敗時可能沒有該筆紀錄。新增投影消費者時，以下條件隨階段 C 驗收。 [現有 Repository event bus](../../../src/infrastructure/messaging/event-bus/repository/repository-event-bus.server.ts)

| 邊界       | 啟用規格                                                                                                                                                                                                                                              |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 發布與確認 | 對實際已發布的事件沿用既有投遞；若來源缺必要事實，先補來源公開契約或以有界來源快照建立基準。外部寫入在可重試交易回呼外執行；收到可核驗結果後才確認完成。崩潰在外部寫入與確認之間時，使用同一冪等鍵重試或對帳。                                        |
| 冪等與順序 | 以來源參照、消費者、投影世代和事件 ID 識別處理；依來源單調版本防止倒序覆蓋。搜尋 upsert／刪除原子地比較版本或由單一序列寫入維護版本。刪除標記保存至舊事件及重建重疊區間皆已越過。                                                                     |
| 重試與失敗 | 沿用現有工作排程與有界輪巡，外部消費者明定逾時、退避、最大批量與並行、可重試和需要人工處置的失敗。保存事件／消費者 ID、嘗試次數、最後時間、原因分類與水位，供對帳和有界重送；待修復紀錄與缺口保留至確認，不寫入敏感內容。                             |
| 權限失效   | 使用當前來源授權及可揭露欄位重新確認搜尋候選與通知範圍。撤權或刪除可先阻擋讀取，再異步移除投影。索引無法證明當期資格與完整選集時，省略受影響的派生結果或標示不完整。快取訊號沿用 Workspace 的存取失效機制。                                           |
| 重建與切換 | 每一代定義來源、欄位白名單、初始水位、可重放區間、保留及清除條件。取得可證明覆蓋的基準快照，重放追至切換水位，以 ID、版本、刪除及失權樣本對帳後切換。失敗保留已驗收的讀取路徑；切換後按核准期限清除舊代。無可靠游標或缺口無法閉合時維持現有讀取路徑。 |

## 5. UI 組合

| 畫面          | 呈現與互動                                                                                                      | 組合位置                                                                                |
| ------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| All Resources | All Repositories、All Projects、All Issues、All Discussions。類型、範圍、篩選及排序寫入網址；點列進正式來源路由 | Workspace 導覽與頁面，重用帳戶目錄查詢和來源摘要連結                                    |
| Search        | 沿用 `/search` 的搜尋輸入及類型篩選；全文索引啟用後再呈現有授權且有完整口徑的高亮和 facets                      | `app/widgets/resource-search`                                                           |
| Notifications | 沿用明細、已讀、收藏、完成、計數與來源導覽                                                                      | `app/features/repository/inbox`，供通知頁及 Dashboard 使用                              |
| Dashboard     | 個人未關閉指派 Issue 與未讀計數，選定組織的可見儲存庫與專案數                                                   | `app/pages/global` 組合跨域 widget，重用來源查詢                                        |
| 待辦與日曆    | 首頁的個人待辦連至 `/tasks`。LINE 選單的排程連至 `/calendar`，支援 Repository 範圍深連結                        | 各頁沿用 Project 與 Content 的來源操作。Repository 選取及行程讀寫仍經既有來源查詢與授權 |

Home 與 Feed 共用 Conversation 已確認事項的來源授權查詢與時間軸，不另存活動紀錄。Home 的待辦只預覽第一個來源頁，若有下一頁不得宣告全部完成。Dashboard 不讀取個人待辦或時間軸。沒有可信來源的 AI 助理與最近使用紀錄不建立空殼或假資料。

清單區分載入、完整空白、部分結果及查詢失敗。Dashboard 各區塊獨立重試。Project 內部的已儲存 Table 視圖依 Project 的項目與欄位契約呈現。 [Project 視圖](../../../src/app/features/project/views/README.md)

## 6. 驗收矩陣

| 階段 | 案例                                                       | 正式入口可觀察結果                                                               | 驗證層                           |
| ---- | ---------------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------- |
| A    | 跨兩個組織、跨 Owner 同名、直接授權、僅摘要權限            | 全域 Repository 與 Project 清單正確去重，來源連結正確，摘要權限只得到允許欄位    | 用例、Firestore Emulator、瀏覽器 |
| A    | 同值排序、翻頁、來源失敗、跨查詢重用游標                   | 固定資料下分頁無漏列或重複；部分失敗顯示涵蓋狀態；不相容游標遭拒                 | 契約、整合                       |
| B    | 跨庫 Issue／Discussion、儲存後切換登入身分、套用檢視前撤權 | 跨庫皆可定位原資源；帳戶各自保存條件；套用時結果反映現行讀權                     | 整合、瀏覽器                     |
| B    | 同一事件兩位收件人、重送、倒序、派送前撤權                 | 通知依收件者獨立；重送與舊版事件維持正確狀態；失權後明細、計數及派送遵守當前授權 | 用例、Emulator                   |
| B    | 已讀資料重驗、登出或切換身分                               | 清單、收件匣與 Dashboard 移除對應快取；區塊分別呈現狀態                          | 瀏覽器                           |
| C    | 正體中文、英文混合、拼字差異，及撤權後索引仍有舊資料       | 相關性符合驗收語料；舊內容無法透過命中、摘要、高亮、建議或計數取得               | 搜尋整合、瀏覽器                 |
| C    | 建立、更新、刪除事件重送或倒序                             | 索引以最新版本收斂，舊事件無法復活刪除資料                                       | Adapter 整合                     |

以本庫既有驗收入口執行受影響的檢查，記錄版本、案例、環境與結果。階段 A、B 量測頁面延遲、Firestore 讀取量及候選掃描量；階段 C 補索引水位與撤權案例。效能和資料新鮮度門檻依驗收環境基線定案。 [專案驗收入口](../../development/workflow/pnpm.md#驗收入口)

目前 A、B 的全域清單使用固定的來源 ID 遍歷順序，全域清單依來源類型及登入者目前的資源關聯列出項目。Home 的個人工作清單及 Dashboard 的個人計數共用指派篩選與同一查詢。每頁最多交付 20 筆，並最多推進 8 次來源頁讀取。Repository 以當前帳戶名冊決定可用的原生索引分支，各分支依相同游標取有界候選，再於同一交易驗權、去重及排序。每頁的來源呼叫預算與 Firestore 文件預算分開計算。跨 Owner 的 Membership 與直接授權探索仍會讀完相符候選，Repository 收件匣也會跨候選頁查核仍可揭露的通知。 [全域查詢用例](../../../src/contexts/account/application/queries/directory/list-directory-page.ts) · [Repository 來源讀取](../../../src/bootstrap/dependencies/repository/firestore/repository.server.ts)

### A、B 讀取成本與上線驗收

固定合成資料分布，涵蓋多 Owner、稀疏 Team／直接授權、摘要權、撤權及空集合。使用既有基線及瀏覽器案例：

```sh
pnpm firebase:exec 'GLOBAL_RESOURCE_BASELINE=1 node --import ./tests/support/node-suite.ts --test tests/integration/global-resource-baseline.test.ts'
pnpm firebase:exec 'pnpm exec playwright test tests/browser/mini-app-navigation.spec.ts --grep "全域入口|Dashboard 冷導航" --repeat-each=3 --retries=0 --reporter=line,json'
```

量測 SDK 交付的查詢／點讀文件、來源呼叫、放大率、P50/P95、冷殼層、RPC 及渲染；零列以絕對讀取量表示。Emulator 不證明計費讀取、索引掃描或服務端重試；正式 Query Explain 與監控另驗。Repository 以 directReaders、directRoles、teamReads 原生索引縮小候選，保留舊 Team 格式及當前世代驗權。先證明讀取量與實際瓶頸，再考慮投影；歷史數字與修正紀錄由 Git 保存。

| 正式上線門檻      | 驗收方式                                                                                                                                                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 授權與涵蓋狀態    | 各授權分布對照完整期望集合，逐頁無重複或遺漏；拒絕跨查詢游標；撤權後零失權列、計數或來源連結。                                                                                                                                                               |
| 可重現的文件成本  | 固定合成資料中，稀疏 Repository 查詢最多 12 份文件，對應 Saved View 最多 40 份。保留每頁最多 20 列及 8 次來源頁呼叫檢查。雲端按資料分布與讀取配額驗收索引掃描、計費讀取與放大率。                                                                            |
| 雲端 P95 與瀏覽器 | 提案門檻為單次資料查詢 P95 ≤ 750 ms，Dashboard 導航至未讀資料可用 P95 冷導航 ≤ 5 秒、暖返回 ≤ 2 秒。以具正式索引與流量分布的隔離預備環境驗證，固定版本，每個場景冷啟動、暖返回及撤權至少 30 筆；另以零重試完成 20 次端到端導航，分段記錄 shell、RPC 與渲染。 |
| 快取與發版        | 暖返回以實際 RPC 次數驗證重讀或合併效益，收到撤權或登出後清除舊讀取結果。三個 Repository 原生索引須在目標環境建置完成，並以 Query Explain 的實際索引計畫和掃描量核對後才啟用。                                                                               |

**發版條件** · 正式雲端驗收須具備已授權的預備環境、驗收身分及待發布版本的證據。任一缺失時維持 **Blocked**。

### 通知共用讀取

現在由 Repository 在每批來源驗證交易內先依通知串的 Repository 候選位置查核當前權限，再讀仍有機會回傳的 Issue，並逐筆比對 Issue 的實際 Repository。暫存或歷史通知串的 Repository ID 只縮小範圍。查詢與狀態異動均採同一來源查核。第一頁用既有游標區分精確未讀數及下限，保留通知串快照與當前來源資格的查詢語意。 Inbox 續頁游標以正規化後的觀看者、Repository、View、未讀條件、搜尋詞與排序建立作用域識別；不相容游標及總覽查詢的游標遭拒。未帶作用域識別的舊游標不再續頁，需重新讀取第一頁。作用域識別不是簽章或授權依據，每頁仍查核當前來源資格。 每次明細讀取最多掃描 8 批、每批 41 筆通知串候選，回傳至多 40 筆符合條件的列。已驗權但未符合搜尋條件的候選仍可推進游標；有續頁的空結果不代表遍歷結束。游標只包含已驗權的通知位置，不以失權列作為公開游標。達預算且沒有可安全推進的位置時回報讀取失敗；不保證長段失權候選之後的資料可在此限制內抵達。

Inbox 與 Dashboard 共用同一份 TanStack Query options、正規化篩選和觀看者鍵。 快取識別沿用來源輸入驗證與游標作用域的有效查詢語意：搜尋首尾空白與大小寫等價，訂閱明細忽略未讀旗標，總覽忽略明細篩選；保留觀看者、總覽種類與完整游標位置，無效輸入不得共用合法結果。快取識別不作為 RPC 輸入，保留合法原始搜尋詞，避免 Unicode 小寫展開後超過輸入長度限制。同鍵的進行中查詢只送一次，撤權訊號清除該身分的資料。無觀察者時沿用工作區的快取釋放設定，重新進入畫面時再次驗證權限。沿用伺服器查詢。評估 TanStack DB 增量處理前，須確認來源集合可安全保留，並量測資料交付前後的成本。

固定基線的正常讀取預算 ≤ 135 份文件、撤權後 ≤ 115 份；驗證未讀列、續頁、查詢合併、撤權清快取及收件者隔離。延遲以本輪資料分布及環境重新量測。[讀取基線](../../../tests/integration/global-resource-baseline.test.ts) · [快取測試](../../../tests/workspace-query-scopes.test.ts) · [通知整合驗收](../../../tests/integration/notification-inbox.test.ts)

### 正式雲端驗收解鎖程序

1. 確認獨立預備環境的專案 ID、Firestore 資料庫 ID 與區域、部署 URL、版本及測試帳戶。以核准的種子身分在該環境建立合成資料、模擬授權與撤權。應用執行身分沿用部署環境既有最小權限，驗收讀取身分能查核種子資料與執行 Query Explain。
2. 由有索引管理權的部署身分套用索引清冊。記錄 Repository 與 notificationThreads 所需複合索引的 READY 狀態，並從部署版實際請求核對 Admin SDK 使用的資料庫。 [索引清冊](../../../src/infrastructure/integrations/firebase/deployment/firestore/firestore.indexes.json)
3. 用各代表性查詢與分頁游標執行 `explain({ analyze: true })`，保留使用的索引、`index_entries_scanned`、`documents_scanned`、`readOperations` 與計費明細。只讀驗收身分需具備執行實際查詢的 IAM 權限。若需核對整條請求的讀取量，另由監控讀取身分在隔離時窗取 Firestore 讀取指標，記錄請求量、空查詢與點讀；Explain 的單一查詢統計與整條 RPC 的成本分列。 [Firestore Query Explain](https://cloud.google.com/firestore/docs/query-explain)
4. 用部署版及同區域測試客戶端量測冷啟動、暖返回、撤權重讀各至少 30 筆，記錄 P50/P95、RPC 次數及授權結果。採上一節的延遲門檻及 20 次零重試導航，對照同份資料的通知讀取預算。索引或任一門檻缺證據時保留 **Blocked**。

預備環境的種子身分須具備合成資料的寫入權，部署身分須具備索引管理權（例如 `roles/datastore.indexAdmin`）與既有發布權。預先核對 Explain 執行者的 `datastore.entities.get`、`datastore.entities.list` 等查詢所需權限，以及監控讀取者的 `monitoring.timeSeries.list`。只將這些權限授予核准的預備環境身分。

### 機械化約束與啟用門檻

| 不變量                                | 既有入口與覆蓋                                                                                                                                             |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core 技術中立、Context 依賴公開且具名 | `pnpm check:architecture` 的匯入白名單、解析依賴與具名映射；反例走既有 `tests/architecture/boundaries.test.mjs`。共同語意及純度另由契約審查與純測試確認。  |
| 來源資料與投影分屬各自所有者          | 架構檢查比對 Firestore 集合清冊與 Adapter 路徑。階段 C 的 Adapter 整合驗證外部寫入只作用於投影，從來源事件或公開讀取可重建同一結果。                       |
| 全域查詢按當前觀看者授權              | A、B 以正式 server function、Emulator 和瀏覽器案例驗收同筆資源在成員、摘要讀者與撤權情境的列、計數、游標與快取。階段 C 加驗舊投影中的命中、facets 與摘要。 |
| 外部投影可恢復且不授權                | 階段 C 在既有 Adapter 整合套件注入重送、倒序、刪除、崩潰前後及重建交錯，確認投影、待處理紀錄、水位與原始狀態。                                             |

現行 AST 檢查提供結構證據。A 至 C 的正式行為案例隨對應功能實作並成為該階段啟用條件。

## 7. 執行流程

### 請求與事件

<a id="diagram-02"></a>

```mermaid
flowchart TD
    UI["UI 查詢"] --> Session["server function 取 session Actor"] --> Bootstrap["Bootstrap 接來源公開契約"]
    Bootstrap --> Account["Account 依來源排序與讀權取候選"] --> Merge["預算內合併摘要、游標與涵蓋狀態"]
    Merge -->|開詳情| Detail["正式來源重驗"]
    Repo["Repository 同次提交來源事件與待投遞紀錄"] --> Inbox["依接收者契約更新收件匣通知串"]
    Index["核准的來源異動更新索引投影"] -.-> Search["搜尋候選與排名"]
    Search --> Verify["來源重驗讀權及揭露欄位"] --> Result["回傳結果"]
    Result -->|確認完整授權選集| Facets["提供 facets"]
```

通知頁另組合 [Account 個人提醒與公告已讀](../../../src/contexts/account/ports.md#個人提醒)。LINE 群組通知獨立判定及派送。

### Phase 0 — Core Foundation

伺服器組裝入口共用 Principal 與必填或選填的請求主體比對。ResourceScope 與 Repository 標籤目標共用 ResourceRef。Repository 公開事件與 Repository 收件匣版本處理使用 Core 事件協定；收件匣使用 Core 的游標輸入及續頁語意。HTTP 與 RPC 按已驗證請求選擇 Operation 的輸出 Schema。Repository 的訂閱由來源事件聯集推導，沿用既有交易與投遞。 [共用契約及使用範圍](../../../src/core/README.md#公開入口)

全域清單與收件匣共用 Core 的續頁契約。帳戶目錄的涵蓋狀態描述本次來源遍歷、預算與部分失敗，由 Account 目錄的具名查詢負責。階段 C 從搜尋投影 Port 驗證世代、水位與重放需求。

### 交付順序與啟用條件

| 階段                | 交付順序                                                                                  | 啟用條件                                                                                 |
| ------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 0 · Core Foundation | 遷移共享身分、資源參照、請求綁定、游標及事件版本至 Core                                   | 架構、型別、契約及既有授權與事件行為通過驗收                                             |
| A · 全域清單基礎    | 定義資源參照與共用分頁契約 → 串接來源授權 → 上線 All Repositories、All Projects           | 授權、分頁及讀取成本有驗收證據                                                           |
| B · 協作檢視        | 源端提供跨庫有界讀取 → 加入 All Issues、All Discussions → 接 Repository 收件匣、Dashboard | 跨庫查詢符合讀取預算，撤權案例覆蓋清單、通知與儀表板                                     |
| C · 全文搜尋        | 用驗收語料選引擎 → 建立投影與版本處理 → 接入資源搜尋 → 啟用已驗證的搜尋功能               | 相比現有搜尋有可觀察收益，已驗證索引延遲、撤權、重送與服務失敗。失敗時可沿用現有標題搜尋 |

技術行為依 Context7 查得的公開文件與本庫鎖定版本核對。 [TanStack Query Collection](https://github.com/tanstack/db/blob/main/docs/collections/query-collection.md) · [Typesense 搜尋 API](https://typesense.org/docs/30.2/api/search.html)
