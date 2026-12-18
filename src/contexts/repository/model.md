# Repository 領域模型

## Internal visibility — migration state

The approved Internal visibility laws are REPO-VIS-01–05. The current domain permission probe accepts subject-bound enterprise qualification and a visibility snapshot pinned to the owner's enterprise affiliation generation. Internal contributes Read only and does not publish the public summary. Existing boolean visibility retains its summary-only meaning. This is not an enabled product capability: persistence, visibility commands, list queries, transaction-scoped qualification, transfer and end-to-end verification remain required before activation. No historical records are migrated.

[Content 領域模型](#content-領域模型)

## 聚合與資源歸屬

以資源與具名能力定位業務。每個來源依自己的不變量決定交易邊界，庫內資料不共用單一聚合。Scope 值不能證明當前歸屬。

- Repository 資源容器 → 穩定庫 ID 識別，名稱與 Owner 共同定位；穩定庫 ID 識別，名稱與 Owner 共同定位 （移轉）→ 庫及庫內資源身分不變；庫及庫內資源身分不變 → 重驗兩端管理權、舊授權與公開性。
- Repository 資源容器 （封存）→ 限制來源命令；Repository 資源容器 → 單庫直接角色與團隊世代；單庫直接角色與團隊世代 → IAM 計算有效權限。

[團隊授權](domain/repository/grants.ts)接受本組織團隊與 [IAM 提供的當前企業團隊連結](../iam/model.md#資格計算)。兩種管理清單與寫入共用可揭露的目標。企業團隊以來源 ID、團隊世代與連結世代識別，提交時重驗操作者、組織版本與目標。解除連結後舊授權不再生效，重新連結須重新授權。直接角色、其他團隊與基礎權限各自判定。組織只能撤銷該庫自己的追加授權。

[治理轉移](domain/repository/governance.ts)保留庫 ID。移轉同時更新歸屬世代、治理版本、存取版本與可見性版本，清除舊團隊、直接角色及摘要讀者，並退回私人。重送須重驗兩端與收據世代。封存後仍可隱藏，不能重新公開。可見性零版沒有前版，立即重送須有同值的後繼版本。

[統一資源治理契約](../domain-map.md#統一治理模型) · [容器與地址](domain/repository/repository.ts) · [移轉](application/commands/repository/transfer-repository.ts)

| 模組與一致性邊界                                                                                                                      | 不變量及可觀察轉移                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Issue](domain/issue/README.md)、[討論](domain/discussion/discussion.ts)                                                              | Issue 起始 version 1，依預期版本指派、關閉或重開。留言採請求識別。Discussion 的分類決定能否採納答案；由討論建立 Issue 要保留來源與原留言。                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| [Label](domain/label/label.ts)、[Milestone](domain/milestone/milestone.ts)、[工作關係](../iam/domain/relationship/issue-hierarchy.ts) | 標籤、里程碑指派限同庫；一個 Issue 同時最多有一個里程碑。Issue 父子與阻擋關係可跨庫，異動須檢查兩端及同種關係圖的循環。                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| [Wiki](domain/wiki/wiki.ts)                                                                                                           | Wiki 的穩定頁面身分與可變 slug、內容版次分開。                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| [活動](../resource/domain/human/participation.ts)、[圍籬](../resource/domain/human/check-geofence.ts)                                 | [活動資格](../resource/domain/human/check-in-access.ts)核對個人庫本人或組織成員資格、庫讀權與當前 Owner。同一 User 跨庫、跨 Owner 最多一筆有效可配對簽到；全域指標在同一交易重驗來源資格及世代。簽到／簽退、指標、收據與事件同時提交，晚到指令不得結束較新的場次。來源授權成立後，同一意圖可在封存後重讀既有成功收據。新收據比對完整意圖指紋及歸屬世代，不決定容器生命週期；封存阻止新異動，未配對簽到不阻止封存或移轉；來源封存、撤權或移轉後，其他合資格庫的新簽到可替換指標而不改寫歷史；未被替換的同世代指標可於資格恢復後配對。[簽到簽退收據](../resource/domain/human/check-in-receipt.ts) |
| 星標、[貢獻](domain/contribution/period.ts)、[Pulse](domain/pulse/README.md)、[Actions](domain/actions/README.md)                     | 星標是 User–Repository 關係。貢獻、參與者、期間活動及 Run 用量由各自有權的來源推導；訂閱和收件匣在 Repository 收件匣。                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

### 文件位置與 Issue 來源

從[文件位置建立 Issue](domain/version-control/commits/issue-source.ts)須以目的庫的分支與當前 HEAD 定位保留的提交。Fork 可沿用來源歷史，其他庫的同名分支不能代替本庫分支。有效文字位置可以沒有標籤。工作狀態、內容、留言與協作事件各自檢查所需的版次，重送不憑另一個計數器推斷結果。

### 來源事件與集合所有權

[來源事件](contracts/index.ts)以穩定 ID 辨識同次提交。狀態與待送資料、消費效果與確認各自原子提交，失敗後重試，詳見[事件契約](CONTEXT.md#repository-event-bus)及[事件交易](../../bootstrap/events/repository-event-bus.server.ts)。使用者可選的 Workflow 依[目錄篩選](domain/actions/workflows.ts)，空目錄時不得將內部成就處理當成可執行的工作流程。

[集合所有權登記](firestore-collections.json)（commentReactions 僅為 Issue／Discussion 留言下的子集合；issueTimeline 僅為 Issue 下的新歷史事實子集合） · [操作與驗收](ports.md)

### 建立一致性邊界

[RepositoryCreation](domain/repository/repository.ts) 同時包含容器與 [VersionState](domain/repository/version-state.ts)。Domain Factory 是建立條件的權威：新庫、Fork、Template 均須具有唯一合法預設 Branch；新根庫 HEAD 為 null，衍生庫具完整可達歷史，Fork 保留來源譜系。容器識別值（repositoryReference）不能作為建立計畫。[建立用例](application/commands/repository/create-repository.ts)取得可信操作者、Owner 及版本，透過 [建立 Port](application/ports/out/repository/create-repository.ts)提交完整計畫；普通建立及版本衍生共用 [原子 Adapter](../../infrastructure/persistence/repository/firestore/repository.server.ts)，拒絕缺漏計畫並一併寫入容器、名稱及版本狀態，收據在呼叫交易同時成立。沒有新增資料集合或通用交易框架。庫內其他業務資源仍保持獨立聚合。

## 模組裁定

| 現行模組                                    | 模型角色與設計決定                                                                                                                                                                                   | 決定交易邊界的反例                                                                                                                                                                                                                                                                                                              |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| repository、庫授權                          | Repository 根治理歸屬、名稱、封存與直接授權。地址為值；有效角色由 IAM 評估。                                                                                                                         | 移轉後用舊 Owner 或舊授權寫入必須失敗。容器版本無法取代每筆 Issue 的版本。                                                                                                                                                                                                                                                      |
| issue                                       | Issue 根保留留言、指派、關閉理由與來源版本。提及解析為純規則。                                                                                                                                       | 關閉父項只改變該 Issue 的狀態。                                                                                                                                                                                                                                                                                                 |
| issue-relation-graph                        | 父子與阻擋關係都依同種關係的全圖檢查循環；父子關係另受唯一父項、深度與廣度限制。                                                                                                                     | 改掛父項時，原邊、新邊及按關係種類共用的圖版本一起提交。即使兩端分屬不同庫，也要阻止第二個父項和循環。[規則](../iam/domain/relationship/issue-hierarchy.ts) · [交易](../../bootstrap/dependencies/repository/firestore/relations.server.ts)                                                                                     |
| discussion                                  | Discussion 根管理留言、回覆與答案引用。Category 決定可用格式，採納及關閉分別轉移。                                                                                                                   | 回覆既有回覆或選取另一討論的留言不能建立合法關係。轉成 Issue 保留來源身分。                                                                                                                                                                                                                                                     |
| label、milestone                            | 保留兩種可獨立維護的分類資源。Label 的正規化名稱、顏色和 Milestone 的期限是值。指派是資源間關係。                                                                                                    | 同一 Issue 可有兩個 Label；第二個 Milestone 必須取代原指派。不可用同一個多選模型表示兩者。                                                                                                                                                                                                                                      |
| wiki、Resource.Information File（外部來源） | Repository 的 Wiki Page 維護頁面與修訂；Resource.Information 的 File 根維護可被引用的固定 Revision。Repository 持有 Issue 證據關係，頁面按穩定 ID 改名。                                             | File 新增一版仍可核對舊版，Wiki 改 slug 仍是原頁。兩者各自處理版本競爭。                                                                                                                                                                                                                                                        |
| activity                                    | CheckInSession 記錄簽到與可選配對的簽退。位置及精度是值；資格、圍籬及可配對世代是政策。ActiveCheckIn 以全域 User 為唯一一致性鍵，和接受的 CheckInSession、收據及事件原子提交，不推導工時或出勤義務。 | 晚到的群組簽退不可配對之後才成立的簽到；封存、移轉與撤權可使指標失效，但不得推定物理離開或偽造歷史；來源有效性與配對決策由 [Human](../resource/domain/human/participation.ts) 裁定。[場次驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts) |
| pulse、contribution                         | 同域讀取分組。Pulse 計來源事件，Contribution 依個人及期間取來源活動，兩者沒有獨立寫入根。                                                                                                            | 同一 Issue 關閉兩次時，Pulse 的關閉次數與相異 Issue 數應可不同。[時窗](domain/pulse/pulse.ts) · [彙總](application/queries/pulse/read-pulse.ts)                                                                                                                                                                                 |
| actions、星標                               | Actions 維護庫內流程語意與具名 Run 查詢；星標為 User–Repository 關係，私人清單屬該使用者。兩者分別保留。                                                                                             | 內部成就 Run 不因有資料即可手動觸發。重送星標不增加第二筆關係。[Actions](domain/actions/README.md) · [星標驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/star/set-star.test.ts)                                                   |

### Activity 收據與事件訂閱

[討論授權與建立收據](domain/discussion/discussion.ts)供操作准入及寫入快照共用。新增討論先查讀權，公告分類另查維護權。改選有效答案才前進協作版次。[Issue 建立與留言](domain/issue/publication.ts)決定相符重送、首次事件及不可再現的舊提及者處理，資料庫只保存來源決定的事實。

[Wiki 版本收據](domain/wiki/wiki.ts)比對作者及內容，首次建立另比對初始路徑。更名比對原路徑與目標路徑。[熱門排序](domain/repository/star.ts)只消費允許揭露的計數，隱藏值保持空值，依星數、名稱及識別穩定取前六筆。

[Activity 收據](../resource/domain/human/check-in-receipt.ts)以動作、指定場次、群組請求時間和定位觀測值辨識重送，另核對歸屬世代。未帶指紋的歷史收據沿用原動作與指定場次比對。持久層負責既有編碼與交易。MINI App 的[正式入口](../../routes/functions/repository/activity/repository-activity.functions.ts)與 [LINE 群組](../../bootstrap/operations/line-messaging/line-group-interaction.server.ts)共用[活動寫入](../../infrastructure/persistence/repository/firestore/activity.server.ts)。簽退收據不代表 Workflow Run、跨庫後續工作或發點成功。

[公開事件](contracts/index.ts)包括 issue.assigned、issue.closed、activity.checked-in 及 activity.checked-out。公開事件契約和實際訂閱名單分開維護：個人成就、庫內 Actions 與群組通知各自消費關閉事實，彼此不必等待對方的結果。其餘表列查詢和狀態寫入依各自的 Operation 驗收。[簽到簽退事件](../resource/contracts/activity.ts) · [訂閱名單](../../bootstrap/events/repository-event-bus.server.ts)

### 公開 Issue 語言

[Issue 模組](domain/issue/issue.ts)定義合法關閉理由與狀態命令；公開契約沿用同一型別。關係圖有自己的[命令及寫入 Port](application/ports/out/issue-relation-graph/manage-issue-relations.ts)，是與單筆 Issue 轉移不同的競爭邊界。

從有完整讀權的 Repository 快照取得 Owner、歸屬世代、封存狀態及 IAM 的有效資格。具名來源建立用例共用 Issue 初始化、編號配置與提交。Project 提交草稿轉正結果；Repository.Issue 提交跨庫後續工作收據。

### 群組操作與配對

Repository 群組操作沿用當前歸屬世代、活動授權及通知政策；資源移轉後重新查核配對。 [群組綁定契約](../../../docs/design/line/group/interaction.md)

## 資料版本控制：最小 Domain Module

`repository.branch.push` 的 `content` 維持字串或刪除用的 null。格式不符時拒絕提交，不推進分支或保存成功收據。Data document 的 [format](domain/version-control/commits/data-document.ts) 可為 text、object、list 或 blocks。object 與 list只接受對應根型別的 JSON 物件或陣列，保留原始字串、空白與數字精度，不推測 Schema 或自動解讀為檔案引用。未標記的歷史版次為 text。新增省略格式時採 text，編輯省略時沿用舊格式，明示格式可轉換。刪除使用 null 且省略格式。格式與原文均相同才是無變更。三方合併以整份文件判定，格式不同即使原文相同也不視為相同結果。Actions 依保存原文計量。檔案頁的版次連結只定位已授權的固定 Revision，不授予下載權或複製至 Fork。

### 區塊文件與引用

[區塊文件](domain/version-control/commits/blocks.ts)由使用者明選 `blocks`。每個位置含文件內唯一的 `id` 與 `value`，順序由陣列決定。原文採用 `JSON.stringify` 緊湊格式。相同定位可重複出現，重新排序保留 ID。區塊連結定位於分支、文件及位置，分支更新後顯示目前內容。並行提交仍核對開啟時的 HEAD，整份文件一起提交，衝突時保留草稿供複製。

區塊文件未貼文件標籤時保留陣列格式，貼標後為 `{labelIds,rows}`。文字列可另含 `labelIds`。各層以不重複的 UUID 引用標籤，僅以當前庫有效標籤解析，不複製標籤名稱或改寫歷史。依標籤建立草稿時，逐一以選定標籤複製明選文字，各自取得新位置，不帶來源指派、連結或 Issue。副本的 `copyOrigin` 保存 `templateKey`（原文件 ID 與原位置 ID 用冒號連接）和本次選取的 `labelId`。再次複製保留原鍵。只有仍被文件或列引用的指定標籤可參與首次 Issue 建立的對齊。此鍵是使用者宣告的分組，不作權限或證據，亦不要求模板仍存在。使用者確認後才以一次版本提交保存新文件。從區塊開立議題會在 Issue 固定 `sourceBlock` 的分支、提交、文件與位置，獨立於文件內手動編輯的反向引用。

文字可直接寫入。物件引用沿用 Core `ResourceRef` 的 `kind` 與 `id`，以 `repositoryId` 區分來源，必要時帶 `revisionId`。文件 ID 定位文件，`文件 ID:位置 ID` 定位區塊。檔案固定版次。舊版的 `number`、`fileId`、`contractId` 在讀取時解析為 ID，原提交不重寫。新類型可直接保存，未提供路由時只顯示識別資料。文件、區塊與重複目標的反向引用只從當前可讀分支的 HEAD 推導，不遞迴展開。開啟跨庫引用使用明確的 `ownerId` 作為路由提示，缺少時停用跳轉，衍生庫不會自動改指同號目標。目的頁面重驗資格。引用不授予權限，不建立證據關係。

超過 1024 個 UTF-16 碼元的原文按 JSON 字串編碼成 UTF-8，依內容雜湊在庫內去重，與 HEAD 同交易分段保存（每段 512 KiB）。舊行內資料仍可讀。每庫歷史的中繼資料含短文預算為 350,000 bytes，長文去重後為 4 MiB，展開長文為 16 MiB。超額拒絕整次變更，不截斷。[交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/version-control/version-control.test.ts)及[手機操作驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-versions.spec.ts)涵蓋重送、重排、移除及重新開啟。

### 版本操作與交付範圍

本切片交付正式操作、交易持久化與 Repository Content 與版本專用頁面。版本範圍為獨立的 Data documents；File／Wiki 保持既有來源、固定版次及授權，不作為獨立 Snapshot 項目。Issue、Discussion、IAM、活動、檔案證據與其他即時狀態不隨 Branch 或 Fork 回滾、複製或合併。

| 模組                                                  | 事實與不變量                                                                                                                                                                                                                                                                                       |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [commits](domain/version-control/commits/commit.ts)   | Commit 固定作者、時間、來源庫、根庫、有序父提交（零、一或二）與內容版次引用。Snapshot 的 kind + resourceId 是譜系內穩定的邏輯鍵；sourceRepositoryId + revisionId 定位來源不可變內容。禁止重複鍵與跨譜系父提交。Data entry 另保留不可變文字；Compare 推導新增、修改與移除，不產生第二份可編輯狀態。 |
| [branches](domain/version-control/branches/branch.ts) | Branch 是庫內唯一命名的分支；初始 main 的 HEAD 為 null，首次提交後指向不可變 Commit，不持有另一份資料；名稱先採簡單 ASCII 路徑段。                                                                                                                                                                 |
| [fork](domain/version-control/fork/fork.ts)           | Fork 保留新庫、直接父庫、根庫及來源 Commit，初始 Branch 沿用來源指標。當前來源 Owner 且可寫者才能衍生至自己的私人庫；建立 Repository、名稱保留、譜系及來源分支歷史在同一交易完成。                                                                                                                 |
| [pull](domain/version-control/pull/pull-request.ts)   | Pull Request 屬於目標庫，固定兩端名稱與 HEAD；同譜系才可提出。[提案狀態](#提案狀態)與草稿屬性分開判定。Review 與文件留言保留所見 HEAD。Merge 與目標 HEAD 變更是同一候選轉移；來源指標不變。                                                                                                        |
| [push](domain/version-control/push/push.ts)           | 比對 Expected HEAD 並驗證完整 DAG 祖先鏈；缺失、循環、倒退與分歧拒絕。只支援 fast-forward，無 force push。                                                                                                                                                                                         |

#### 提案狀態

圖中箭頭表示[用例](application/commands/version-control/manage-version-control.ts)成功後的轉移。草稿是提案屬性，禁止合併。重開保留原編號與既有審查、留言。

初始 → open : 建立並固定兩端 HEAD；open → closed : 關閉；closed → open : 重開並重新固定兩端 HEAD；open → open : Refresh proposal 重新固定兩端 HEAD；open → merged : 非草稿且合併檢查通過。

### 提交譜系與交易

同一譜系的初始 Commit 由根庫建立。新增 Branch 與 Fork 均引用已有 Commit；不同 Fork 可新增各自的 Commit，但沿用根庫識別。舊單父 Commit 不遷移。

Pull Request 可提出分歧版本。下圖比較同一組分歧 HEAD 的兩種操作，擇一執行。箭頭從父提交指向新提交，第一父提交屬於要更新的分支。

- 唯一合併基準 → 目標 HEAD；唯一合併基準 → 來源 HEAD；目標 HEAD （第一父）→ Merge：推進目標，PR 已合併。
- 來源 HEAD （第二父）→ Merge：推進目標，PR 已合併；來源 HEAD （第一父）→ Update source branch：推進來源，重新固定 PR；目標 HEAD （第二父）→ Update source branch：推進來源，重新固定 PR。

[資料級三方合併](domain/version-control/commits/merge.ts)要求唯一的最佳共同祖先，按邏輯資源比對。只有無衝突的分歧合併才建立雙父 Commit。快轉沿用既有提交。同一文件衝突、合併基準有歧義或預期 HEAD 過期時拒絕。

[更新來源分支](application/commands/version-control/manage-version-control.ts)在同一交易併入目標變更並重新固定 PR。跨庫須兩端 Owner 及寫權，受保護的來源分支拒絕直接更新。

Application 取得可信 Actor、在 Firestore 交易中確認當前 Owner／讀寫權／封存與歸屬世代、建立唯一 ID／庫內編號、重驗 Expected HEAD 與 PR 狀態。跨庫 PR 必須由可寫的來源 Owner 提出並具目標讀權；Merge 須有目標寫權、來源讀權及提案人仍為來源 Owner。兩端移轉使提案失效，讀取亦重新檢查兩端，無權不得披露差異。Fork／跨庫 Merge 將獲授權的完整祖先歷史及文字內容複製至目的庫，由其當前讀權控制，來源撤權後不會破壞已接受的副本。譜系一致不授權。

### 容量限制與驗收

MVP 每庫以一份有界狀態文件維護預設分支、分支指標、不可變提交和 PR；另以獨立請求收據維持冪等。原子交易不留下孤立提交、重複 Fork 或半次合併。最多 12 分支、64 提交、32 PR、每 Snapshot 12 文件，以及上述中繼資料與長文預算；超限回傳 limit，不裁剪歷史。新建根庫在同一建立交易寫入名稱、容器與版本狀態：defaultBranch 為 main、唯一 Branch 的 headCommitId 為 null、commits 為空。首次 Push 以 null Expected HEAD、main、非刪除資料建立 Root Commit，更新原分支 HEAD 並保存收據；同筆交易重驗當前資格與初始分支狀態，其餘 Push 仍須匹配非空 HEAD。首次、後續與顯式空 Root 使用 [commitToBranch](domain/repository/version-state.ts) 同一個領域轉移：取得可選 Parent、產生 Snapshot、建立不可變 Commit、移動原 HEAD。顯式初始化 API 不再有獨立歷史工廠；舊缺少版本文件的容器僅在原有寫入契約內建立初始狀態。需要既有 Commit 的分支管理、衍生、標籤、PR、模板與 Workflow 不接受 null HEAD。空庫刪除允許移除未提交的初始分支，仍須查驗所有來源依賴；舊自動初始 Commit 只依原 creationOnly 條件清除，已保存歷史、Fork 或範本衍生庫不得沿空庫入口清除。不回填或推測舊分支的建立時間及作者。Fork 清單至多檢查 32 個候選並逐一授權。尚不提供行級自動衝突解決、遠端 Git 協定、File／Wiki 遷移、組織目的 Fork 或解除歷史限制。

[純領域組合驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/version-control.test.ts)涵蓋不可變提交、比較、分支隔離、Expected HEAD、Push 拒絕分歧、Fork 譜系及同庫／跨庫 Pull Request；[交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/version-control/version-control.test.ts)涵蓋實際持久化、競爭、重送、跨庫授權及封存。

## Insights 來源事實

版本洞察由 Commit、Branch、Fork、Pull Request 推導；規範檢核只讀預設分支 Data documents。Issue 阻擋邊是 Dependency 的直接依賴來源，不混入父子關係。Discussion 新建保存獨立 createdAt，留言使用既有作者及建立時間；未知舊資料不回填。Community 與 Traffic 取含今日的 14 個 UTC 日，內部 Actions 收據與投遞採觀測時刻往回七天，包含起點和觀測時刻。Repository 決定讀取範圍，儲存介面只使用傳入的日期鍵或區間。未取得有限且順序正確的計時資料時保留收據件數，不列入時間平均。Traffic 是已授權且可見頁面的日內去重觀測，沒有完整訪客追蹤。Actions DeliveryAttempt 是實際訂閱嘗試，成功與 Run 收據共同提交，已回報錯誤的觀測保留獨立事實，待投遞不等於失敗。各讀取具名契約、統計區間、候選上限、TTL 與可見性見[Insights 規格](../../../docs/design/repository/insights/ui-spec.md)。

### Repository 治理擴充

- Branch 更名、刪除、預設分支變更及保護均使用 Expected HEAD；退休名稱保留，避免舊 PR 重新指向不同資源。保護分支禁止直接 Push，合併需非作者現行有效核准且無有效變更要求。只實施此單一保護政策，不建置通用 Ruleset 引擎。
- Tag 是庫內固定 Commit 引用，最多 64 筆；刪除 Tag 不刪除歷史。退休 Branch 名稱最多 64 筆。所有版本治理沿原狀態文件與收據交易。
- Fork 同步只允許有權保留來源資料的 Owner 對未受保護的目的分支快轉，重查兩端 HEAD。
- Topics、Repository-local string properties、Template 開關歸 Repository 根；各次更新使用 metadata version。Template 複製顯式選定的預設分支資料至新私人庫，建立獨立初始歷史，不複製來源授權、Issue、Wiki、File 或 PR。
- PR Review 固定 base/head，當前有效核准由兩端讀寫資格判定；已撤權或過期核准不得滿足保護政策。留言可依資料文件定位，非程式碼行級註解。
- 新 REST 資源查詢由同一授權 VersionView 投影，寫入共用原命令、IAM、收據及交易。公開 Actions 實際運作範圍另見 [Actions](domain/actions/README.md)。

### Issue 內容版次

Issue Content Revision 獨立於 Issue Lifecycle version。來源編輯以期望內容版次及當前作者／Write 資格判定；舊內容保存於 Issue 的 contentRevisions 子集合。IssueEdited 僅含事件定位、變更欄位標誌、內容版次及有效新提及，不攜帶歷史本文。原始建立意圖摘要保證後續編輯不破壞建立重送。

## 跨庫後續工作

Follow-up Run 是一次成功的業務執行。其識別以原 Owner、來源 Repository 與意圖 ID 決定，並記錄來源 Issue、目的 Repository、標題、發起者及目的 Issue ID。發起時來源 Issue 須已關閉，目的庫須未封存。兩筆不同意圖仍可各自建立後續工作。

[跨庫操作](ports.md#跨庫後續工作)先核對同一 Owner 下兩個不同庫的完整讀權。圖中核對均須通過才能沿箭頭繼續。核對失敗時，不得建立目的 Issue 或回傳成功收據。

- 按原 Owner、來源庫、意圖 ID 查 Run → 已有收據？；已有收據？ （無，首次執行或未提交的重試）→ 重驗管理資格、來源 Issue 已關閉及目的庫可建立；重驗管理資格、來源 Issue 已關閉及目的庫可建立 → 同一交易建立目的 Issue 並保存 Run。
- 同一交易建立目的 Issue 並保存 Run （提交失敗）→ 兩端皆不生效；同一交易建立目的 Issue 並保存 Run （提交成功）→ 回傳新 Run；已有收據？ （無，僅讀取）→ 不建立 Issue 或收據。
- 已有收據？ （有）→ 核對兩端歸屬世代、原操作者、來源 Issue 與目的庫；核對兩端歸屬世代、原操作者、來源 Issue 與目的庫 （獨立讀取）→ 回傳既有目的 Issue ID，不寫入；核對兩端歸屬世代、原操作者、來源 Issue 與目的庫 （重送執行）→ 另核對原標題 → 回傳既有目的 Issue ID，不寫入。

來源 Issue 重開、目的庫封存或失去帳戶管理資格均不影響仍有權查閱的歷史收據。

[收據](domain/issue/follow-up.ts)沿用 `automationFollowUpRuns` 與原有 Owner、來源庫、意圖 ID 的有序雜湊鍵。兩端歸屬世代保存在收據內，任一端移轉後再移回亦不得重用。交易只在首次成功時建立收據，沒有獨立的流程狀態、排程或 Attempt。

## 工項與 Issue 追溯

相同 Issue 建立意圖重送，驗證現行讀權與原始意圖後回傳建立時的內容與初始狀態。後續內容與工作狀態由查詢取得。

[工項資料流](../../../docs/design/collaboration/work-planning.md#一次交付的資料流)由 Resource.Information 預覽固定檔案版次。確認後 Repository 分支提交保存來源及工項。每列為可編輯文字區塊，以文件與位置 ID 定位，改名、重排不變。文字區塊可附加非空的 `issues` 陣列，每個目標沿用 Core ResourceRef，加上來源 repositoryId，kind 固定為 issue，id 為正規化的議題編號字串。同列同庫同號不得重複，解除最後一筆後省略欄位。分割時原位置保留引用，刪除位置不刪除議題。

編輯器提供同庫連結。引用只記錄地址，允許尚未建立的目標，不複製標題或工作狀態。Fork 保留原庫 ID。Issue 詳情依使用者操作從可讀分支 HEAD 推導反向引用，連回分支、文件和區塊。舊提交、無權讀取的來源及其他庫的同號目標不計入。

原合約登錄、辨識、修訂、追溯及其 RPC、HTTP 和頁面停止提供。Repository 保管舊 contracts 與 contractRevisions 的保存責任，保留 issueTraces 和原收據，不提供新寫入。有封存資料的庫仍禁止刪除。舊文件的 contractId 保留為不可點擊的識別資料，歷史提交不改寫。

### 封存資料交接

移轉只建立新文件，不更新舊基準。以同一份授權快照取得 contracts/{id} 指定的 contractRevisions/{revisionId} 和該合約的 issueTraces。來源庫、合約 ID 和版本必須相符，逐筆查核固定檔案版本與同庫 Issue ID 對應的現行編號。未能解析、來源權限不足或有重複識別時停止整份移轉。金額、當事人、條款與收據只留在封存資料。檔案本身可能含敏感資料，發布前另核對目標讀者範圍。

[交接驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/version-control/version-control.test.ts)示範將固定證據及標的轉成 blocks。以 items- 加合約 ID 作為文件 ID，位置採來源類型和原始 ID 的 SHA-256，保留追加標的 ID 中的斜線語意。不按名稱或排列配對。先核對文件不存在，再經 repository.branch.push 使用當前 HEAD、同一請求 ID 和同一內容提交。遇到衝突先重讀，禁止覆蓋已編輯文件。核對檔案版次、項數與每條連結並回讀舊記錄。移轉未確認前保留原始封存，不自動刪除、不複製金額至文件。

## 收件者的通知串

Thread 是以接收者、Repository、來源種類與資源 ID 定位的聚合根。舊 Issue Thread ID 不變；PR 與 Discussion 使用獨立種類命名空間。指派版本、事件時間與 read、done、saved、subscribed 共同描述狀態。較新且在訂閱期內的指派會將通知串設為未處理與未讀，保留儲存狀態；舊版、相同版或早於恢復訂閱的事件沿用原狀。批次變更依當下來源和接收者逐筆驗證後一起提交。[領域轉移](domain/inbox/thread.ts) · [設定值](domain/inbox/notice-state.ts) · [收件匣交易](../../bootstrap/dependencies/repository/firestore/inbox.server.ts)

Repository Subscription 的鍵是 UID 與 Repository ID；首次關注或改變政策記錄 since，重送相同政策保留起點。政策由 [Watch](domain/subscription/repository-watch.ts) 判定，舊資料維持關閉範圍。取消 Watch 不會取消來源指派或改動另一人的 Thread。清理跨域時由 Repository Adapter 在傳入的同一交易刪除自己的資料。[Watch](../../bootstrap/dependencies/repository/firestore/repository-subscription.server.ts) · [清理](../../infrastructure/persistence/repository/firestore/inbox-cleanup.server.ts)

## 群組交付

[群組通知](CONTEXT.md#line-群組通知)只消費已成立的 IssueClosed。Repository 依[來源庫條件](domain/delivery/group-delivery.ts)、綁定版本、在席與能力生效時間挑選群組；排入工作後，執行時重驗。綁定由 Account 提供，LINE 回應由技術 Adapter 處理。收件匣旗標與供應商接受訊息是不同狀態。[派送政策](application/event-handlers/delivery/line-group-issue-closed.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

## 收件匣服務與旗標轉移

inbox 的 ThreadState 包含訂閱窗口及旗標值，applyAssignment 是依來源版本更新根的純轉移。delivery 的 isRepositoryEligibleForGroupDelivery（契約名 eligibleForGroupDelivery）只判斷來源庫條件，應以「庫可供群組派送」解讀；完整資格還需綁定世代、能力及在席。保留這兩層政策，避免其他呼叫者把單一布林當作可立即推播。Watch 沿用自己的配對與交易。來源事件由 Repository 發布，LINE 接受狀態由技術 Adapter 回報。

[Thread 模組](domain/inbox/thread.ts)同時定義來源指派與人工旗標的轉移。從停收恢復訂閱，或將僅因 Watch 收到的通知串改為訂閱個別資源時，以操作時間設定接收起點。重送已生效的訂閱或變更已讀、已儲存、已處理狀態都不移動起點。舊資料缺少 subscribed 時保留既有解讀。

同一收件者與 Issue 的 Thread 共用旗標；version 保留原指派游標，mentionRevision 是內容提及的獨立游標。無指派的新提及串使用 version 0。reason 表示最近已知發生時間的來源原因，同時間以接受次序決定；不同序列的有效較早事件仍可將通知串設為未讀、未處理，不倒退排序時間。

### 協作轉移

[協作轉移](domain/inbox/collaboration.ts) 使用來源資源的 collaborationRevision，不比較指派 version 或 mentionRevision。同一協作序列只接受較新 occurrence；直接原因優先於參與、訂閱及 Watch。resourceSubscribed 明確區別僅由 Watch 觸發的 Thread 與資源訂閱；前者不因收到通知而擴大日後資格。跨頁消費以待投遞工作游標持久化，不另建 Queue。

## 工序候選與歷史建議

AI 原文工序候選是特定提交文字的暫時摘錄，沒有 Issue 身分。採用候選只編輯本地標題。關係圖沿用 Issue 的直接關係，以庫、庫內編號、種類與方向辨識邊，來源文件位置和證據版次獨立呈現。改變中心、來源或授權時依當前查詢重建。

歷史建議使用同源副本已完成的 Issue 標題作為可撤回的參考。文字相同、模板鍵相等或人工引用都不能單獨證明來源關係。原文、歷史和人工輸入各自保持語意。

## 定位與活動的目標歸屬

| 現有欄位或模型        | 語意                 | 目標責任            | 遷移要求                                                                  |
| --------------------- | -------------------- | ------------------- | ------------------------------------------------------------------------- |
| `address`             | 地址                 | Repository.Location | 保留舊座標字串                                                            |
| `addressCenter`       | 中心座標             | Repository.Location | 優先解析，不猜測                                                          |
| `addressRadiusMeters` | 圍欄半徑             | Repository.Geofence | 保留庫設定原鍵，單位公尺                                                  |
| `checkGeofence()`     | 空間與精度判定       | Repository.Geofence | 沿用 [Human](../resource/domain/human/check-geofence.ts) 判定，保留錯誤碼 |
| `checkInLocation`     | 簽到定位證據         | Repository.Activity | 保存當次快照                                                              |
| `checkOutLocation`    | 簽退定位證據         | Repository.Activity | 不覆寫簽到快照                                                            |
| `ActiveCheckIn`       | 全域唯一有效簽到指標 | Repository.Activity | 以 User 為鍵，跨庫與 Owner                                                |

此處分配規則責任，儲存鍵不改名。`Repository.Action` 表達操作意圖，不保存成功狀態。詳見 [關聯與交易](domain/activity/README.md#architecture)。

## Content 領域模型

Repository 的 Content 模組持有群聊、已確認事項、摘要及公告；檔案、固定版次及知識條目的完整來源權威見 [Resource.Information](../resource/domain/information/model.md)。

### announcement

Announcement 聚合根，以 Owner、Repository 與 ID 定位 → 操作；操作 （首次發布）→ 建立標題及純文字內文；操作 （修訂已發布的直接公告）→ 核對當前版次，保留識別；操作 （新增另一則公告）→ 使用新識別。

發布、修訂及撤回須在未封存的來源提交。撤回須匹配版次並保留終態識別以防復活。每次讀取重查來源資格，撤回即停止披露。

檔案所有權、來源資格及群聊公告驗證見 [Content 章程](CONTEXT.md#content)。

[實作](domain/announcement/announcement.ts) · [集合清冊](firestore-collections.json) · [Port](ports.md)

公告固定於原 Repository 歸屬世代。同 Owner 重新取得資源時，上一世代的公告仍不可重開。

### 限制來源的公告

群聊公告保留原始查閱主體，查詢重驗群聊證據、政策、綁定、目前庫授權與歸屬世代。撤回保留原公告識別並停止披露，確認重送沿用原記錄。其識別空間與 Repository 公告公開端點隔離。[程式入口](application/commands/announcement/manage-restricted-announcement.ts)

直接操作使用既有公告與庫讀取權限。群聊採納公告維持原有讀者資格，且沿其來源入口撤回。

公告集合查詢 `feed` 接受至多 30 筆明確公告引用，在同一快照依來源完整讀權及歸屬世代讀取個人庫與組織庫。Content 保留首次引用順序並去重；撤回後停止披露。

### 群組與政策作用域

[綁定查核](../iam/application/queries/ownership/find-present-group-binding.ts)回傳當前在席的啟用綁定。綁定保存的 Owner 與歸屬世代使用同一比對規則；政策授權、來源和候選版次由 [對話模型](#交談證據與後續效果)裁定。

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

配對包含完整 Scope、Owner 與資源世代；相同群組可出現在多個配對。 [群組綁定設計](../../../docs/design/line/group/interaction.md)

### 交談、證據與後續效果

[Conversation](../resource/domain/intangible/conversation/conversation.ts)是有界的群組政策快照。政策世代是所有來源及候選的共同一致性邊界，訊息與候選各自有穩定 ID，引用須指回當代有效來源。文字與附件授權分開；下載及推論在交易外。回寫核對版本、收回與政策。明確標記的[工具事項](../resource/domain/intangible/conversation/conversation-item.ts)與模型提出的[候選](../resource/domain/intangible/conversation/candidate.ts)各自解析。人工決定保護候選版本，Tools 從各筆已確認且證據仍有效的項目推導；無關新訊息不應遮蔽其他項目。[候選轉移](../resource/domain/intangible/conversation/review-candidates.ts) · [事項投影](../resource/domain/intangible/confirmed-item/confirmed-tools.ts)

摘要與候選擷取共用政策授權的來源，分別驗證引用與待處理證據。模型格式錯誤或服務失敗不等於空結果，不可據此清除待處理工作。候選的作者序號只在政策快照內有效。

[即時摘要私訊](../resource/application/commands/intangible/conversation/deliver-conversation-response.ts)缺少使用者識別時不讀取也不派送。讀取前後主體必須有效且相同才能帶出內容，改綁或解除後僅能核對原事件回執。平台接受不代表已讀。

附件解析從 pending 轉為 ready、excluded 或 blocked。無可用內容時排除，需修正配置時記錄受阻狀態，暫時失敗則保留 pending 供重試。診斷值只供顯示與記錄。原檔[歸檔](../resource/application/commands/intangible/conversation/archive-attachment.ts)在下載前授權，發布交易內重新授權。儲存庫、所有者、歸屬世代、操作者任一不符或授權失效，均不得寫入。

確認來源由政策 ID、來源種類（message 或 candidate）、來源 ID 與版本共同識別。目的紀錄再固定所有者、Repository、歸屬世代及事項 ID。讀取、採納或後續操作若發現來源不符，須拒絕沿用，不能回退為尚未採納。原生事項沒有群組來源。[交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-conversation.test.ts)

訂閱、下次 UTC 時間槽與版本屬於政策世代。相同設定可辨認上一次版本的重送；收回、撤權、取消與租約過期都可能在派送前發生。私訊已被供應商接受時不能追回。派送的技術狀態與候選確認各有不同提交點。[訂閱決定](../resource/domain/intangible/daily-digest/digest-subscription.ts) · [排程用例](../resource/application/commands/intangible/conversation/scheduled-digest.ts) · [交易、TTL 及重送](../../../docs/design/line/conversation/architecture.md)

[摘要選取](../resource/domain/intangible/daily-digest/digest-items.ts)以時段在當前群組政策時區的曆日為準，未設定時採 UTC。提交時重讀有權查看的來源，排除已結項目。行程只取當日，待辦與提醒取無日期、到期或逾期項目。固定 UTC 排程不改變當地曆日。[跨日測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/daily-digest/digest-items.test.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

### 已確認的日期與提醒

[日期與提醒](../resource/domain/intangible/confirmed-item/calendar-entry.ts)保留已確認對話的來源定位與歸屬世代。[操作](../resource/application/commands/intangible/conversation/manage-calendar-entry.ts)透過[存取契約](../resource/application/ports/out/intangible/calendar-entry-store.ts)讀寫，與原文、候選及政策快照分開保存。採納、改期、取消與完成的條件見[章程](CONTEXT.md#對話日期與提醒)。

### 交談快照內的模組邊界

| 模組決定                      | 所有者與判斷                                                                                                                                                                                                                                | 不能拆開的提交或重驗                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| conversation 內分出來源與審核 | 以政策世代區隔快照，訊息及 Candidate 為根內實體。CandidateFields 是欄位值，抽取提案經領域規則比對、去重、產生版本。ConversationEvent 是渠道輸入的紀錄形狀，提交後的對外整合事件另需具名契約。                                               | 收回或編輯使依賴的來源失效；人工決定與來源版本共同核對。外部解析不可持有交易。                        |
| 區分事項讀取與完成命令        | [confirmed-tools](../resource/domain/intangible/confirmed-item/confirmed-tools.ts) 依有效來源投影已確認事項。[移交命令](../resource/application/commands/intangible/conversation/prepare-conversation-operation.ts)核對該訊息或候選的版本。 | 指定來源、世代、版本及類型才能將結案命令交給 Project 或本域的提醒用例。重送由目的域保留首次完成時間。 |
| 摘要時段歸入摘要訂閱          | [每日摘要時段](../resource/domain/intangible/daily-digest/digest-window.ts)供訂閱決策與排程用例共用。摘要從同一份已確認事項投影選取到期項目。                                                                                               | 訂閱版次、游標與本期工作需一致；派送前還要重驗接收者及來源。游標、技術租約、已確認候選是三種狀態。    |

即時回答攜帶推論時的 Conversation 版次。私訊保留後若主體、綁定、政策或版次改變，停止發送。已接受的相同事件重送不再生成或派送。

[Citation](../resource/domain/intangible/conversation/citation.ts) 綁定政策、來源、時間、版本及逐字引文。歷史文字與命中的附件解析使用來源版次，未命中的窗口附件及舊快照使用整體快照版次。問答不寫回摘要。證據變更時拒絕舊回答。

評估以 Top 10 預期來源召回率、關鍵事實命中且引用完整正確的答對率、正確引用占比及無證據拒答率分開計算。撤權需零讀取證據，服務錯誤不算拒答。關鍵字命中不能證明語意正確。

確認紀錄引用候選版次與原始來源識別，人工修正不冒充聊天原文。

最新問題採七日半衰期，一般問題採六十日，以讀取範圍最新來源為基準並保留文字相關性下限。

五維二元 Embedding 以餘弦相似度補足價格、期限、負責人、會議與改期同義詞，未涵蓋一般語言推論。

政策可設定 aliases、memberAnswers 及 questionLimit。公開事項標題須以「公開：」起首，個人待辦比對管理者設定的姓名。每群一則本人私註與政策同時失效。

群組每日推論預算以 Bot、群組及 UTC 日為界，跨政策世代累計。可用額度扣除已結算及未決預留。當日授權與剩餘額度皆有效才能預留，晚到結算僅影響原日。金額採整數微美元。

回填依位置遞減，每次最多 100 筆，僅更新有效來源的衍生欄位。

政策明確開啟 semantic 才可使用 512 維 text-embedding-3-small。向量與來源同檔，版次或政策不符即失效。

公告候選保留「別名：簡稱=全名」及「規則：主題=內容」格式，不發布為一般公告。僅有有效來源且同鍵無衝突才可引用。

選單綁定 Bot、LINE 身分、本人與政策，十分鐘後失效。筆記刪除確認綁定版次，逾五分鐘及已處理事件拒絕。

歷史搜尋只使用當代有效文字，依完整片語、相符詞數、首次收集位置排序。附件名稱不代表附件內容。掃描範圍外可能仍有答案。

[ConversationEvidence](../resource/domain/intangible/conversation/evidence.ts) 以 Bot、群組、政策世代與訊息識別定位。首次接收配置單調遞增的位置及第 1 版。較新的編輯覆寫本文並遞增版本，位置不變。收回與人工刪除覆寫為無本文、無位置的收回標記，阻止重送復活。歷史保留最新有效版本與獲授權的附件類型及名稱。政策同時允許解析及媒體問答時，將最多 1000 字的解析文字與來源版次寫入同一筆證據，共用期限。編輯清除舊解析，收回清除內容。既有附件不回填，不保存原檔、問答結果或作者帳號。

窗口滿時移出最早可替換的訊息並清除舊摘要。審核項目、候選引用、待擷取與待處理或受阻的附件均保留。全滿且無可替換來源時僅寫歷史，不自動補跑 AI。既有政策在下次收集或刪除交易初始化可見窗口，先前未收集的訊息無法回補。政策到期即拒讀，Firestore TTL 非同步清除所有歷史及標記。

每個政策快照由 Conversation 單一寫入，lineConversations 的實體識別、政策世代和 lineConversationRevocations 的撤權收據沿用既有交易。綁定狀態須在交易內經具名查詢查核。Account 管理配對與能力窗口，Repository 管理群組打卡收據。

**相同欄位的不同規則。** 明示訊息和 AI 候選都檢查真實日曆日期。兩者共用 Core 的公曆日期驗證，但標記行程必須有日期，候選允許未知；明示報帳亦有 AI 候選未提供的幣別與金額。保留各自的輸入型別與來源身分，僅在投影時轉為可顯示的事項。[標記語法](../resource/domain/intangible/conversation/conversation-item.ts)

**邊界輸入。** [模型欄位與提案](../resource/domain/intangible/conversation/candidate.ts)以純型別描述，[Core](../../core/time/calendar-day.ts) 驗證公曆日期，Conversation 決定哪些指令必須明示日期。[Valibot 輸入](../resource/contracts/conversation-candidate.ts)服務人工操作及候選供應者；有無日期、待審與已確認仍由具名模型決定。

候選與訊息審核屬同一政策世代下的證據決定。[讀取投影](../resource/application/queries/intangible/conversation/read-conversation-projections.ts)使用來源版次產生審核清單、工具識別與完成狀態。發布與核銷各由目的命令另行成立。

附件解析的來源版次採訊息識別加上來源時點。同一識別的新編輯形成新證據，舊解析不得回填。候選抽取取同一群組政策快照，並發版次失效時由現行用例重讀。模型只取得群內作者代號。[來源處理](../resource/application/commands/intangible/conversation/process-conversation-sources.ts)

候選可在待審時改版。確認後，正式資源的日期、完成、取消、撤回和申報走各目的域，後續聊天推論不得改寫已確認的候選。來源撤回仍停止 Tools 與摘要披露。

### knowledge-entry

詳見 [Resource 權威規則](../resource/domain/information/model.md#knowledge-entry)。

對話透過 [CurrentConversationRevision](../resource/application/ports/out/intangible/conversation/current-revision.ts) 取得當前在席版本，依政策期限及版本決定收錄與披露。[Delivery](application/ports/out/delivery/group-notification-sources.ts) 只讀通知所需事實，排程與送達分別驗證。

## Scoped collaboration constraints

## Cross-repository Issue follow-up

- **MUST** On first execution or an uncommitted retry, verify same Owner, current management eligibility, full read access at both ends, closed source Issue and destination creation eligibility. Commit the [receipt](#跨庫後續工作) and destination Issue exactly once in one transaction.
- **MUST** On receipt reads and successful replays, match the original actor, resources and both ownership generations with current full read access at both ends. Match the title on replay.
- **MUST NOT** Create Issues or change receipts on read or replay, or treat a workflow job claim as business success.

## Activity

- **MUST** Supply scope and read facts to [Human](../resource/ports.md#human-參與配對) for group resolution and participation decisions. Preserve [Activity](CONTEXT.md#repository-activity-與具名關係) Operation IDs, observation storage and event contracts. Commit accepted observations, pairing, receipts and required events in one attempt.
- **MUST** Map only source-authorized fields of linked Human, Financial, Physical or Information results into Activity through admitted contracts. Verify list, detail and totals after revocation, repeated delivery and missing source results. Exclude storage metadata and never write a second resource history or decide source status from the timeline.
- **MUST** Publish checkout times and the observed resource and affiliation generations without coordinates. Keep review decisions outside Activity and Workflow Runs.

<a id="協作收件匣與群組派送"></a>

## Collaboration inbox and group delivery

- **MUST** Decide [IssueClosed group delivery](CONTEXT.md#line-群組通知) separately from inbox receipt. Recheck repository visibility, archival state, Account binding generation, capability and presence before sending.
- **MUST** Verify details and counts for different recipients of the same source and after revocation when changing inbox behavior.
- **MUST** Verify old events, resubscription, departure and loss of eligibility before delivery when changing event consumption or group delivery.
- **MUST** Restore notification threads using inbox flag-transition rules; Repository Watch and source Issue events retain their respective contracts. [Model](#收件者的通知串) · [Ports](ports.md#協作通知與群組派送)
- **MUST** Keep Watch and notification threads as personal state; source assignments and resource read eligibility follow [Resource Relationship](../domain-map.md#resource-relationship).
- **MUST NOT** Treat delivery records as read eligibility.
- **MUST** Let the Repository inbox own recipient relevance, subscription policy, reason and personal Thread state. Merge effects for the same recipient and source resource; track independent source streams without comparing their versions. Recheck current source eligibility before consumption and disclosure.

## Content

- **MUST** Validate references against fixed revisions and check current read and action eligibility against actual User Repository or Organization Repository ownership. Verify access revocation separately from physical deletion.
- **MUST NOT** Publish download locations without authorization or hard-delete under active retention constraints.
- **SHOULD NOT** Duplicate original attachments for transient LINE parsing.
- **MAY** Use native Storage for named revision retention after approval of an independent retention purpose.
- **MUST** Keep announcements and conversations in Repository. Authorize source access, Owner eligibility and archival state. Preserve original evidence.
- **MUST** Apply source authorization and ownership generations per aggregate item; verify deduplication, revocation and invalidation. Remove withdrawn announcements from collections immediately.

<a id="群聊與證據"></a>

## Group conversations and evidence

- **MUST** Match policy generation and source revision for parsing writeback, human decisions and source withdrawal. Locate attachments by message identity and source time; recheck authorization between download and provider calls.
- **MUST NOT** Substitute group membership for resource authorization or treat confirmation as downstream fact creation.
- **SHOULD** First verify edits, replay, rescheduling and withdrawal in a single-group case preserving source identity.
- **SHOULD NOT** Guess authors during historical backfill or retain original transcripts downstream.
- **MAY** Provide minimal invalidation facts by source revision when named invalidation consumers exist.
- **MUST** Apply source permissions to group collection, review, tools and summaries. Keep current and legacy writes in conversation. Verify IAM binding and resource generations in the transaction.
- **MUST** Select daily digest items from reauthorized rows at commit using the slot in the current group policy time zone (UTC fallback). Verify local midnight independently of the UTC dispatch schedule.
- **MUST** Use [Resource.Information](../resource/domain/information/model.md#applicable-agent-constraints) contracts for files, fixed revisions, knowledge, source authorization and retention.
