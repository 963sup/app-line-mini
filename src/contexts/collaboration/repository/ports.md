# Repository 操作、契約與驗收

## 邊界決策與拒絕語意

| 操作語意 | 所需依據                   | 成立結果       | 拒絕或重送             |
| -------- | -------------------------- | -------------- | ---------------------- |
| 修改工作 | 操作者、來源與預期版次     | 接受後的新版本 | 過期或無權不得寫入     |
| 採納公告 | 管理者、證據版本、來源資格 | 獨立公告       | 撤回的證據不得重新採納 |
| 查詢活動 | 讀者與來源作用域           | 可見活動及計數 | 移轉後重新檢查歸屬     |

表內為契約語意索引。下列具名操作保留發布識別、方向和相容格式。外部依賴由[章程](CONTEXT.md)指定來源。驗收以來源重讀、授權失效與重送後效果為準。

## 操作追溯與驗收

[Content 操作與 Port](#content-操作與-port)

- repository.issue.create → 附 sourceBlock？；附 sourceBlock？ （有）→ 僅限具有分類權限者；僅限具有分類權限者 → 以 branch、commitId、documentId、blockId 定位。
- 以 branch、commitId、documentId、blockId 定位 （首次建立且來源過期或空白）→ 拒絕；以 branch、commitId、documentId、blockId 定位 （來源納入建立意圖）→ 首次建立與標籤指派同一交易；repository.issue.create （重送）→ 不重新取得標籤。
- 附 sourceBlock？ （無）→ 一般建立意圖。

操作以當前來源庫及 actor 查權，公開標題、具名摘要與完整來源各依自己的查詢。建立意圖的收據、修改的版本檢查、事件的訂閱確認有不同用途。回應遺失按該用例的識別與來源對帳；禁止盲目用新 requestId 重建。相關的[Issue 證據 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-evidence.test.ts)、[Label (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/label/manage-labels.test.ts)及[Pulse (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/pulse/read-pulse.test.ts)另有交易驗收。

| 能力與用例          | 操作者、資源、授權及狀態效果                                                                                               | 模型／用例、入口或 Port                                                                                                                                                                        | Adapter／組裝與驗收                                                                                                                                                                                                                                                           |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 群組簽到簽退        | 重驗組織、歸屬世代及活動權限，依事件去重。                                                                                 | [群組打卡](../../operations/application/workforce-group-check-in.command.ts) · [授權](../../operations/application/workforce-authorize-bound-check-in.query.ts) | [接線](../../../bootstrap/operations/line-messaging/line-messaging-line-group-interaction.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-interaction.test.ts)                                 |
| 容器、可見性與移轉  | 操作者同時管理來源與目的 Owner，交易重驗歸屬與版本。移轉保留資源身分，撤銷舊授權。                                         | [transfer-repository](../application/repository-transfer-repository.command.ts) · [契約](../contracts/repository-transfer-repository.contract.ts)                                        | [接線](../../../bootstrap/dependencies/repository/firestore/repository-main.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/repository/transfer-repository.test.ts)     |
| 庫授權              | 管理者按版本調整直接或團隊授權，inspect 與異動範圍一致。IAM 核銷沿用邀請人與來源版本，未指定角色時只授予摘要讀權。         | [授權政策用例](../application/repository-access-policy.command.ts) · [契約](../contracts/repository-manage-access-input.schema.ts)                                                                      | [接線](../../../bootstrap/dependencies/repository/firestore/repository-access.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-named-access.test.ts)                                        |
| Issue、留言與事件   | 具來源資格者依庫內編號操作；建立／留言依 requestId，狀態命令依 expectedVersion，只有已成立的指派或關閉觸發相應訂閱。       | [manage-issue](../application/repository-manage-issue.command.ts) · [契約](../application/repository-manage-issue.out-port.ts)                                                                               | [接線](../../../bootstrap/dependencies/repository/firestore/repository-issue.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/issue-achievement.test.ts)                                               |
| 工作依賴與證據      | 管理者檢查關係兩端及圖中循環，證據須定位有效同庫 File Revision，連結不複製內容。                                           | [manage-issue-relations](../application/repository-manage-issue-relations.command.ts) · [契約](../contracts/repository-manage-issue-relations-input.schema.ts)                             | [接線](../../../bootstrap/dependencies/repository/firestore/repository-relations.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-relations.test.ts)        |
| 分類與期限          | 具權限的庫管理者維護庫內標籤與里程碑。指派前查目標歸屬；過期版本不得覆寫。                                                 | [manage-milestones](../application/repository-manage-milestones.command.ts) · [契約](../contracts/repository-manage-milestones-input.schema.ts)                                                   | [接線](../../../bootstrap/dependencies/repository/firestore/repository-classifications.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/milestone/manage-milestones.test.ts)   |
| 討論與答案          | 有來源資格者在指定分類發文／回覆；採納必須是該討論可用的答案。轉 Issue 時重送只對應一次建立。                              | [manage-discussions](../application/repository-manage-discussions.command.ts) · [契約](../contracts/repository-manage-discussions-input.schema.ts)                                              | [接線](../../../bootstrap/dependencies/repository/firestore/repository-discussions.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/discussion/manage-discussions.test.ts)     |
| Wiki 修訂與重新命名 | 管理者對授權庫中的穩定頁面提交內容或名稱，過期修訂須重讀。                                                                 | [revise-wiki](../application/repository-revise-wiki.command.ts) · [契約](../contracts/repository-wiki-revise-wiki.contract.ts)                                                                            | [接線](../../../bootstrap/dependencies/repository/firestore/repository-wiki.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/wiki/revise-wiki.test.ts)                         |
| 星標及私人清單      | 登入者設定本人與可讀庫的唯一關係；相同意圖重送後星數維持一致。                                                             | [set-star](../application/repository-set-star.command.ts) · [契約](../application/repository-set-star.out-port.ts)                                                                                             | [接線](../../../bootstrap/dependencies/repository/firestore/repository-stars.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/star/set-star.test.ts)                           |
| 活動與物理圍籬      | 個人庫擁有者或有讀權的組織成員為本人簽到簽退。全域 User 指標、場次、收據與事件一起提交；撤權後限制紀錄與座標讀取。         | [check-out](../../operations/domain/workforce-attendance-participation.model.ts) · [契約](../../operations/contracts/workforce-activity.schema.ts)                                                          | [接線](../../../infrastructure/persistence/repository/firestore/repository-activity.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts)                                                 |
| 活動洞察與貢獻      | 觀看者按當下庫讀權及期間取得來源統計；缺少來源建立資料的 Issue 不納入個人貢獻。                                            | [period](../domain/repository-insights-period.model.ts) · [契約](../../../routes/functions/repository/contribution/read-contributions.functions.ts)                                                                | [接線](../../../bootstrap/dependencies/repository/firestore/repository-contributions.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/contribution/read-contributions.test.ts) |
| Actions、Run 與用量 | 讀者查當前可見庫及 Workflow 目錄，用例傳入公開 Workflow 清單與七天區間，Adapter 在同一讀取交易驗權與計數；查詢無狀態寫入。 | [read-action-runs](../application/repository-read-action-runs.query.ts) · [契約](../contracts/repository-actions-read-actions-usage.contract.ts)                                                      | [接線](../../../bootstrap/dependencies/repository/firestore/repository-action-run.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/actions-usage.test.ts)                                              |

## 資源與具名能力

本表按現行 Operation ID 的 resource 段分組，而非新增根集合或 CRUD。來源權威依 [模型](model.md)；完整 action、輸入輸出及 HTTP/RPC 入口以[現有 Operation 清冊](../../../../docs/development/operations.md)為準。個別資源可共用一個提交邊界，但其身分、版本與來源政策不互換。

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
| Content、Watch                                                                                 | 本域維護 Announcement 與 Watch。Conversation 由 Channel 維護。                                                                                                |
| 跨域資源                                                                                       | Resource.Information 維護 File 與知識條目，Resource.Financial 維護財務事實。Project 持有 Item／Link，IAM 持有群組綁定。容器授權與具名協作不移轉其事實所有權。 |

有 required subject 的討論、分類、Wiki 及 Issue 證據入口共用[來源作用域接線](../../../bootstrap/operations/repository/repository-access.server.ts)，由可信 Actor 解析庫 ID、Owner、資格版本及歸屬世代；具名用例仍決定動作，Adapter 在來源交易重驗。Issue 證據以同一觀測世代寫入，避免移轉後又回到原 Owner 時接受舊意圖。[驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-evidence.test.ts)

[本人通知](../application/repository-private-activity.handler.ts)先驗證事件與私訊意圖，派送前以同一份快照重查來源、原收件人及同意時間，再檢查有效帳號及 Bot。[預約](../application/repository-appointment.command.ts)使用同次 Scope 呼叫 Project。明確拒絕寫入終態，未知結果回滾並保留待處理紀錄。

Issue detail 依當前 Owner、Repository ID 及庫內編號在來源讀取交易定位；證據及關係按該 Issue ID 縮小查詢，不再把完整 Issue 清單傳至 Bootstrap 過濾。清單投影、歷史、跨庫關係及來源讀權維持原契約。[交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-lifecycle.test.ts) · [正式入口 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-issues.spec.ts)

## 對應的讀取與修改入口

- 工作與討論各自重查來源權限。可從[列 Issue](../application/repository-list-issues.query.ts)、[列討論](../application/repository-read-discussions.query.ts)回查來源模型與關聯；[清單用例驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/application/issue/list-issues.test.ts)核對來源範圍與管理旗標。[純投影驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/issue/select-issue-view.test.ts)核對參與者、計數與排序。
- [維護 Label](../application/repository-manage-labels.command.ts)、[讀 Label](../application/repository-read-labels.query.ts)與[讀 Milestone](../application/repository-read-milestones.query.ts)沿用庫內分類 Adapter。標籤可同時多選，里程碑採單一指派。
- [Wiki 改名](../application/repository-rename-wiki.command.ts)與[Wiki 讀取](../application/repository-read-wiki.query.ts)分別處理路徑和內容；[改名驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/wiki/rename-wiki.test.ts)涵蓋名稱衝突及舊定位。[星標查詢](../application/repository-read-stars.query.ts)依觀看者讀權過濾，各人的清單名稱只對本人顯示。

[模型與一致性邊界](model.md) · [對外操作清冊](../../../../docs/development/operations.md)

**Issue 關係模組的拆分驗收。** 保留既有 `manage-issue-relations` 入口；測跨庫改掛時舊父項、新父項與子項的權限，兩筆同時掛接只能形成一個父項。失敗後重讀圖與來源 Issue，不能留下半次改掛。測試應走現行寫入 Port，保留按關係種類競爭的交易。[整合案例 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/issue/manage-issue-relations.test.ts)

**模組接線。** [關係圖寫入 Port](../application/repository-manage-issue-relations.out-port.ts)接收端點及關係意圖。[圖規則](../domain/repository-issue-relation-graph-issue-relations.model.ts)由 [Repository 持久化契約](../contracts/repository-persistence.api.ts) 匯出。[交易組裝](../../../bootstrap/dependencies/repository/firestore/repository-relations.server.ts) 接入[寫入端](../../../infrastructure/persistence/repository/firestore/repository-relations.server.ts)，在同次交易重驗端點資格、讀取同種邊並提交圖版本。對外 Operation 仍以既有 Issue 路徑接入。

[來源協作契約](../../../bootstrap/operations/repository/repository-collaboration.server.ts)提供具授權 Repository 快照、固定 File Revision、來源 Issue 結果及建立能力。渠道範圍查詢提供來源事實，由各消費者決定相應資格。

討論、標籤、里程碑、Wiki 與 Issue 證據共用[庫範圍查詢](../application/repository-read-operation-scope.query.ts)。身分不符即拒絕，沒有讀權與不存在同樣回傳 `not-found`。成功後才綁定讀寫能力，交易仍須重驗角色與歸屬世代。Issue 連結與解除證據都在該次交易由 [Resource.Information](../../operations/application/resource-resolve-reference.query.ts)核對固定版次、檔案與庫。

角色欄位依 [IAM 角色契約](../../governance/contracts/iam-public.api.ts) 驗證。Repository 的[角色接點](../contracts/repository-role.schema.ts)供授權輸入與寫入 Port 共用，[直接角色規則](../domain/repository-grants.policy.ts)以 permitsDirectRole 經 [Application 契約](../contracts/repository-application.api.ts)提供 IAM。個人庫只接受 write，組織庫接受已驗證的角色。Repository 在核銷交易重驗來源資格與版本並提交指派。

來源查詢與授權由 Bootstrap 在綁定交易中組裝。 [群組綁定契約](../../../../docs/design/line/group/interaction.md)

[管理命令](../application/repository-manage-repository.command.ts)依[消費端能力](../application/repository-manage-repository.out-port.ts)驗證操作目標、取得 IAM 的當前寫入資格及版本。更名、封存、解除封存與刪除要求 Owner。刪庫遇保留的檔案、公告或財務事實即停止。在同一交易嘗試讀完全部依賴後，才解除專案連結與訂閱。[目錄](../application/repository-list-repositories.query.ts)在帳戶入口不可用時仍查單庫直接授權，不得據此建立新庫。

地址與描述更新經 [Repository 用例](../application/repository-update-repository-metadata.command.ts) 判定。請求指定的 Owner 必須與來源一致，操作者須具 Maintain 資格。封存或交易條件失效回傳衝突。新設定表單固定 governanceVersion；寫入交易核對 expectedVersion 與當前權限。既有未帶版本客戶端維持相容。[Bootstrap 接線](../../../bootstrap/operations/repository/repository/repository-manage-repository.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-named-access.test.ts)

## 資料版本控制

[Create Repository](../application/repository-create-repository.command.ts) 經 [RepositoryCreationPort](../application/repository-create-repository.out-port.ts) 接收完整領域建立計畫，普通庫、Fork、Template 共用容器、名稱及版本狀態原子儲存入口。新建 Repository 與唯一預設 main 原子成立，Branch 讀取回傳 null HEAD，Commit 清單回傳空集合；未知 Branch 或單筆 Commit 仍回查無資料。所有 Push 及顯式初始化透過同一 [Domain Commit Transition](../domain/repository-version-state.model.ts) 重驗原分支與資格，保留分支建立事實；不推測舊容器歷史。[建立、首次提交與版本交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/version-control/version-control.test.ts)。

[具名命令](../contracts/repository-version-control-manage-version-control.contract.ts)包括初始化、分支生命週期與保護、Push、Tag、Fork 與同步、PR 建立／更新／審查／留言／關閉／重開／更新來源與合併、Topics／Properties／Template；[讀取契約](../contracts/repository-version-control-read-version-control.contract.ts)提供同一有界、授權後的版本工作區。各操作經[應用用例](../application/repository-manage-version-control.command.ts)或[查詢](../application/repository-read-version-control.query.ts)組合純 Domain，沿[交易 Port](../application/repository-store.out-port.ts)與[原生 Firestore Adapter](../../../bootstrap/dependencies/repository/firestore/repository-version-control.server.ts)共用庫授權、名稱保留及一致性交易。[正式頁面驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-versions.spec.ts)。

[公開 Workflow](../application/repository-manual-workflow.command.ts) 以 [交易 Port](../application/repository-manual-workflow.out-port.ts) 與 [持久化接線](../../../bootstrap/dependencies/repository/firestore/repository-manual-workflow.server.ts) 原子保存真實 Run、Attempt、收據及排隊；REST 與驗收見 [API 清冊](../../../routes/api/README.md) 與 [交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/actions/manual-workflow.test.ts)。

[編輯 Issue](../application/repository-edit-issue.command.ts) 與 [消費方 Port](../application/repository-edit-issue.out-port.ts) 使用共享 UnitOfWork；PATCH 接受 expectedContentRevision、title、body，獨立於 lifecycle 命令。來源授權、歷史、事件、待投遞原子提交。 [整合驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/issue-edit-notification.test.ts)

## 跨庫後續工作

[契約](../contracts/repository-issue-follow-up.contract.ts)保留 `POST /api/automation/follow-ups`、`automation.followUp.read`、`automation.followUp.run` 和既有回應。由[組裝入口](../../../bootstrap/operations/repository/issue/repository-follow-up.server.ts)以同一 TransactionScope 串接 Account／IAM、兩端讀取、[用例](../application/repository-run-follow-up.command.ts)、目的 Issue 編號與建立、[收據 Port](../application/repository-follow-up-store.out-port.ts)及[持久化](../../../infrastructure/persistence/repository/firestore/repository-follow-up.server.ts)。[並行、歷史 HTTP 重讀及撤權驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)

簽退與 `finance-checkout` 待投遞工作共同提交。已有企業歸附的新簽退在 [CheckInOutEvent](../../operations/contracts/workforce-activity.schema.ts) 固定簽到及簽退時間、庫世代與企業歸附世代。事件不含位置或給付決定。MINI App 和 LINE 共用來源，歷史事件不補送。[訂閱](../../../bootstrap/events/bootstrap-repository-event-bus.server.ts)

## 協作通知與群組派送

[收件匣查詢](../application/repository-read-inbox.query.ts)按讀者逐頁解析可見來源。設定命令提交所選欄位的目標值；取消／重新訂閱之間的舊事件不能重新開啟 Thread。來源刪除時以同一 TransactionScope 交給 Repository 收件匣清理，提交失敗時一起回滾。[清理驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/resource-lifecycle.test.ts)

Inbox、未讀篩選與 Dashboard 使用同一讀取操作。讀取、計數及狀態異動都先以通知串的庫識別做候選查核，再由 Repository 核對來源資源實際歸屬與當前讀權。Dashboard 未讀數採用已授權的第一頁，只有存在續頁時才顯示下限。

| 能力與用例       | 操作者、資源、授權及狀態效果                                                                                            | 模型／用例、入口或 Port                                                                                                                                                                                                      | Adapter／組裝與驗收                                                                                                                                                                                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 個人收件匣與狀態 | 登入收件者依 Thread ID 查閱／設定 read、saved、done、subscribed，批次操作逐筆驗當前資格。來源移除後計數及明細一起失效。 | [set-notice-state](../../communication/application/notification-set-notice-state.command.ts) · [契約](../../communication/contracts/notification-inbox-set-notice-state.contract.ts)                       | [接線](../../../bootstrap/dependencies/repository/firestore/repository-inbox.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/notification-inbox.test.ts)             |
| 更新指派通知     | 消費者依指派內容、收件者及當下讀權更新個人 Thread。重送不得重設已讀或重開舊版。                                         | [用例](../application/repository-receive-issue-assignment.handler.ts) · [Port](../../communication/application/notification-issue-assignment.out-port.ts)                                                              | [接線](../../../bootstrap/operations/repository/repository-receive-issue-assignment.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/notification-inbox.test.ts)      |
| 庫訂閱           | 有當前讀權的收件者只可讀寫自己的訂閱。重送開啟沿用 since，撤銷後重新查詢。                                              | [repository-subscription](../../../bootstrap/operations/repository/subscription/repository-subscription.server.ts) · [契約](../../communication/contracts/notification-subscription-set-subscription.contract.ts) | [接線](../../../bootstrap/dependencies/repository/firestore/repository-subscription.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/subscription.test.ts) |
| 派送群組通知     | 系統消費 IssueClosed。公開、未封存的組織庫還須有有效綁定、能力及在席；排入與派送各查一次。                              | [line-group-issue-closed](../application/repository-line-group-issue-closed.handler.ts) · [契約](../application/repository-group-notification-sources.out-port.ts)                                                             | [接線](../../../bootstrap/operations/repository/repository-line-group-delivery.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-notifications.test.ts)     |

[模型與一致性邊界](model.md) · [對外操作清冊](../../../../docs/development/operations.md)

**派送政策驗收。** 在工作排入後、傳送前停用群組能力或換綁 Repository，舊工作應停止。個人同一來源 Issue 的 Thread 和 Watch 可按各自生命週期重讀。

[清理用例](../../communication/application/notification-prepare-inbox-removal.command.ts)讓帳戶刪除一併移除本人的通知串、訂閱與提醒。刪庫只清理該庫訂閱與提醒。兩者都在來源交易完成讀取後才寫入，舊嘗試的清理回呼失效。[提交與回滾驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/resource-lifecycle.test.ts)

[協作來源查核](../application/repository-read-collaboration-source.query.ts)以同一個 TransactionScope 核對議題、討論或合併請求與所屬庫。刪除帳戶時，[清理計畫](../application/repository-prepare-account-removal.command.ts)先讀齊星號、指派及直接授權，再一併套用。任一版本無法推進便停止清理。

**模組接線。** 收件匣接線先在讀寫交易核對各筆收件者及來源可見性，再使用 Thread 規則計算旗標 Patch。技術 Adapter 維持現有資料格式。

群組 Issue 關閉事件的入列與重送資格由 Repository 群組派送接線管理。Account 提供綁定定位、歸屬世代、啟用狀態及能力時點。確認在席使用群組識別與捕捉時間。Repository 提供關閉及當前公開、封存狀態。

[Issue 新提及](../application/repository-receive-issue-mention.handler.ts) 透過 [Port](../../communication/application/notification-issue-mention.out-port.ts) 重查每位接收者來源讀權，批次先讀後寫；Thread 效果與消費確認同筆提交。 [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/issue-edit-notification.test.ts)

[Discussion 提交](../application/repository-manage-discussions.command.ts)與交易內的資格查核使用[同一角色規則](../domain/repository-discussion.model.ts)。Issue 與 Discussion 分別核對來源歸屬，Discussion 另排除已撤回的公告。兩者共用[留言參與者分頁](../../../infrastructure/persistence/repository/firestore/repository-comment-participants.server.ts)。只取事件發生時已存在且協作版本早於事件的留言，缺少版本的舊留言以時間判定。游標依掃描的最後一筆推進，即使整頁沒有符合的作者也要接續。

[協作消費](../application/repository-receive-collaboration.handler.ts) 透過 [Port](../../communication/application/notification-collaboration.out-port.ts) 分頁查取來源參與、訂閱及 Watch 候選，核對來源讀權後在同筆交易更新 Thread 與待投遞游標。[Watch 用例](../../communication/application/notification-manage-watch.command.ts) 依政策及原有訂閱關係寫入。[交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-collaboration-notifications.test.ts)

批次開立逐筆使用 `repository.issue.create`。在目前操作者與庫的請求命名範圍內，批次請求鍵固定包含分支、提交、文件與位置。個別開立仍允許同位置有多張不同意圖的 Issue。每次結束重讀結果，尚未確認的原位置可按相同識別重試。

`repository.versionControl.suggestSteps` 使用 [版本讀取 Port](../application/repository-store.out-port.ts) 兩次短交易，交易間由具名推論 Port 只傳送選定列（上限 512 字元）。費用與屬性等非工作列不產生候選。成功回傳分類和至多八個不同摘錄。資格不足、版本失效、服務不可用或結果無效均不寫入。Issue 關係的可選 `closeReason` 為鄰點當次結案原因，null 代表開啟，省略代表未知。

同庫歷史參考重讀版本、標籤與議題。僅在已授權的當前版本及來源提交可核對原模板、文字與副本標籤時提供標題及來源編號。各讀取獨立，建議僅供參考。建立沿用既有提交與授權檢查。專案圖讀取由來源端驗證端點及證據，沿用專案交易與[讀取上限](../project/ports.md)。

## 活動操作追蹤

從 [ActivityInput](../../operations/contracts/workforce-activity.schema.ts) 或 [群組命令](../../operations/application/workforce-group-check-in.command.ts) 追至 [Firestore 交易](../../../infrastructure/persistence/repository/firestore/repository-activity.server.ts)。先核對本人、庫與世代，再核對收據、設定及配對。讀取與寫入分別授權。

以 [Activity 整合案例 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/activity.test.ts) 驗證全域指標與證據，以 [群組案例 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-interaction.test.ts) 驗證延遲及重送。缺少案例時按 [驗收矩陣](README.md#spec) 補測。新增意圖前先定義具名輸入、結果、錯誤、可見性及訂閱者，禁止沿用 Workflow Run 作為活動收據。

## 網址名稱與顯示名稱

一般設定中的網址名稱使用 [Account 位置契約](../../governance/organization/domain/username/README.md#spec-網址與可見性)。既有 Repository `name` 供顯示，業務關聯持續儲存穩定 ID。Issue 關聯接受同站的 ID 路徑、已授權的名稱路徑及同庫編號。解析成功後仍由關聯命令核對兩端權限。LINE 群組通知沿用穩定 ID 連結，避免訊息依賴日後可能變更的名稱。

## Content 操作與 Port

獨立文字公告 （read）→ 具來源完整讀權者可讀已發布公告；獨立文字公告 （publish 或 withdraw）→ 來源庫個人本人或組織直接 Owner。

按範圍讀與寫公告的交易 Store。Bootstrap 注入 Repository 與 IAM 資格。

[HTTP](../../../routes/api/content/announcements/route.ts) · [輸入輸出及 Operation ID](../contracts/repository-announcement-announcement.contract.ts) · [Bootstrap](../../../bootstrap/operations/content/content-announcement.server.ts) · [用例](../application/repository-manage-announcement.command.ts) · [出站 Port](../application/repository-announcement-store.out-port.ts) · [Firestore Adapter](../../../infrastructure/persistence/repository/firestore/repository-announcement.server.ts) · [隔離交易驗證 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/context-activation.test.ts)

直接 Tools 的清單與單筆讀取沿用公告的發布狀態，修訂經同一 Content 用例檢查管理資格、封存與當前版次。撤回後保留記錄，停止披露。

### 公告集合查詢

公告集合查詢 `feed` 接受至多 30 筆明確公告引用，在同一快照依來源完整讀權及歸屬世代讀取個人庫與組織庫。Content 保留首次引用順序並去重；撤回後停止披露。

### Files

[Resource.Information 檔案契約](../../operations/resource/ports.md#files)。

### 群聊與證據

來源規則與驗收見 [Channel](../../communication/channel/ports.md#群聊與證據)。Repository 僅裁決來源資格及公告採納。

### 群聊摘要

來源規則與驗收見 [Channel](../../communication/channel/ports.md#群聊摘要)。Repository 僅裁決來源資格及公告採納。

### 知識條目

[Resource.Information 知識契約](../../operations/resource/ports.md#知識條目)。

## 來源權限與 Issue 參與契約

[權限組合](../contracts/repository-permission.schema.ts)透過 IAM 公開契約取得角色與來源，將同一份庫快照交給來源政策。[持久化契約](../contracts/repository-persistence.api.ts)提供 effectiveRepositoryPermission、canReadRepository 和 listIssueParticipants。舊參數 directReaders 不影響完整讀權。[用戶端契約](../contracts/repository-client.api.ts)提供 isAssignedTo。交易內沿用原讀取快照，不增加獨立查詢或寫入。

**Current · repository** — Keep published IDs stable. Translate external facts at the consuming port and retain transaction scope. [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)
