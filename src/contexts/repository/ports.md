# Repository 操作、契約與驗收

[Content 操作與 Port](#content-操作與-port)

- repository.issue.create → 附 sourceBlock？；附 sourceBlock？ （有）→ 僅限具有分類權限者；僅限具有分類權限者 → 以 branch、commitId、documentId、blockId 定位。
- 以 branch、commitId、documentId、blockId 定位 （首次建立且來源過期或空白）→ 拒絕；以 branch、commitId、documentId、blockId 定位 （來源納入建立意圖）→ 首次建立與標籤指派同一交易；repository.issue.create （重送）→ 不重新取得標籤。
- 附 sourceBlock？ （無）→ 一般建立意圖。

操作以當前來源庫及 actor 查權，公開標題、具名摘要與完整來源各依自己的查詢。建立意圖的收據、修改的版本檢查、事件的訂閱確認有不同用途。回應遺失按該用例的識別與來源對帳；禁止盲目用新 requestId 重建。相關的[Issue 證據 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-evidence.test.ts)、[Label (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/label/manage-labels.test.ts)及[Pulse (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/pulse/read-pulse.test.ts)另有交易驗收。

| 能力與用例          | 操作者、資源、授權及狀態效果                                                                                               | 模型／用例、入口或 Port                                                                                                                                            | Adapter／組裝與驗收                                                                                                                                                                                                                                                        |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 群組簽到簽退        | 重驗組織、歸屬世代及活動權限，依事件去重。                                                                                 | [群組打卡](../resource/application/commands/human/group-check-in.ts) · [授權](../resource/application/queries/human/authorize-bound-check-in.ts)                   | [接線](../../bootstrap/operations/line-messaging/line-group-interaction.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-interaction.test.ts)                                 |
| 容器、可見性與移轉  | 操作者同時管理來源與目的 Owner，交易重驗歸屬與版本。移轉保留資源身分，撤銷舊授權。                                         | [transfer-repository](application/commands/repository/transfer-repository.ts) · [契約](contracts/operations/repository/transfer-repository.contract.ts)            | [接線](../../bootstrap/dependencies/repository/firestore/repository.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/repository/transfer-repository.test.ts)     |
| 庫授權              | 管理者按版本調整直接或團隊授權，inspect 與異動範圍一致。IAM 核銷沿用邀請人與來源版本，未指定角色時只授予摘要讀權。         | [授權政策用例](application/commands/access/access-policy.ts) · [契約](contracts/operations/access/manage-access.input.ts)                                          | [接線](../../bootstrap/dependencies/repository/firestore/access.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-named-access.test.ts)                                        |
| Issue、留言與事件   | 具來源資格者依庫內編號操作；建立／留言依 requestId，狀態命令依 expectedVersion，只有已成立的指派或關閉觸發相應訂閱。       | [manage-issue](application/commands/issue/manage-issue.ts) · [契約](application/ports/out/issue/manage-issue.ts)                                                   | [接線](../../bootstrap/dependencies/repository/firestore/issue.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/issue-achievement.test.ts)                                               |
| 工作依賴與證據      | 管理者檢查關係兩端及圖中循環，證據須定位有效同庫 File Revision，連結不複製內容。                                           | [manage-issue-relations](application/commands/issue-relation-graph/manage-issue-relations.ts) · [契約](contracts/operations/issue/manage-issue-relations.input.ts) | [接線](../../bootstrap/dependencies/repository/firestore/relations.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-relations.test.ts)        |
| 分類與期限          | 具權限的庫管理者維護庫內標籤與里程碑。指派前查目標歸屬；過期版本不得覆寫。                                                 | [manage-milestones](application/commands/milestone/manage-milestones.ts) · [契約](contracts/operations/milestone/manage-milestones.input.ts)                       | [接線](../../bootstrap/dependencies/repository/firestore/classifications.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/milestone/manage-milestones.test.ts)   |
| 討論與答案          | 有來源資格者在指定分類發文／回覆；採納必須是該討論可用的答案。轉 Issue 時重送只對應一次建立。                              | [manage-discussions](application/commands/discussion/manage-discussions.ts) · [契約](contracts/operations/discussion/manage-discussions.input.ts)                  | [接線](../../bootstrap/dependencies/repository/firestore/discussions.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/discussion/manage-discussions.test.ts)     |
| Wiki 修訂與重新命名 | 管理者對授權庫中的穩定頁面提交內容或名稱，過期修訂須重讀。                                                                 | [revise-wiki](application/commands/wiki/revise-wiki.ts) · [契約](contracts/operations/wiki/revise-wiki.contract.ts)                                                | [接線](../../bootstrap/dependencies/repository/firestore/wiki.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/wiki/revise-wiki.test.ts)                         |
| 星標及私人清單      | 登入者設定本人與可讀庫的唯一關係；相同意圖重送後星數維持一致。                                                             | [set-star](application/commands/star/set-star.ts) · [契約](application/ports/out/star/set-star.ts)                                                                 | [接線](../../bootstrap/dependencies/repository/firestore/stars.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/star/set-star.test.ts)                           |
| 活動與物理圍籬      | 個人庫擁有者或有讀權的組織成員為本人簽到簽退。全域 User 指標、場次、收據與事件一起提交；撤權後限制紀錄與座標讀取。         | [check-out](../resource/domain/human/participation.ts) · [契約](../resource/contracts/activity.ts)                                                                 | [接線](../../infrastructure/persistence/repository/firestore/activity.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts)                                                 |
| 活動洞察與貢獻      | 觀看者按當下庫讀權及期間取得來源統計；缺少來源建立資料的 Issue 不納入個人貢獻。                                            | [period](domain/contribution/period.ts) · [契約](../../routes/functions/repository/contribution/read-contributions.functions.ts)                                   | [接線](../../bootstrap/dependencies/repository/firestore/contributions.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/contribution/read-contributions.test.ts) |
| Actions、Run 與用量 | 讀者查當前可見庫及 Workflow 目錄，用例傳入公開 Workflow 清單與七天區間，Adapter 在同一讀取交易驗權與計數；查詢無狀態寫入。 | [read-action-runs](application/queries/actions/read-action-runs.ts) · [契約](contracts/operations/actions/read-actions-usage.contract.ts)                          | [接線](../../bootstrap/dependencies/repository/firestore/action-run.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/actions-usage.test.ts)                                              |

## 資源與具名能力

本表按現行 Operation ID 的 resource 段分組，而非新增根集合或 CRUD。來源權威依 [模型](model.md)；完整 action、輸入輸出及 HTTP/RPC 入口以[現有 Operation 清冊](../../../docs/development/operations.md)為準。個別資源可共用一個提交邊界，但其身分、版本與來源政策不互換。

| Resource／Operation resource 段（既有）                                                        | Capability／事實權威                                                                                                                                          |
| ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| repository、readPublicRepositorySummary、people                                                | Repository 容器、摘要、名稱、設定、可見性與所有權；people 為來源關係的授權查詢。                                                                              |
| accessPolicy、basePermission、directAccess、directRole、teamGrant                              | Repository 直接授權、團隊授權與 Account 的組織基礎權限事實；IAM 決定有效資格。                                                                                |
| issue、issueComment、issueCommentReaction、issueEvidence、subIssue、issueDependency            | Repository 工作、留言、反應、固定證據引用及具名工作關係；Resource.Information 持有被引用版次。                                                                |
| discussion、discussionCategory、discussionAnswer、discussionComment、discussionCommentReaction | Repository 討論、分類、回覆、採納關係與反應。                                                                                                                 |
| label、labelAssignment、milestone、milestoneAssignment、wiki                                   | Repository 分類、期限、指派與 Wiki 內容修訂；各自版本及有效關係。                                                                                             |
| activity                                                                                       | Repository 簽到簽退紀錄與 User 全域唯一配對指標；地點／圍籬為值。未配對紀錄不阻止封存與移轉，歷史歸屬保持不變。                                               |
| versionControl、versionContent、branch、commit、tag、fork、pullRequest                         | Repository 版本化資料、不可變提交、具名指標、衍生譜系、提案與審查；Push、Merge 是具名轉移。                                                                   |
| workflow、actionRun、read-actions-usage                                                        | Repository 庫內流程及 Run，投遞嘗試為執行事實；用量是查詢。                                                                                                   |
| star、starList                                                                                 | Repository 收藏關係及私人分類；非來源授權。                                                                                                                   |
| pulse、contribution、community、dependency、traffic                                            | 來源事件、工作關係、版本及日內觀測所形成的查詢；Traffic 的觀測命令保存觀測事實，不賦予讀權。                                                                  |
| Content、Watch                                                                                 | Announcement、Conversation 與 Watch 由本域不同模組維護。                                                                                                      |
| 跨域資源                                                                                       | Resource.Information 維護 File 與知識條目，Resource.Financial 維護財務事實。Project 持有 Item／Link，IAM 持有群組綁定。容器授權與具名協作不移轉其事實所有權。 |

有 required subject 的討論、分類、Wiki 及 Issue 證據入口共用[來源作用域接線](../../bootstrap/operations/repository/access.server.ts)，由可信 Actor 解析庫 ID、Owner、資格版本及歸屬世代；具名用例仍決定動作，Adapter 在來源交易重驗。Issue 證據以同一觀測世代寫入，避免移轉後又回到原 Owner 時接受舊意圖。[驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-evidence.test.ts)

[本人通知](application/event-handlers/delivery/private-activity.ts)先驗證事件與私訊意圖，派送前以同一份快照重查來源、原收件人及同意時間，再檢查有效帳號及 Bot。[預約](application/commands/actions/appointment.ts)使用同次 Scope 呼叫 Project。明確拒絕寫入終態，未知結果回滾並保留待處理紀錄。

Issue detail 依當前 Owner、Repository ID 及庫內編號在來源讀取交易定位；證據及關係按該 Issue ID 縮小查詢，不再把完整 Issue 清單傳至 Bootstrap 過濾。清單投影、歷史、跨庫關係及來源讀權維持原契約。[交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-lifecycle.test.ts) · [正式入口 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-issues.spec.ts)

## 對應的讀取與修改入口

- 工作與討論各自重查來源權限。可從[列 Issue](application/queries/issue/list-issues.ts)、[列討論](application/queries/discussion/read-discussions.ts)回查來源模型與關聯；[清單用例驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/application/issue/list-issues.test.ts)核對來源範圍與管理旗標。[純投影驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/issue/select-issue-view.test.ts)核對參與者、計數與排序。
- [維護 Label](application/commands/label/manage-labels.ts)、[讀 Label](application/queries/label/read-labels.ts)與[讀 Milestone](application/queries/milestone/read-milestones.ts)沿用庫內分類 Adapter。標籤可同時多選，里程碑採單一指派。
- [Wiki 改名](application/commands/wiki/rename-wiki.ts)與[Wiki 讀取](application/queries/wiki/read-wiki.ts)分別處理路徑和內容；[改名驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/wiki/rename-wiki.test.ts)涵蓋名稱衝突及舊定位。[星標查詢](application/queries/star/read-stars.ts)依觀看者讀權過濾，各人的清單名稱只對本人顯示。

[模型與一致性邊界](model.md) · [對外操作清冊](../../../docs/development/operations.md)

**Issue 關係模組的拆分驗收。** 保留既有 `manage-issue-relations` 入口；測跨庫改掛時舊父項、新父項與子項的權限，兩筆同時掛接只能形成一個父項。失敗後重讀圖與來源 Issue，不能留下半次改掛。測試應走現行寫入 Port，保留按關係種類競爭的交易。[整合案例 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-relations.test.ts)

**模組接線。** [關係圖寫入 Port](application/ports/out/issue-relation-graph/manage-issue-relations.ts)接收端點及關係意圖。[圖規則](../iam/domain/relationship/issue-hierarchy.ts)檢查同類邊；[交易組裝](../../bootstrap/dependencies/repository/firestore/relations.server.ts)提供兩端事實、當前授權及版本。對外 Operation 仍以既有 Issue 路徑接入。

[來源協作契約](../../bootstrap/operations/repository/collaboration.server.ts)提供具授權 Repository 快照、固定 File Revision、來源 Issue 結果及建立能力。渠道範圍查詢提供來源事實，由各消費者決定相應資格。

討論、標籤、里程碑、Wiki 與 Issue 證據共用[庫範圍查詢](application/queries/repository/read-operation-scope.ts)。身分不符即拒絕，沒有讀權與不存在同樣回傳 `not-found`。成功後才綁定讀寫能力，交易仍須重驗角色與歸屬世代。Issue 連結與解除證據都在該次交易由 [Resource.Information](../resource/application/queries/information/resolve-reference.ts)核對固定版次、檔案與庫。

角色欄位依 [IAM 角色契約](../iam/contracts/index.ts) 驗證。Repository 的[角色接點](contracts/repository-role.ts)供授權輸入與寫入 Port 共用，角色指派與庫版本仍由 Repository 提交。

來源查詢與授權由 Bootstrap 在綁定交易中組裝。 [群組綁定契約](../../../docs/design/line/group/interaction.md)

[管理命令](application/commands/repository/manage-repository.ts)依[消費端能力](application/ports/out/repository/manage-repository.ts)驗證操作目標、取得 IAM 的當前寫入資格及版本。更名、封存、解除封存與刪除要求 Owner。刪庫遇保留的檔案、公告或財務事實即停止。在同一交易嘗試讀完全部依賴後，才解除專案連結與訂閱。[目錄](application/queries/repository/list-repositories.ts)在帳戶入口不可用時仍查單庫直接授權，不得據此建立新庫。

地址與描述更新經 [Repository 用例](application/commands/repository/update-repository-metadata.ts) 判定。請求指定的 Owner 必須與來源一致，操作者須具 Maintain 資格。封存或交易條件失效回傳衝突。新設定表單固定 governanceVersion；寫入交易核對 expectedVersion 與當前權限。既有未帶版本客戶端維持相容。[Bootstrap 接線](../../bootstrap/operations/repository/repository/manage-repository.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-named-access.test.ts)

## 資料版本控制

[Create Repository](application/commands/repository/create-repository.ts) 經 [RepositoryCreationPort](application/ports/out/repository/create-repository.ts) 接收完整領域建立計畫，普通庫、Fork、Template 共用容器、名稱及版本狀態原子儲存入口。新建 Repository 與唯一預設 main 原子成立，Branch 讀取回傳 null HEAD，Commit 清單回傳空集合；未知 Branch 或單筆 Commit 仍回查無資料。所有 Push 及顯式初始化透過同一 [Domain Commit Transition](domain/repository/version-state.ts) 重驗原分支與資格，保留分支建立事實；不推測舊容器歷史。[建立、首次提交與版本交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/version-control/version-control.test.ts)。

[具名命令](contracts/operations/version-control/manage-version-control.contract.ts)包括初始化、分支生命週期與保護、Push、Tag、Fork 與同步、PR 建立／更新／審查／留言／關閉／重開／更新來源與合併、Topics／Properties／Template；[讀取契約](contracts/operations/version-control/read-version-control.contract.ts)提供同一有界、授權後的版本工作區。各操作經[應用用例](application/commands/version-control/manage-version-control.ts)或[查詢](application/queries/version-control/read-version-control.ts)組合純 Domain，沿[交易 Port](application/ports/out/version-control/store.ts)與[原生 Firestore Adapter](../../bootstrap/dependencies/repository/firestore/version-control.server.ts)共用庫授權、名稱保留及一致性交易。[正式頁面驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-versions.spec.ts)。

[公開 Workflow](application/commands/actions/manual-workflow.ts) 以 [交易 Port](application/ports/out/actions/manual-workflow.ts) 與 [持久化接線](../../bootstrap/dependencies/repository/firestore/manual-workflow.server.ts) 原子保存真實 Run、Attempt、收據及排隊；REST 與驗收見 [API 清冊](../../routes/api/README.md) 與 [交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/actions/manual-workflow.test.ts)。

[編輯 Issue](application/commands/issue/edit-issue.ts) 與 [消費方 Port](application/ports/out/issue/edit-issue.ts) 使用共享 UnitOfWork；PATCH 接受 expectedContentRevision、title、body，獨立於 lifecycle 命令。來源授權、歷史、事件、待投遞原子提交。 [整合驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/issue-edit-notification.test.ts)

## 跨庫後續工作

[契約](contracts/operations/issue/follow-up.contract.ts)保留 `POST /api/automation/follow-ups`、`automation.followUp.read`、`automation.followUp.run` 和既有回應。由[組裝入口](../../bootstrap/operations/repository/issue/follow-up.server.ts)以同一 TransactionScope 串接 Account／IAM、兩端讀取、[用例](application/commands/issue/run-follow-up.ts)、目的 Issue 編號與建立、[收據 Port](application/ports/out/issue/follow-up-store.ts)及[持久化](../../infrastructure/persistence/repository/firestore/follow-up.server.ts)。[並行、歷史 HTTP 重讀及撤權驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)

簽退與 `finance-checkout` 待投遞工作共同提交。已有企業歸附的新簽退在 [CheckInOutEvent](../resource/contracts/activity.ts) 固定簽到及簽退時間、庫世代與企業歸附世代。事件不含位置或給付決定。MINI App 和 LINE 共用來源，歷史事件不補送。[訂閱](../../bootstrap/events/repository-event-bus.server.ts)

## 協作通知與群組派送

[收件匣查詢](application/queries/inbox/read-inbox.ts)按讀者逐頁解析可見來源。設定命令提交所選欄位的目標值；取消／重新訂閱之間的舊事件不能重新開啟 Thread。來源刪除時以同一 TransactionScope 交給 Repository 收件匣清理，提交失敗時一起回滾。[清理驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/resource-lifecycle.test.ts)

Inbox、未讀篩選與 Dashboard 使用同一讀取操作。讀取、計數及狀態異動都先以通知串的庫識別做候選查核，再由 Repository 核對來源資源實際歸屬與當前讀權。Dashboard 未讀數採用已授權的第一頁，只有存在續頁時才顯示下限。

| 能力與用例       | 操作者、資源、授權及狀態效果                                                                                            | 模型／用例、入口或 Port                                                                                                                                                                  | Adapter／組裝與驗收                                                                                                                                                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 個人收件匣與狀態 | 登入收件者依 Thread ID 查閱／設定 read、saved、done、subscribed，批次操作逐筆驗當前資格。來源移除後計數及明細一起失效。 | [set-notice-state](application/commands/inbox/set-notice-state.ts) · [契約](contracts/operations/inbox/set-notice-state.contract.ts)                                                     | [接線](../../bootstrap/dependencies/repository/firestore/inbox.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/notification-inbox.test.ts)             |
| 更新指派通知     | 消費者依指派內容、收件者及當下讀權更新個人 Thread。重送不得重設已讀或重開舊版。                                         | [用例](application/event-handlers/inbox/receive-issue-assignment.ts) · [Port](application/ports/out/inbox/issue-assignment.ts)                                                           | [接線](../../bootstrap/operations/repository/receive-issue-assignment.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/notification-inbox.test.ts)      |
| 庫訂閱           | 有當前讀權的收件者只可讀寫自己的訂閱。重送開啟沿用 since，撤銷後重新查詢。                                              | [repository-subscription](../../bootstrap/operations/repository/subscription/repository-subscription.server.ts) · [契約](contracts/operations/subscription/set-subscription.contract.ts) | [接線](../../bootstrap/dependencies/repository/firestore/repository-subscription.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/subscription.test.ts) |
| 派送群組通知     | 系統消費 IssueClosed。公開、未封存的組織庫還須有有效綁定、能力及在席；排入與派送各查一次。                              | [line-group-issue-closed](application/event-handlers/delivery/line-group-issue-closed.ts) · [契約](application/ports/out/delivery/group-notification-sources.ts)                         | [接線](../../bootstrap/operations/repository/line-group-delivery.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-notifications.test.ts)     |

[模型與一致性邊界](model.md) · [對外操作清冊](../../../docs/development/operations.md)

**派送政策驗收。** 在工作排入後、傳送前停用群組能力或換綁 Repository，舊工作應停止。個人同一來源 Issue 的 Thread 和 Watch 可按各自生命週期重讀。

[清理用例](application/commands/inbox/prepare-inbox-removal.ts)讓帳戶刪除一併移除本人的通知串、訂閱與提醒。刪庫只清理該庫訂閱與提醒。兩者都在來源交易完成讀取後才寫入，舊嘗試的清理回呼失效。[提交與回滾驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/resource-lifecycle.test.ts)

[協作來源查核](application/queries/inbox/read-collaboration-source.ts)以同一個 TransactionScope 核對議題、討論或合併請求與所屬庫。刪除帳戶時，[清理計畫](application/commands/repository/prepare-account-removal.ts)先讀齊星號、指派及直接授權，再一併套用。任一版本無法推進便停止清理。

**模組接線。** 收件匣接線先在讀寫交易核對各筆收件者及來源可見性，再使用 Thread 規則計算旗標 Patch。技術 Adapter 維持現有資料格式。

群組 Issue 關閉事件的入列與重送資格由 Repository 群組派送接線管理。Account 提供綁定定位、歸屬世代、啟用狀態及能力時點。確認在席使用群組識別與捕捉時間。Repository 提供關閉及當前公開、封存狀態。

[Issue 新提及](application/event-handlers/inbox/receive-issue-mention.ts) 透過 [Port](application/ports/out/inbox/issue-mention.ts) 重查每位接收者來源讀權，批次先讀後寫；Thread 效果與消費確認同筆提交。 [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/issue-edit-notification.test.ts)

[Discussion 提交](application/commands/discussion/manage-discussions.ts)與交易內的資格查核使用[同一角色規則](domain/discussion/discussion.ts)。Issue 與 Discussion 分別核對來源歸屬，Discussion 另排除已撤回的公告。兩者共用[留言參與者分頁](../../infrastructure/persistence/repository/firestore/comment-participants.server.ts)。只取事件發生時已存在且協作版本早於事件的留言，缺少版本的舊留言以時間判定。游標依掃描的最後一筆推進，即使整頁沒有符合的作者也要接續。

[協作消費](application/event-handlers/inbox/receive-collaboration.ts) 透過 [Port](application/ports/out/inbox/collaboration.ts) 分頁查取來源參與、訂閱及 Watch 候選，核對來源讀權後在同筆交易更新 Thread 與待投遞游標。[Watch 用例](application/commands/subscription/manage-watch.ts) 依政策及原有訂閱關係寫入。[交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-collaboration-notifications.test.ts)

批次開立逐筆使用 `repository.issue.create`。在目前操作者與庫的請求命名範圍內，批次請求鍵固定包含分支、提交、文件與位置。個別開立仍允許同位置有多張不同意圖的 Issue。每次結束重讀結果，尚未確認的原位置可按相同識別重試。

`repository.versionControl.suggestSteps` 使用 [版本讀取 Port](application/ports/out/version-control/store.ts) 兩次短交易，交易間由具名推論 Port 只傳送選定列（上限 512 字元）。費用與屬性等非工作列不產生候選。成功回傳分類和至多八個不同摘錄。資格不足、版本失效、服務不可用或結果無效均不寫入。Issue 關係的可選 `closeReason` 為鄰點當次結案原因，null 代表開啟，省略代表未知。

同庫歷史參考重讀版本、標籤與議題。僅在已授權的當前版本及來源提交可核對原模板、文字與副本標籤時提供標題及來源編號。各讀取獨立，建議僅供參考。建立沿用既有提交與授權檢查。專案圖讀取由來源端驗證端點及證據，沿用專案交易與[讀取上限](../project/ports.md)。

## 活動操作追蹤

從 [ActivityInput](../resource/contracts/activity.ts) 或 [群組命令](../resource/application/commands/human/group-check-in.ts) 追至 [Firestore 交易](../../infrastructure/persistence/repository/firestore/activity.server.ts)。先核對本人、庫與世代，再核對收據、設定及配對。讀取與寫入分別授權。

以 [Activity 整合案例 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts) 驗證全域指標與證據，以 [群組案例 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-interaction.test.ts) 驗證延遲及重送。缺少案例時按 [驗收矩陣](README.md#spec) 補測。新增意圖前先定義具名輸入、結果、錯誤、可見性及訂閱者，禁止沿用 Workflow Run 作為活動收據。

## 網址名稱與顯示名稱

一般設定中的網址名稱使用 [Account 位置契約](../iam/domain/username/README.md#spec-網址與可見性)。既有 Repository `name` 供顯示，業務關聯持續儲存穩定 ID。Issue 關聯接受同站的 ID 路徑、已授權的名稱路徑及同庫編號。解析成功後仍由關聯命令核對兩端權限。LINE 群組通知沿用穩定 ID 連結，避免訊息依賴日後可能變更的名稱。

## Content 操作與 Port

獨立文字公告 （read）→ 具來源完整讀權者可讀已發布公告；獨立文字公告 （publish 或 withdraw）→ 來源庫個人本人或組織直接 Owner。

按範圍讀與寫公告的交易 Store。Bootstrap 注入 Repository 與 IAM 資格。

[HTTP](../../routes/api/content/announcements/route.ts) · [輸入輸出及 Operation ID](contracts/operations/announcement/announcement.contract.ts) · [Bootstrap](../../bootstrap/operations/content/announcement.server.ts) · [用例](application/commands/announcement/manage-announcement.ts) · [出站 Port](application/ports/out/announcement/announcement-store.ts) · [Firestore Adapter](../../infrastructure/persistence/repository/firestore/announcement.server.ts) · [隔離交易驗證 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)

直接 Tools 的清單與單筆讀取沿用公告的發布狀態，修訂經同一 Content 用例檢查管理資格、封存與當前版次。撤回後保留記錄，停止披露。

### 公告集合查詢

公告集合查詢 `feed` 接受至多 30 筆明確公告引用，在同一快照依來源完整讀權及歸屬世代讀取個人庫與組織庫。Content 保留首次引用順序並去重；撤回後停止披露。

### Files

[Resource.Information 檔案契約](../resource/ports.md#files)。

### 群聊與證據

| 能力與用例               | 操作者、資源、授權及狀態效果                                                                     | 模型／用例、入口或 Port                                                                                                                                                                              | Adapter／組裝與驗收                                                                                                                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 收集、候選、把關及 Tools | 政策管理者按來源用途授權；編輯、確認與拒絕重驗候選版次及證據，舊世代停用與收回後的確認不得生效。 | [prepare-conversation-operation](../resource/application/commands/intangible/conversation/prepare-conversation-operation.ts) · [契約](../resource/contracts/operations/conversation.input.ts)        | [接線](../../infrastructure/persistence/repository/firestore/conversation.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-conversation.test.ts) |
| 摘要、附件解析與問答     | 政策允許才能讀取及解析證據。模型與 LINE I/O 在交易外，回答交付前查原文、引用及授權。             | [summarize-conversation](../resource/application/commands/intangible/conversation/summarize-conversation.ts) · [契約](../resource/application/ports/out/intangible/conversation/summary-provider.ts) | [接線](../../bootstrap/operations/line-messaging/line-conversation.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/line-group-notifications.spec.ts)         |
| 每日私訊與結案           | 政策主體為本人設定或取消；系統工作依訂閱世代、窗口與當前來源選取未結事項。重送辨識同次派送。     | [scheduled-digest](../resource/application/commands/intangible/conversation/scheduled-digest.ts) · [契約](../resource/application/ports/in/intangible/conversation/conversation-operation.ts)        | [接線](../../bootstrap/operations/line-messaging/conversation-digest.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-conversation.test.ts)      |

LINE 輸入以簽章及 isSelf 提及識別 Bot，先解析既有指令，剩餘不超過 300 字的問題沿用 conversation-ask。私訊交付重用 ConversationResponsePorts 與既有 Outbox，引用包含時間與原文片段。

conversation-ask 沿用 SummaryProvider 的問題分支，提供者須傳回各來源引文。Repository 在授權重讀後產生 citations，truncated 標示歷史掃描範圍。無可用內容時 summary 為 null。

舊版知識評估已退役，預設使用合成資料與固定回答器，設定 `LIVE_KNOWLEDGE_AI=1` 才呼叫付費 Provider。讀取量為記憶體 Evidence Port 回傳頁列與按 ID 要求筆數，p95 涵蓋合成操作，不能推算正式帳單。

[ConversationSourceStore](../resource/application/ports/out/intangible/conversation/source-processing.ts) 的 resolve 在同一交易核對政策、待解析訊息與時點，更新快照及授權證據。一般分頁不回傳解析文字。搜尋與交付前核對共用[有效來源投影](../resource/domain/intangible/conversation/media-evidence.ts)，附件只採用同版解析文字。

問答沿用快照授權與 revision 核對，確認紀錄直接回覆，不送模型。

排序使用來源 at，不以匯入順序推斷事件日期。

Evidence Store 的 lookup 以最多 20 個政策雜湊詞補查 60 筆，原始證據覆寫時一併更新。未回填的舊資料及截斷查詢不能保證完整。

conversation-note 以 text 覆寫本人私註，空字串清空。conversation-private-search 傳入 policyId、query、groups（最多三組 groupId 與 policyId），一次快照核對全部政策。問答預設每政策最多 100 次推論嘗試，首次付費呼叫前以交易預扣一次，失敗不退額。語意查詢預扣時計入展開後的問題長度，生成前再驗權並累加序列化輸入字元數，降級不再扣次。字元數不能直接換算為計費 token。

conversation-reindex 傳入 policyId，以下一個 before 續跑，無 before 即完成。搜尋補查最多三頁，每頁 60 筆。

conversation-reindex 帶 vectors=true 每次最多 16 筆，依 before 續跑。EmbeddingProvider 與 SemanticEvidenceReader 供問答交叉排名，失敗回退原搜尋。

沿用 CandidateProvider 與 conversation-review-candidate，人工編輯後再確認。規則只作直接回答，別名展開附確認引用。

一對一輸入我的群組、選擇群組 1、記一下 內容、我的筆記、更新筆記 內容、刪除筆記、確認刪除筆記、搜尋 詞、跨群搜尋 1,2 詞。選單限管理清單首頁 20 筆。

[合成驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/conversation-assistant.test.ts)預設模擬外部服務。重建驗收後，僅在已授權付費測試時才可 量測索引、問題向量與生成的毫秒及 token。LINE 收發與候選提案仍為模擬，端到端時間從已簽章的提問至 Webhook 完成。依各模型當期費率分計一般輸入、快取輸入與輸出，建索引另計。[固定八題 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/conversation-vector.test.ts)以 `LIVE_VECTOR_FIXTURE=1 node --test tests/contract/conversation-vector.test.ts` 比較字串、本機向量、模型向量、融合的首位命中數。

隔離試行將上述開關改為 `LIVE_CONVERSATION_PILOT=1`，使用合成文字、真實候選與問答模型、Firebase Emulator 和 LINE Simulator。測試只確認符合預期且有來源的兩項提案，其他提案留待審核。交付時間不含先前擷取、審核和建索引。沒有驗證真實 LINE 裝置送達。

這兩種付費驗收共用 Box 使用者家目錄的 `.conversation-pilot.sqlite`，只存 UTC 日期與微美元金額。`PILOT_DAILY_MICRO_USD` 預設與最大值 500000（USD 0.50），0 停用。依[試行帳本 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/support/pilot-ledger.ts)交易預留單次模型上限，餘額不足即拒絕。單次生成最多輸出 1024 tokens，每批向量最多三筆。按回傳用量向上取整至微美元，快取視為原價，未知結果保留全額。單次生成須有至少 420669 微美元餘額，因此可能提早停止。重跑前核對 [GPT-4.1 mini](https://developers.openai.com/api/docs/models/gpt-4.1-mini) 與 [Embedding](https://developers.openai.com/api/docs/models/text-embedding-3-small) 價格。這項限制只涵蓋同一帳本下的上述測試，其他工具、正式服務與平台費用另計。

應用程式的 [DailySpend](../resource/application/ports/out/intangible/conversation/daily-spend.ts) 只讀寫同一交易中的 UTC 日額。[預留與結算](../resource/application/commands/intangible/conversation/daily-budget.ts)在每次模型呼叫前重驗群組政策與綁定，向量及互動問答另核對準備時的版本與主體。交易提交後才進行外部呼叫。已撤權仍可釋放既有預留的差額，無法新增預留。Firestore 集合 `lineConversationSpend` 以 Bot、群組與日期的雜湊定位，僅儲存日期與微美元合計。更換政策不重置當日用量。

`CONVERSATION_DAILY_MICRO_USD` 為每 Bot 每群每日上限，預設 500000，0 暫停。涵蓋問答、摘要、候選、建索引與查詢向量，不含附件辨識與轉錄。生成最多 4096 輸出 token，最壞預留 425584 微美元，向量按每筆 8192 token 預留。未回報用量與未知結果保留預留額。每次按標準費率向上取整，快取視為原價。模型或定價變動時同步核對 [計費換算](../../infrastructure/integrations/openai/usage/calculate-cost.ts)。既有政策問答次數限制獨立計算。

舊版合成評估的線上模式 限已授權付費使用，與上述試行共用隔離帳本。固定前 50 題，撤權案例不計入模型延遲，未開啟時離線跑完整 100 題。

conversation-query 的 history 可帶 query 搜尋，不與 before 併用。先掃描最近 300 筆、額外讀取 1 筆判斷 truncated，回傳 matches 最多 10 筆，limit 可調低。

[ConversationEvidenceStore](../resource/application/ports/out/intangible/conversation/evidence-store.ts) 由 Repository 定義，與[快照](../../infrastructure/persistence/repository/firestore/conversation.server.ts)共用交易。conversation-query 可帶 history 物件，須指定 policyId，limit 預設 20、上限 50。依首次收集位置遞減排序，下一頁沿用相同 policyId 及回傳的 before，不含該位置。只有仍具管理權及有效綁定的政策主體可讀，每頁獨立授權。

[SummaryProvider](../resource/application/ports/out/intangible/conversation/summary-provider.ts) 只接收訊息識別、時間、文字及必要的問題或既有摘要。[CandidateProvider](../resource/application/ports/out/intangible/conversation/candidate-provider.ts) 使用快照內作者序號，由 [AI Adapter](../../adapters/out/integrations/conversation-providers.server.ts) 轉成模型代號。[ConversationResponsePorts](../resource/application/ports/out/intangible/conversation/response-delivery.ts) 分開主體查詢、摘要讀取與派送。[LINE Adapter](../../adapters/out/messaging/line/conversation-response.server.ts) 區分拒絕與結果未確認，沿用原事件重送鍵。

[AttachmentArchive](../resource/application/ports/out/intangible/conversation/attachment-archive.ts) 取得具檔名的原始位元組，下載受阻時中止歸檔。[ConversationMediaProvider](../resource/application/ports/out/intangible/conversation/source-processing.ts) 將下載與解析分開，讓用例在送往模型前重讀來源。兩者由[附件 Adapter](../../adapters/out/integrations/conversation-media.server.ts) 轉換供應商結果。

[審核與 Tools](../resource/application/queries/intangible/conversation/read-conversation-projections.ts) 消費 [ReadConversationRows](../resource/application/ports/out/intangible/conversation/read-conversation-rows.ts)。Bootstrap 在原有分頁與來源交易核對主體、政策、資源資格與綁定世代。設定、Webhook 和 Cron 沿用既有 URL，摘要派送前重新核對收件者及來源。[操作入口](../../routes/api/line/group-notifications/route.ts) · [交付](../resource/application/commands/intangible/conversation/deliver-conversation-response.ts)

[模型](model.md) · [操作清冊](../../../docs/development/operations.md)

[來源處理 Port](../resource/application/ports/out/intangible/conversation/source-processing.ts)分別提供有權快照、版次核對後的交易寫入、取檔、解析及受阻診斷。下載前、送往供應商前及寫回前都核對原來源。[來源處理用例](../resource/application/commands/intangible/conversation/process-conversation-sources.ts)

確認與目的域採納使用同一 Firestore 交易。Conversation 提供政策世代、來源種類、來源識別與版本，目的域各自驗證授權及適用規則。Tools 查詢和摘要重新核對來源資格與目的域狀態。Conversation 查詢負責合併目的域狀態及唯讀相容投影。目的端尚無正式資料時保留歷史確認，目的端拒絕或資源已失效時略過該筆。歷史資料在原有確認重送或結案時才採納。[目的域接線](../../bootstrap/operations/line-messaging/conversation-tools.server.ts)

每日摘要接線傳入同一提交交易重讀的事項，由摘要用例核對收件者與版本，再由 Content 依政策時區選取。[提交驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/application/conversation/scheduled-digest.test.ts)

### 群聊摘要

[分批入列](../resource/application/commands/intangible/conversation/enqueue-due-digests.ts)限制每次掃描量。[未結事項](../resource/domain/intangible/daily-digest/digest-items.ts)只依提交時已授權的項目、時段及政策時區篩選。Content 保管原文、訂閱及游標，Bootstrap 在同一交易建立派送工作並推進游標。[時區驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/daily-digest/digest-items.test.ts)

### 知識條目

[Resource.Information 知識契約](../resource/ports.md#知識條目)。
