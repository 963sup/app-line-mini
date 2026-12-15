# Repository 領域模型

## 聚合與資源歸屬

Repository 是 Resource Container（資源容器），不是庫內所有業務資料的共同 Aggregate。依[統一資源治理契約](../domain-map.md#統一治理模型)，以資源與具名能力定位業務，按各來源不變量決定交易邊界。Repository 以穩定庫 ID 辨識，名稱與 Owner 共同定位。移轉維持庫及庫內資源身分，重驗兩端管理權、舊授權與公開性。封存限制來源命令。Scope 值不能證明當前歸屬。單庫直接角色與團隊世代是授權輸入，IAM 計算有效權限。[容器與地址](domain/repository/repository.ts) · [移轉](application/commands/repository/transfer-repository.ts)

| 模組與一致性邊界                                                                                                                 | 不變量及可觀察轉移                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Issue](domain/issue/README.md)、[討論](domain/discussion/discussion.ts)                                                         | Issue 起始 version 1，依預期版本指派、關閉或重開。留言採請求識別。Discussion 的分類決定能否採納答案；由討論建立 Issue 要保留來源與原留言。                                                                                                                                                                                                                                                                                                                                                                                                                     |
| [Label](domain/label/label.ts)、[Milestone](domain/milestone/milestone.ts)、[工作關係](domain/issue-relation-graph/relations.ts) | 標籤、里程碑指派限同庫；一個 Issue 同時最多有一個里程碑。Issue 父子與阻擋關係可跨庫，異動須檢查兩端及同種關係圖的循環。                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| [Wiki](domain/wiki/wiki.ts)                                                                                                      | Wiki 的穩定頁面身分與可變 slug、內容版次分開。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| [活動](domain/activity/check-out.ts)、[圍籬](domain/activity/check-geofence.ts)                                                  | [活動資格](domain/activity/check-in-access.ts)核對個人庫本人或組織成員資格、庫讀權與當前 Owner。同一 User 跨庫、跨 Owner 最多一筆有效可配對簽到；全域指標在同一交易重驗來源資格及世代。簽到／簽退、指標、收據與事件同時提交，晚到指令不得結束較新的場次。來源授權成立後，同一意圖可在封存後重讀既有成功收據。新收據比對完整意圖指紋及歸屬世代，不決定容器生命週期；封存阻止新異動，未配對簽到不阻止封存或移轉；來源封存、撤權或移轉後，其他合資格庫的新簽到可替換指標而不改寫歷史；未被替換的同世代指標可於資格恢復後配對。[簽到簽退收據](domain/activity/check-in-receipt.ts) |
| 星標、[貢獻](domain/contribution/period.ts)、[Pulse](domain/pulse/README.md)、[Actions](domain/actions/README.md)                | 星標是 User–Repository 關係。貢獻、參與者、期間活動及 Run 用量由各自有權的來源推導；訂閱和收件匣在 Repository 收件匣。                                                                                                                                                                                                                                                                                                                                                                                                                                              |

[來源事件](contracts/index.ts)包括 Issue 指派、關閉與活動事實。事件 ID 供訂閱者辨別同次提交。狀態與待送資料同筆建立，消費者在自己的交易保存效果及確認，失敗後重試。使用者可選的 Workflow 依[目錄篩選](domain/actions/workflows.ts)；空目錄時不得將內部成就處理當成可執行的工作流程。[事件交易](../../bootstrap/events/repository-event-bus.server.ts)

[集合所有權登記](firestore-collections.json)（commentReactions 僅為 Issue／Discussion 留言下的子集合；issueTimeline 僅為 Issue 下的新歷史事實子集合） · [操作與驗收](ports.md)

**建立一致性邊界。** [RepositoryCreation](domain/repository/repository.ts) 同時包含容器與 [VersionState](domain/repository/version-state.ts)。Domain Factory 是建立條件的權威：新庫、Fork、Template 均須具有唯一合法預設 Branch；新根庫 HEAD 為 null，衍生庫具完整可達歷史，Fork 保留來源譜系。容器識別值（repositoryReference）不能作為建立計畫。[建立用例](application/commands/repository/create-repository.ts)取得可信操作者、Owner 及版本，透過 [建立 Port](application/ports/out/repository/create-repository.ts)提交完整計畫；普通建立及版本衍生共用 [原子 Adapter](../../infrastructure/persistence/repository/firestore/repository.server.ts)，拒絕缺漏計畫並一併寫入容器、名稱及版本狀態，收據在呼叫交易同時成立。沒有新增資料集合或通用交易框架。庫內其他業務資源仍保持獨立聚合。

## 模組裁定

| 現行模組                       | 模型角色與設計決定                                                                                                                                                                                   | 決定交易邊界的反例                                                                                                                                                                                                                       |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| repository、庫授權             | Repository 根治理歸屬、名稱、封存與直接授權。地址為值；有效角色由 IAM 評估。                                                                                                                         | 移轉後用舊 Owner 或舊授權寫入必須失敗。容器版本無法取代每筆 Issue 的版本。                                                                                                                                                               |
| issue                          | Issue 根保留留言、指派、關閉理由與來源版本。提及解析為純規則。                                                                                                                                       | 關閉父項只改變該 Issue 的狀態。                                                                                                                                                                                                          |
| issue-relation-graph           | 父子與阻擋關係都依同種關係的全圖檢查循環；父子關係另受唯一父項、深度與廣度限制。                                                                                                                     | 改掛父項時，原邊、新邊及按關係種類共用的圖版本一起提交。即使兩端分屬不同庫，也要阻止第二個父項和循環。[規則](domain/issue-relation-graph/relations.ts) · [交易](../../bootstrap/dependencies/repository/firestore/relations.server.ts)   |
| discussion                     | Discussion 根管理留言、回覆與答案引用。Category 決定可用格式，採納及關閉分別轉移。                                                                                                                   | 回覆既有回覆或選取另一討論的留言不能建立合法關係。轉成 Issue 保留來源身分。                                                                                                                                                              |
| label、milestone               | 保留兩種可獨立維護的分類資源。Label 的正規化名稱、顏色和 Milestone 的期限是值。指派是資源間關係。                                                                                                    | 同一 Issue 可有兩個 Label；第二個 Milestone 必須取代原指派。不可用同一個多選模型表示兩者。                                                                                                                                               |
| wiki、Content File（外部來源） | Repository 的 Wiki Page 維護頁面與修訂；Content 的 File 根維護可被引用的固定 Revision。Repository 持有 Issue 證據關係，頁面按穩定 ID 改名。                                                          | File 新增一版仍可核對舊版，Wiki 改 slug 仍是原頁。兩者各自處理版本競爭。                                                                                                                                                                 |
| activity                       | CheckInSession 記錄簽到與可選配對的簽退。位置及精度是值；資格、圍籬及可配對世代是政策。ActiveCheckIn 以全域 User 為唯一一致性鍵，和接受的 CheckInSession、收據及事件原子提交，不推導工時或出勤義務。 | 晚到的群組簽退不可配對之後才成立的簽到；封存、移轉與撤權可使指標失效，但不得推定物理離開或偽造歷史；來源有效性與配對決策由 [Activity Domain](domain/activity/check-out.ts) 裁定。[場次驗收](../../../tests/integration/activity.test.ts) |
| pulse、contribution            | 同域讀取分組。Pulse 計來源事件，Contribution 依個人及期間取來源活動，兩者沒有獨立寫入根。                                                                                                            | 同一 Issue 關閉兩次時，Pulse 的關閉次數與相異 Issue 數應可不同。[彙總](domain/pulse/pulse.ts)                                                                                                                                            |
| actions、星標                  | Actions 維護庫內流程語意與具名 Run 查詢；星標為 User–Repository 關係，私人清單屬該使用者。兩者分別保留。                                                                                             | 內部成就 Run 不因有資料即可手動觸發。重送星標不增加第二筆關係。[Actions](domain/actions/README.md) · [星標驗收](tests/integration/star/set-star.test.ts)                                                                                 |

[Activity 收據](domain/activity/check-in-receipt.ts)以動作、指定場次、群組請求時間和定位觀測值辨識重送，另核對歸屬世代。未帶指紋的歷史收據沿用原動作與指定場次比對。持久層負責既有編碼與交易。MINI App 的[正式入口](../../routes/functions/repository/activity/repository-activity.functions.ts)與 [LINE 群組](../../bootstrap/operations/line-messaging/line-group-interaction.server.ts)共用[活動寫入](../../infrastructure/persistence/repository/firestore/activity.server.ts)。簽退收據不代表 Workflow Run、跨庫後續工作或發點成功。

來源領域事件包括 issue.assigned、issue.closed、activity.checked-in 及 activity.checked-out。公開事件契約和實際訂閱名單分開維護：個人成就、庫內 Actions 與群組通知各自消費關閉事實，彼此不必等待對方的結果。其餘表列查詢和狀態寫入依各自的 Operation 驗收。[公開事件](contracts/index.ts) · [簽到簽退事件](contracts/activity.ts) · [訂閱名單](../../bootstrap/events/repository-event-bus.server.ts)

**公開 Issue 語言。** [Issue 模組](domain/issue/issue.ts)定義合法關閉理由與狀態命令；[公開契約](contracts/index.ts)沿用同一型別。關係圖有自己的[命令及寫入 Port](application/ports/out/issue-relation-graph/manage-issue-relations.ts)，是與單筆 Issue 轉移不同的競爭邊界。

從有完整讀權的 Repository 快照取得 Owner、歸屬世代、封存狀態及 IAM 的有效資格。具名來源建立用例共用 Issue 初始化、編號配置與提交。Project 提交草稿轉正結果；Repository.Issue 提交跨庫後續工作收據。

Repository 群組操作沿用當前歸屬世代、活動授權及通知政策；資源移轉後重新查核配對。 [群組綁定契約](../../../docs/design/line-group-interaction.md)

## 資料版本控制：最小 Domain Module

`repository.branch.push` 的 `content` 維持字串或刪除用的 null。格式不符時拒絕提交，不推進分支或保存成功收據。Data document 的 [format](domain/commits/data-document.ts) 可為 text、object、list 或 blocks。object 與 list只接受對應根型別的 JSON 物件或陣列，保留原始字串、空白與數字精度，不推測 Schema 或自動解讀為檔案引用。未標記的歷史版次為 text。新增省略格式時採 text，編輯省略時沿用舊格式，明示格式可轉換。刪除使用 null 且省略格式。格式與原文均相同才是無變更。三方合併以整份文件判定，格式不同即使原文相同也不視為相同結果。Actions 依保存原文計量。檔案頁的版次連結只定位已授權的固定 Revision，不授予下載權或複製至 Fork。

[區塊文件](domain/commits/blocks.ts)由使用者明選 `blocks`。每個位置含文件內唯一的 `id` 與 `value`，順序由陣列決定。原文採用 `JSON.stringify` 緊湊格式。相同定位可重複出現，重新排序保留 ID。區塊連結定位於分支、文件及位置，分支更新後顯示目前內容。並行提交仍核對開啟時的 HEAD，整份文件一起提交，衝突時保留草稿供複製。

文字可直接寫入。物件引用沿用 Core `ResourceRef` 的 `kind` 與 `id`，以 `repositoryId` 區分來源，必要時帶 `revisionId`。文件 ID 定位文件，`文件 ID:位置 ID` 定位區塊。檔案固定版次。舊版的 `number`、`fileId`、`contractId` 在讀取時解析為 ID，原提交不重寫。新類型可直接保存，未提供路由時只顯示識別資料。文件、區塊與重複目標的反向引用只從當前可讀分支的 HEAD 推導，不遞迴展開。開啟跨庫引用使用明確的 `ownerId` 作為路由提示，缺少時停用跳轉，衍生庫不會自動改指同號目標。目的頁面重驗資格。引用不授予權限，不建立證據關係。

超過 1024 個 UTF-16 碼元的原文按 JSON 字串編碼成 UTF-8，依內容雜湊在庫內去重，與 HEAD 同交易分段保存（每段 512 KiB）。舊行內資料仍可讀。每庫歷史的中繼資料含短文預算為 350,000 bytes，長文去重後為 4 MiB，展開長文為 16 MiB。超額拒絕整次變更，不截斷。[交易驗收](tests/integration/version-control/version-control.test.ts)及[手機操作驗收](../../../tests/e2e/repository-versions.spec.ts)涵蓋重送、重排、移除及重新開啟。

本切片交付正式操作、交易持久化與 Repository Content 與版本專用頁面。版本範圍為獨立的 Data documents；File／Wiki 保持既有來源、固定版次及授權，不作為獨立 Snapshot 項目。Issue、Discussion、IAM、活動、檔案證據與其他即時狀態不隨 Branch 或 Fork 回滾、複製或合併。

| 模組                                  | 事實與不變量                                                                                                                                                                                                                                                                                       |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [commits](domain/commits/commit.ts)   | Commit 固定作者、時間、來源庫、根庫、有序父提交（零、一或二）與內容版次引用。Snapshot 的 kind + resourceId 是譜系內穩定的邏輯鍵；sourceRepositoryId + revisionId 定位來源不可變內容。禁止重複鍵與跨譜系父提交。Data entry 另保留不可變文字；Compare 推導新增、修改與移除，不產生第二份可編輯狀態。 |
| [branches](domain/branches/branch.ts) | Branch 是庫內唯一命名的分支；初始 main 的 HEAD 為 null，首次提交後指向不可變 Commit，不持有另一份資料；名稱先採簡單 ASCII 路徑段。                                                                                                                                                                 |
| [fork](domain/fork/fork.ts)           | Fork 保留新庫、直接父庫、根庫及來源 Commit，初始 Branch 沿用來源指標。當前來源 Owner 且可寫者才能衍生至自己的私人庫；建立 Repository、名稱保留、譜系及來源分支歷史在同一交易完成。                                                                                                                 |
| [pull](domain/pull/pull-request.ts)   | Pull Request 屬於目標庫，固定兩端名稱與 HEAD；同譜系才可提出。可 open → closed、closed → open 或 open → merged；草稿禁止合併，Review 與文件留言保留所見 HEAD。Merge 與目標 HEAD 變更是同一候選轉移；來源指標不變。                                                                                 |
| [push](domain/push/push.ts)           | 比對 Expected HEAD 並驗證完整 DAG 祖先鏈；缺失、循環、倒退與分歧拒絕。只支援 fast-forward，無 force push。                                                                                                                                                                                         |

初始 Commit 只由根庫建立。新增 Branch 與 Fork 均引用已有 Commit；不同 Fork 可新增各自的 Commit，但沿用根庫識別。Pull Request 可提出分歧版本；有唯一共同祖先且不同邏輯資源無衝突時進行資料級三方合併，新增雙父 Commit；同一文件衝突、共同祖先歧義或 HEAD 過期拒絕。快轉沿用既有提交。Refresh proposal 重新固定所見兩端 HEAD；Update source branch 在一次交易將目標分支無衝突變更併入來源分支並重新固定 PR，跨庫須兩端 Owner 及寫權，受保護來源分支拒絕直接更新。舊單父 Commit 不遷移。

Application 取得可信 Actor、在 Firestore 交易中確認當前 Owner／讀寫權／封存與歸屬世代、建立唯一 ID／庫內編號、重驗 Expected HEAD 與 PR 狀態。跨庫 PR 必須由可寫的來源 Owner 提出並具目標讀權；Merge 須有目標寫權、來源讀權及提案人仍為來源 Owner。兩端移轉使提案失效，讀取亦重新檢查兩端，無權不得披露差異。Fork／跨庫 Merge 將獲授權的完整祖先歷史及文字內容複製至目的庫，由其當前讀權控制，來源撤權後不會破壞已接受的副本。譜系一致不授權。

MVP 每庫以一份有界狀態文件維護預設分支、分支指標、不可變提交和 PR；另以獨立請求收據維持冪等。原子交易不留下孤立提交、重複 Fork 或半次合併。最多 12 分支、64 提交、32 PR、每 Snapshot 12 文件，以及上述中繼資料與長文預算；超限回傳 limit，不裁剪歷史。新建根庫在同一建立交易寫入名稱、容器與版本狀態：defaultBranch 為 main、唯一 Branch 的 headCommitId 為 null、commits 為空。首次 Push 以 null Expected HEAD、main、非刪除資料建立 Root Commit，更新原分支 HEAD 並保存收據；同筆交易重驗當前資格與初始分支狀態，其餘 Push 仍須匹配非空 HEAD。首次、後續與顯式空 Root 使用 [commitToBranch](domain/repository/version-state.ts) 同一個領域轉移：取得可選 Parent、產生 Snapshot、建立不可變 Commit、移動原 HEAD。顯式初始化 API 不再有獨立歷史工廠；舊缺少版本文件的容器僅在原有寫入契約內建立初始狀態。需要既有 Commit 的分支管理、衍生、標籤、PR、模板與 Workflow 不接受 null HEAD。空庫刪除允許移除未提交的初始分支，仍須查驗所有來源依賴；舊自動初始 Commit 只依原 creationOnly 條件清除，已保存歷史、Fork 或範本衍生庫不得沿空庫入口清除。缺少版本文件的舊容器仍可經首次 Push／初始化建立歷史，不回填或推測舊分支的建立時間及作者。Fork 清單至多檢查 32 個候選並逐一授權。尚不提供行級自動衝突解決、遠端 Git 協定、File／Wiki 遷移、組織目的 Fork 或解除歷史限制。

[純領域組合驗收](tests/domain/version-control.test.ts)涵蓋不可變提交、比較、分支隔離、Expected HEAD、拒絕分歧、Fork 譜系及同庫／跨庫 Pull Request；[交易驗收](tests/integration/version-control/version-control.test.ts)涵蓋實際持久化、競爭、重送、跨庫授權及封存。

## Insights 來源事實

版本洞察由 Commit、Branch、Fork、Pull Request 推導；規範檢核只讀預設分支 Data documents。Issue 阻擋邊是 Dependency 的直接依賴來源，不混入父子關係。Discussion 新建保存獨立 createdAt，留言使用既有作者及建立時間；未知舊資料不回填。Traffic 是已授權且可見頁面的日內去重觀測，沒有完整訪客追蹤。Actions DeliveryAttempt 是實際訂閱嘗試，成功與 Run 收據共同提交，已回報錯誤的觀測保留獨立事實，待投遞不等於失敗。各讀取具名契約、統計區間、候選上限、TTL 與可見性見[Insights 規格](../../../docs/architecture/repository-insights-ui-spec.md)。

### Repository 治理擴充

- Branch 更名、刪除、預設分支變更及保護均使用 Expected HEAD；退休名稱保留，避免舊 PR 重新指向不同資源。保護分支禁止直接 Push，合併需非作者現行有效核准且無有效變更要求。只實施此單一保護政策，不建置通用 Ruleset 引擎。
- Tag 是庫內固定 Commit 引用，最多 64 筆；刪除 Tag 不刪除歷史。退休 Branch 名稱最多 64 筆。所有版本治理沿原狀態文件與收據交易。
- Fork 同步只允許有權保留來源資料的 Owner 對未受保護的目的分支快轉，重查兩端 HEAD。
- Topics、Repository-local string properties、Template 開關歸 Repository 根；各次更新使用 metadata version。Template 複製顯式選定的預設分支資料至新私人庫，建立獨立初始歷史，不複製來源授權、Issue、Wiki、File 或 PR。
- PR Review 固定 base/head，當前有效核准由兩端讀寫資格判定；已撤權或過期核准不得滿足保護政策。留言可依資料文件定位，非程式碼行級註解。
- 新 REST 資源查詢由同一授權 VersionView 投影，寫入共用原命令、IAM、收據及交易。公開 Actions 實際運作範圍另見 [Actions](domain/actions/README.md)。

Issue Content Revision 獨立於 Issue Lifecycle version。來源編輯以期望內容版次及當前作者／Write 資格判定；舊內容保存於 Issue 的 contentRevisions 子集合。IssueEdited 僅含事件定位、變更欄位標誌、內容版次及有效新提及，不攜帶歷史本文。原始建立意圖摘要保證後續編輯不破壞建立重送。

## 跨庫後續工作

Follow-up Run 是一次成功的業務執行。其識別以原 Owner、來源 Repository 與意圖 ID 決定，並記錄來源 Issue、目的 Repository、標題、發起者及目的 Issue ID。發起時來源 Issue 須已關閉，目的庫須未封存。兩筆不同意圖仍可各自建立後續工作。

首次執行與尚未成功的重試使用相同當前資格及政策，在同一交易執行 Repository 的建 Issue 操作並儲存 Run。交易失敗時兩端皆不生效。

已有 Run 的重送驗證原操作者、來源 Issue、目的庫、原標題、兩端歸屬世代及當前完整讀取資格，再回傳既有目的 ID。獨立讀取使用相同的收據讀取資格，依傳輸契約比對資源識別。來源 Issue 重開、目的庫封存或失去帳戶管理資格均不影響仍有權查閱的歷史收據。

[收據](domain/issue/follow-up.ts)沿用 `automationFollowUpRuns` 與原有 Owner、來源庫、意圖 ID 的有序雜湊鍵。兩端歸屬世代保存在收據內，任一端移轉後再移回亦不得重用。交易只在首次成功時建立收據，沒有獨立的流程狀態、排程或 Attempt。

## 工項與 Issue 追溯

Content 從選定的固定檔案版本產生預覽。確認後以 Repository 的分支提交保存來源和工項，每列工項是可編輯的文字區塊。區塊以文件與位置 ID 定位，改名或重排保持身分。文字區塊可附加非空的 `issues` 陣列，每個目標沿用 Core ResourceRef，加上來源 repositoryId，kind 固定為 issue，id 為正規化的議題編號字串。同列同庫同號不得重複，解除最後一筆後省略欄位。分割時原位置保留引用，刪除位置不刪除議題。

編輯器提供同庫連結。引用只記錄地址，允許尚未建立的目標，不複製標題或工作狀態。Fork 保留原庫 ID。Issue 詳情依使用者操作從可讀分支 HEAD 推導反向引用，連回分支、文件和區塊。舊提交、無權讀取的來源及其他庫的同號目標不計入。

原合約登錄、辨識、修訂、追溯及其 RPC、HTTP 和頁面停止提供。Repository 保管舊 contracts 與 contractRevisions 的保存責任，保留 issueTraces 和原收據，不提供新寫入。有封存資料的庫仍禁止刪除。舊文件的 contractId 保留為不可點擊的識別資料，歷史提交不改寫。

### 封存資料交接

移轉只建立新文件，不更新舊基準。以同一份授權快照取得 contracts/{id} 指定的 contractRevisions/{revisionId} 和該合約的 issueTraces。來源庫、合約 ID 和版本必須相符，逐筆查核固定檔案版本與同庫 Issue ID 對應的現行編號。未能解析、來源權限不足或有重複識別時停止整份移轉。金額、當事人、條款與收據只留在封存資料。檔案本身可能含敏感資料，發布前另核對目標讀者範圍。

[交接驗收](tests/integration/version-control/version-control.test.ts)示範將固定證據及標的轉成 blocks。以 items- 加合約 ID 作為文件 ID，位置採來源類型和原始 ID 的 SHA-256，保留追加標的 ID 中的斜線語意。不按名稱或排列配對。先核對文件不存在，再經 repository.branch.push 使用當前 HEAD、同一請求 ID 和同一內容提交。遇到衝突先重讀，禁止覆蓋已編輯文件。核對檔案版次、項數與每條連結並回讀舊記錄。移轉未確認前保留原始封存，不自動刪除、不複製金額至文件。

## 收件者的通知串

Thread 是以接收者、Repository、來源種類與資源 ID 定位的聚合根。舊 Issue Thread ID 不變；PR 與 Discussion 使用獨立種類命名空間。指派版本、事件時間與 read、done、saved、subscribed 共同描述狀態。較新且在訂閱期內的指派會將通知串設為未處理與未讀，保留儲存狀態；舊版、相同版或早於恢復訂閱的事件沿用原狀。批次變更依當下來源和接收者逐筆驗證後一起提交。[領域轉移](domain/inbox/thread.ts) · [設定值](domain/inbox/notice-state.ts) · [收件匣交易](../../bootstrap/dependencies/repository/firestore/inbox.server.ts)

Repository Subscription 的鍵是 UID 與 Repository ID；首次關注或改變政策記錄 since，重送相同政策保留起點。政策由 [Watch](domain/subscription/repository-watch.ts) 判定，舊資料維持關閉範圍。取消 Watch 不會取消來源指派或改動另一人的 Thread。清理跨域時由 Repository Adapter 在傳入的同一交易刪除自己的資料。[Watch](../../bootstrap/dependencies/repository/firestore/repository-subscription.server.ts) · [清理](../../infrastructure/persistence/repository/firestore/inbox-cleanup.server.ts)

## 群組交付

Repository 的 IssueClosed 是已成立的事實。Repository 依[來源庫條件](domain/delivery/group-delivery.ts)、綁定版本、在席與能力生效時間挑選群組；排入工作後，執行時重驗。綁定由 Account 提供，LINE 回應由技術 Adapter 處理。收件匣旗標與供應商接受訊息是不同狀態。[派送政策](application/event-handlers/delivery/line-group-issue-closed.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

**服務與事件。** inbox 的 ThreadState 包含訂閱窗口及旗標值，applyAssignment 是依來源版本更新根的純轉移。delivery 的 eligibleForGroupDelivery 只判斷來源庫條件，應以「庫可供群組派送」解讀；完整資格還需綁定世代、能力及在席。保留這兩層政策，避免其他呼叫者把單一布林當作可立即推播。Watch 沿用自己的配對與交易。來源事件由 Repository 發布，LINE 接受狀態由技術 Adapter 回報。[派送條件](domain/delivery/group-delivery.ts) · [兩階段檢查](application/event-handlers/delivery/line-group-issue-closed.ts)

**旗標轉移。** [Thread 模組](domain/inbox/thread.ts)同時定義來源指派與人工旗標的轉移。從停收恢復訂閱，或將僅因 Watch 收到的通知串改為訂閱個別資源時，以操作時間設定接收起點。重送已生效的訂閱或變更已讀、已儲存、已處理狀態都不移動起點。舊資料缺少 subscribed 時保留既有解讀。

同一收件者與 Issue 的 Thread 共用旗標；version 保留原指派游標，mentionRevision 是內容提及的獨立游標。無指派的新提及串使用 version 0。reason 表示最近已知發生時間的來源原因，同時間以接受次序決定；不同序列的有效較早事件仍可將通知串設為未讀、未處理，不倒退排序時間。

[協作轉移](domain/inbox/collaboration.ts) 使用來源資源的 collaborationRevision，不比較指派 version 或 mentionRevision。同一協作序列只接受較新 occurrence；直接原因優先於參與、訂閱及 Watch。resourceSubscribed 明確區別僅由 Watch 觸發的 Thread 與資源訂閱；前者不因收到通知而擴大日後資格。跨頁消費以待投遞工作游標持久化，不另建 Queue。
