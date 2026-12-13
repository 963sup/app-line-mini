# Repository 領域模型

## 聚合與資源歸屬

Repository 是 Resource Container（資源容器），不是庫內所有業務資料的共同 Aggregate。依[統一資源治理契約](../domain-map.md#統一治理模型)，以資源與具名能力定位業務，按各來源不變量決定交易邊界。Repository 以穩定庫 ID 辨識，名稱與 Owner 共同定位。移轉維持庫及庫內資源身分，重驗兩端管理權、舊授權與公開性。封存限制來源命令。Scope 值不能證明當前歸屬。單庫直接角色與團隊世代是授權輸入，IAM 計算有效權限。[容器與地址](domain/repository/repository.ts) · [移轉](application/commands/repository/transfer-repository.ts)

| 模組與一致性邊界                                                                                                                 | 不變量及可觀察轉移                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Issue](domain/issue/README.md)、[討論](domain/discussion/discussion.ts)                                                         | Issue 起始 version 1，依預期版本指派、關閉或重開。留言採請求識別。Discussion 的分類決定能否採納答案；由討論建立 Issue 要保留來源與原留言。                                                                                                                                                                                                                                                                                                                      |
| [Label](domain/label/label.ts)、[Milestone](domain/milestone/milestone.ts)、[工作關係](domain/issue-relation-graph/relations.ts) | 標籤、里程碑指派限同庫；一個 Issue 同時最多有一個里程碑。Issue 父子與阻擋關係可跨庫，異動須檢查兩端及同種關係圖的循環。                                                                                                                                                                                                                                                                                                                                         |
| [Wiki](domain/wiki/wiki.ts)                                                                                                      | Wiki 的穩定頁面身分與可變 slug、內容版次分開。                                                                                                                                                                                                                                                                                                                                                                                                                  |
| [活動](domain/activity/check-out.ts)、[圍籬](domain/activity/check-geofence.ts)                                                  | [活動資格](domain/activity/check-in-access.ts)核對組織成員、庫讀權與當前 Owner。同一 User 跨庫、跨 Owner 最多一筆有效可配對簽到；全域指標在同一交易重驗來源資格及世代。簽到／簽退、指標、收據與事件同時提交，晚到指令不得結束較新的場次。來源授權成立後，同一意圖可在封存後重讀既有成功收據。新收據比對完整意圖指紋及歸屬世代，不決定容器生命週期；封存阻止新異動，未配對簽到不阻止封存或移轉；來源封存、撤權或移轉後，其他合資格庫的新簽到可替換指標而不改寫歷史；未被替換的同世代指標可於資格恢復後配對。[簽到簽退收據](domain/activity/check-in-receipt.ts) |
| 星標、[貢獻](domain/contribution/period.ts)、[Pulse](domain/pulse/README.md)、[Actions](domain/actions/README.md)                | 星標是 User–Repository 關係。貢獻、參與者、期間活動及 Run 用量由各自有權的來源推導；訂閱和收件匣在 Notification。                                                                                                                                                                                                                                                                                                                                               |

[來源事件](contracts/index.ts)包括 Issue 指派、關閉與活動事實。事件 ID 供訂閱者辨別同次提交。狀態與待送資料同筆建立，消費者在自己的交易保存效果及確認，失敗後重試。使用者可選的 Workflow 依[目錄篩選](domain/actions/workflows.ts)；空目錄時不得將內部成就處理當成可執行的工作流程。[事件交易](../../bootstrap/events/repository-event-bus.server.ts)

[集合所有權登記](firestore-collections.json)（commentReactions 僅為 Issue／Discussion 留言下的子集合；issueTimeline 僅為 Issue 下的新歷史事實子集合） · [操作與驗收](ports.md)

## 模組裁定

| 現行模組                       | 模型角色與設計決定                                                                                                                              | 決定交易邊界的反例                                                                                                                                                                                                                     |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| repository、庫授權             | Repository 根治理歸屬、名稱、封存與直接授權。地址為值；有效角色由 IAM 評估。                                                                    | 移轉後用舊 Owner 或舊授權寫入必須失敗。容器版本無法取代每筆 Issue 的版本。                                                                                                                                                             |
| issue                          | Issue 根保留留言、指派、關閉理由與來源版本。提及解析為純規則。                                                                                  | 關閉父項只改變該 Issue 的狀態。                                                                                                                                                                                                        |
| issue-relation-graph           | 父子與阻擋關係都依同種關係的全圖檢查循環；父子關係另受唯一父項、深度與廣度限制。                                                                | 改掛父項時，原邊、新邊及按關係種類共用的圖版本一起提交。即使兩端分屬不同庫，也要阻止第二個父項和循環。[規則](domain/issue-relation-graph/relations.ts) · [交易](../../bootstrap/dependencies/repository/firestore/relations.server.ts) |
| discussion                     | Discussion 根管理留言、回覆與答案引用。Category 決定可用格式，採納及關閉分別轉移。                                                              | 回覆既有回覆或選取另一討論的留言不能建立合法關係。轉成 Issue 保留來源身分。                                                                                                                                                            |
| label、milestone               | 保留兩種可獨立維護的分類資源。Label 的正規化名稱、顏色和 Milestone 的期限是值。指派是資源間關係。                                               | 同一 Issue 可有兩個 Label；第二個 Milestone 必須取代原指派。不可用同一個多選模型表示兩者。                                                                                                                                             |
| wiki、Content File（外部來源） | Repository 的 Wiki Page 維護頁面與修訂；Content 的 File 根維護可被引用的固定 Revision。Repository 持有 Issue 證據關係，頁面按穩定 ID 改名。     | File 新增一版仍可核對舊版，Wiki 改 slug 仍是原頁。兩者各自處理版本競爭。                                                                                                                                                               |
| activity                       | CheckInSession 記錄簽到與可選配對的簽退。位置及精度是值；資格、圍籬及可配對世代是政策。ActiveCheckIn 以全域 User 為唯一一致性鍵，和接受的 CheckInSession、收據及事件原子提交，不推導工時或出勤義務。 | 晚到的群組簽退不可配對之後才成立的簽到；封存、移轉與撤權可使指標失效，但不得推定物理離開或偽造歷史；來源有效性與配對決策由 [Activity Domain](domain/activity/check-out.ts) 裁定。[場次驗收](../../../tests/integration/activity.test.ts)                                                                                                          |
| pulse、contribution            | 同域讀取分組。Pulse 計來源事件，Contribution 依個人及期間取來源活動，兩者沒有獨立寫入根。                                                       | 同一 Issue 關閉兩次時，Pulse 的關閉次數與相異 Issue 數應可不同。[彙總](domain/pulse/pulse.ts)                                                                                                                                          |
| actions、星標                  | Actions 維護庫內流程語意與具名 Run 查詢；星標為 User–Repository 關係，私人清單屬該使用者。兩者分別保留。                                        | 內部成就 Run 不因有資料即可手動觸發。重送星標不增加第二筆關係。[Actions](domain/actions/README.md) · [星標驗收](tests/integration/star/set-star.test.ts)                                                                               |

來源領域事件包括 issue.assigned、issue.closed、activity.checked-in 及 activity.checked-out。公開事件契約和實際訂閱名單分開維護：個人成就、庫內 Actions 與群組通知各自消費關閉事實，彼此不必等待對方的結果。其餘表列查詢和狀態寫入依各自的 Operation 驗收。[公開事件](contracts/index.ts) · [簽到簽退事件](contracts/activity.ts) · [訂閱名單](../../bootstrap/events/repository-event-bus.server.ts)

**公開 Issue 語言。** [Issue 模組](domain/issue/issue.ts)定義合法關閉理由與狀態命令；[公開契約](contracts/index.ts)沿用同一型別。關係圖有自己的[命令及寫入 Port](application/ports/out/issue-relation-graph/manage-issue-relations.ts)，是與單筆 Issue 轉移不同的競爭邊界。

從有完整讀權的 Repository 快照取得 Owner、歸屬世代、封存狀態及 IAM 的有效資格。具名來源建立用例共用 Issue 初始化、編號配置與提交。Project、Automation 各自在同交易提交自己的結果。

Repository 群組操作沿用當前歸屬世代、活動授權及通知政策；資源移轉後重新查核配對。 [群組綁定契約](../../../docs/design/line-group-interaction.md)

## 資料版本控制：最小 Domain Module

本切片交付正式操作、交易持久化與 Repository Content 與版本專用頁面。版本範圍為獨立的 Data documents（每份文字上限 2048 字元）；File／Wiki 保持既有來源、固定版次及授權，尚不接受其引用進入已啟用的 Snapshot。Issue、Discussion、IAM、活動、合約證據與其他即時狀態不隨 Branch 或 Fork 回滾、複製或合併。

| 模組                                  | 事實與不變量                                                                                                                                                                                                                                                                                       |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [commits](domain/commits/commit.ts)   | Commit 固定作者、時間、來源庫、根庫、有序父提交（零、一或二）與內容版次引用。Snapshot 的 kind + resourceId 是譜系內穩定的邏輯鍵；sourceRepositoryId + revisionId 定位來源不可變內容。禁止重複鍵與跨譜系父提交。Data entry 另保留不可變文字；Compare 推導新增、修改與移除，不產生第二份可編輯狀態。 |
| [branches](domain/branches/branch.ts) | Branch 是庫內唯一命名的 HEAD 指標，不持有另一份資料；名稱先採簡單 ASCII 路徑段。                                                                                                                                                                                                                   |
| [fork](domain/fork/fork.ts)           | Fork 保留新庫、直接父庫、根庫及來源 Commit，初始 Branch 沿用來源指標。當前來源 Owner 且可寫者才能衍生至自己的私人庫；建立 Repository、名稱保留、譜系及來源分支歷史在同一交易完成。                                                                                                                 |
| [pull](domain/pull/pull-request.ts)   | Pull Request 屬於目標庫，固定兩端名稱與 HEAD；同譜系才可提出。可 open → closed、closed → open 或 open → merged；草稿禁止合併，Review 與文件留言保留所見 HEAD。Merge 與目標 HEAD 變更是同一候選轉移；來源指標不變。                                                                                 |
| [push](domain/push/push.ts)           | 比對 Expected HEAD 並驗證完整 DAG 祖先鏈；缺失、循環、倒退與分歧拒絕。只支援 fast-forward，無 force push。                                                                                                                                                                                         |

初始 Commit 只由根庫建立。新增 Branch 與 Fork 均引用已有 Commit；不同 Fork 可新增各自的 Commit，但沿用根庫識別。Pull Request 可提出分歧版本；有唯一共同祖先且不同邏輯資源無衝突時進行資料級三方合併，新增雙父 Commit；同一文件衝突、共同祖先歧義或 HEAD 過期拒絕。快轉沿用既有提交。Refresh proposal 重新固定所見兩端 HEAD；Update source branch 在一次交易將目標分支無衝突變更併入來源分支並重新固定 PR，跨庫須兩端 Owner 及寫權，受保護來源分支拒絕直接更新。舊單父 Commit 不遷移。

Application 取得可信 Actor、在 Firestore 交易中確認當前 Owner／讀寫權／封存與歸屬世代、建立唯一 ID／庫內編號、重驗 Expected HEAD 與 PR 狀態。跨庫 PR 必須由可寫的來源 Owner 提出並具目標讀權；Merge 須有目標寫權、來源讀權及提案人仍為來源 Owner。兩端移轉使提案失效，讀取亦重新檢查兩端，無權不得披露差異。Fork／跨庫 Merge 將獲授權的完整祖先歷史及文字內容複製至目的庫，由其當前讀權控制，來源撤權後不會破壞已接受的副本。譜系一致不授權。

MVP 每庫以一份有界狀態文件維護預設分支、分支指標、不可變提交和 PR；另以獨立請求收據維持冪等。原子交易不留下孤立提交、重複 Fork 或半次合併。最多 12 分支、64 提交、32 PR、每 Snapshot 12 文件，以及序列化狀態 350,000 bytes；超限回傳 limit，不裁剪歷史。新建根庫只保留名稱與容器，不寫入版本文件。首次 Push 以 null Expected HEAD、main、非刪除資料建立 Root Commit、分支指標及收據，同筆交易檢查現行資格與版本文件不存在；其餘 Push 仍須匹配非空 HEAD。保留顯式初始化 API 的空 Root 契約。只有歷史上尚未接受任何版本命令且無執行紀錄的自動初始結構，才可依原空庫刪除條件清除；已保存歷史、Fork 或範本衍生庫不得沿空庫入口清除。不推測或回填歷史。Fork 清單至多檢查 32 個候選並逐一授權。尚不提供行級自動衝突解決、遠端 Git 協定、File／Wiki 遷移、組織目的 Fork 或解除歷史限制。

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
