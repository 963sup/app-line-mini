# Repository 操作、契約與驗收

操作以當前來源庫及 actor 查權，公開標題、具名摘要與完整來源各依自己的查詢。建立意圖的收據、修改的版本檢查、事件的訂閱確認有不同用途。回應遺失按該用例的識別與來源對帳；禁止盲目用新 requestId 重建。相關的[Issue 證據](tests/integration/issue/manage-issue-evidence.test.ts)、[Label](tests/integration/label/manage-labels.test.ts)及[Pulse](tests/integration/pulse/read-pulse.test.ts)另有交易驗收。

| 能力與用例          | 操作者、資源、授權及狀態效果                                                                                         | 模型／用例、入口或 Port                                                                                                                                            | Adapter／組裝與驗收                                                                                                                                   |
| ------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 容器、可見性與移轉  | 操作者同時管理來源與目的 Owner，交易重驗歸屬與版本。移轉保留資源身分，撤銷舊授權。                                   | [transfer-repository](application/commands/repository/transfer-repository.ts) · [契約](contracts/operations/repository/transfer-repository.contract.ts)            | [接線](../../bootstrap/dependencies/repository/firestore/repository.server.ts) · [驗收](tests/integration/repository/transfer-repository.test.ts)     |
| 庫授權              | 管理者按版本調整庫的直接或團隊授權，inspect 可讀範圍須與異動授權一致。                                               | [授權政策用例](application/commands/access/access-policy.ts) · [契約](contracts/operations/access/manage-access.input.ts)                                          | [接線](../../bootstrap/dependencies/repository/firestore/access.server.ts) · [驗收](../../../tests/integration/repository-named-access.test.ts)       |
| Issue、留言與事件   | 具來源資格者依庫內編號操作；建立／留言依 requestId，狀態命令依 expectedVersion，只有已成立的指派或關閉觸發相應訂閱。 | [manage-issue](application/commands/issue/manage-issue.ts) · [契約](application/ports/out/issue/manage-issue.ts)                                                   | [接線](../../bootstrap/dependencies/repository/firestore/issue.server.ts) · [驗收](../../../tests/integration/issue-achievement.test.ts)              |
| 工作依賴與證據      | 管理者檢查關係兩端及圖中循環，證據須定位有效同庫 File Revision，連結不複製內容。                                     | [manage-issue-relations](application/commands/issue-relation-graph/manage-issue-relations.ts) · [契約](contracts/operations/issue/manage-issue-relations.input.ts) | [接線](../../bootstrap/dependencies/repository/firestore/relations.server.ts) · [驗收](tests/integration/issue/manage-issue-relations.test.ts)        |
| 分類與期限          | 具權限的庫管理者維護庫內標籤與里程碑。指派前查目標歸屬；過期版本不得覆寫。                                           | [manage-milestones](application/commands/milestone/manage-milestones.ts) · [契約](contracts/operations/milestone/manage-milestones.input.ts)                       | [接線](../../bootstrap/dependencies/repository/firestore/classifications.server.ts) · [驗收](tests/integration/milestone/manage-milestones.test.ts)   |
| 討論與答案          | 有來源資格者在指定分類發文／回覆；採納必須是該討論可用的答案。轉 Issue 時重送只對應一次建立。                        | [manage-discussions](application/commands/discussion/manage-discussions.ts) · [契約](contracts/operations/discussion/manage-discussions.input.ts)                  | [接線](../../bootstrap/dependencies/repository/firestore/discussions.server.ts) · [驗收](tests/integration/discussion/manage-discussions.test.ts)     |
| Wiki 修訂與重新命名 | 管理者對授權庫中的穩定頁面提交內容或名稱，過期修訂須重讀。                                                           | [revise-wiki](application/commands/wiki/revise-wiki.ts) · [契約](contracts/operations/wiki/revise-wiki.contract.ts)                                                | [接線](../../bootstrap/dependencies/repository/firestore/wiki.server.ts) · [驗收](tests/integration/wiki/revise-wiki.test.ts)                         |
| 星標及私人清單      | 登入者設定本人與可讀庫的唯一關係；相同意圖重送後星數維持一致。                                                       | [set-star](application/commands/star/set-star.ts) · [契約](application/ports/out/star/set-star.ts)                                                                 | [接線](../../bootstrap/dependencies/repository/firestore/stars.server.ts) · [驗收](tests/integration/star/set-star.test.ts)                           |
| 活動與物理圍籬      | 有權組織成員為本人簽到簽退。全域 User 指標、場次、收據與事件一起提交；撤權後限制紀錄與座標讀取。                     | [check-out](domain/activity/check-out.ts) · [契約](contracts/activity.ts)                                                                                          | [接線](../../infrastructure/persistence/repository/firestore/activity.server.ts) · [驗收](../../../tests/integration/activity.test.ts)                |
| 活動洞察與貢獻      | 觀看者按當下庫讀權及期間取得來源統計；缺少來源建立資料的 Issue 不納入個人貢獻。                                      | [period](domain/contribution/period.ts) · [契約](../../routes/functions/repository/contribution/read-contributions.functions.ts)                                   | [接線](../../bootstrap/dependencies/repository/firestore/contributions.server.ts) · [驗收](tests/integration/contribution/read-contributions.test.ts) |
| Actions、Run 與用量 | 讀者查當前可見庫及 Workflow 目錄，只公開符合範圍的 Run 與七天統計；查詢無狀態寫入。                                  | [read-action-runs](application/queries/actions/read-action-runs.ts) · [契約](contracts/operations/actions/read-actions-usage.contract.ts)                          | [接線](../../bootstrap/dependencies/repository/firestore/action-run.server.ts) · [驗收](../../../tests/integration/actions-usage.test.ts)             |

## 資源與具名能力

本表按現行 Operation ID 的 resource 段分組，而非新增根集合或 CRUD。來源權威依 [模型](model.md)；完整 action、輸入輸出及 HTTP/RPC 入口以[現有 Operation 清冊](../../../docs/development/operations.md)為準。個別資源可共用一個提交邊界，但其身分、版本與來源政策不互換。

| Resource／Operation resource 段（既有）                                                        | Capability／事實權威                                                                                                                                                                                             |
| ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| repository、readPublicRepositorySummary、people                                                | Repository 容器、摘要、名稱、設定、可見性與所有權；people 為來源關係的授權查詢。                                                                                                                                 |
| accessPolicy、basePermission、directAccess、directRole、teamGrant                              | Repository 直接授權、團隊授權與 Account 的組織基礎權限事實；IAM 決定有效資格。                                                                                                                                   |
| issue、issueComment、issueCommentReaction、issueEvidence、subIssue、issueDependency            | Repository 工作、留言、反應、固定證據引用及具名工作關係；Content 持有被引用版次。                                                                                                                                |
| discussion、discussionCategory、discussionAnswer、discussionComment、discussionCommentReaction | Repository 討論、分類、回覆、採納關係與反應。                                                                                                                                                                    |
| label、labelAssignment、milestone、milestoneAssignment、wiki                                   | Repository 分類、期限、指派與 Wiki 內容修訂；各自版本及有效關係。                                                                                                                                                |
| activity                                                                                       | Repository 組織簽到簽退紀錄與 User 全域唯一配對指標；地點／圍籬為值。未配對紀錄不阻止封存與移轉，歷史歸屬保持不變。                                                                                              |
| versionControl、versionContent、branch、commit、tag、fork、pullRequest                         | Repository 版本化資料、不可變提交、具名指標、衍生譜系、提案與審查；Push、Merge 是具名轉移。                                                                                                                      |
| workflow、actionRun、read-actions-usage                                                        | Repository 庫內流程及 Run，投遞嘗試為執行事實；用量是查詢。                                                                                                                                                      |
| star、starList                                                                                 | Repository 收藏關係及私人分類；非來源授權。                                                                                                                                                                      |
| pulse、contribution、community、dependency、traffic                                            | 來源事件、工作關係、版本及日內觀測所形成的查詢；Traffic 的觀測命令保存觀測事實，不賦予讀權。                                                                                                                     |
| 跨域資源                                                                                       | Content File／Announcement、Project Item／Link、Contract、Notification Watch、Interaction LINE Binding、Finance、Schedule、Knowledge、Automation 均由其來源 Context 維護；容器授權與具名協作不移轉其事實所有權。 |

有 required subject 的討論、分類、Wiki 及 Issue 證據入口共用[來源作用域接線](../../bootstrap/operations/repository/access.server.ts)，由可信 Actor 解析庫 ID、Owner、資格版本及歸屬世代；具名用例仍決定動作，Adapter 在來源交易重驗。Issue 證據以同一觀測世代寫入，避免移轉後又回到原 Owner 時接受舊意圖。[驗收](tests/integration/issue/manage-issue-evidence.test.ts)

Issue detail 依當前 Owner、Repository ID 及庫內編號在來源讀取交易定位；證據及關係按該 Issue ID 縮小查詢，不再把完整 Issue 清單傳至 Bootstrap 過濾。清單投影、歷史、跨庫關係及來源讀權維持原契約。[交易驗收](../../../tests/integration/repository-lifecycle.test.ts) · [正式入口](../../../tests/e2e/repository-issues.spec.ts)

## 對應的讀取與修改入口

- 工作與討論各自重查來源權限。可從[列 Issue](application/queries/issue/list-issues.ts)、[列討論](application/queries/discussion/read-discussions.ts)回查來源模型與關聯；[Issue 清單驗收](tests/application/issue/list-issues.test.ts)涵蓋授權拒絕。
- [維護 Label](application/commands/label/manage-labels.ts)、[讀 Label](application/queries/label/read-labels.ts)與[讀 Milestone](application/queries/milestone/read-milestones.ts)沿用庫內分類 Adapter。標籤可同時多選，里程碑採單一指派。
- [Wiki 改名](application/commands/wiki/rename-wiki.ts)與[Wiki 讀取](application/queries/wiki/read-wiki.ts)分別處理路徑和內容；[改名驗收](tests/integration/wiki/rename-wiki.test.ts)涵蓋名稱衝突及舊定位。[星標查詢](application/queries/star/read-stars.ts)依觀看者讀權過濾，各人的清單名稱只對本人顯示。

[模型與一致性邊界](model.md) · [對外操作清冊](../../../docs/development/operations.md)

**Issue 關係模組的拆分驗收。** 保留既有 `manage-issue-relations` 入口；測跨庫改掛時舊父項、新父項與子項的權限，兩筆同時掛接只能形成一個父項。失敗後重讀圖與來源 Issue，不能留下半次改掛。測試應走現行寫入 Port，保留按關係種類競爭的交易。[整合案例](tests/integration/issue/manage-issue-relations.test.ts)

**模組接線。** [關係圖寫入 Port](application/ports/out/issue-relation-graph/manage-issue-relations.ts)接收端點及關係意圖。[圖規則](domain/issue-relation-graph/relations.ts)檢查同類邊；[交易組裝](../../bootstrap/dependencies/repository/firestore/relations.server.ts)提供兩端事實、當前授權及版本。對外 Operation 仍以既有 Issue 路徑接入。

[來源協作契約](../../bootstrap/operations/repository/collaboration.server.ts)提供具授權 Repository 快照、固定 File Revision、來源 Issue 結果及建立能力。渠道範圍查詢提供來源事實，由各消費者決定相應資格。

角色欄位依 [IAM 角色契約](../iam/contracts/index.ts) 驗證。Repository 的[角色接點](contracts/repository-role.ts)供授權輸入與寫入 Port 共用，角色指派與庫版本仍由 Repository 提交。

來源查詢與授權由 Bootstrap 在綁定交易中組裝。 [群組綁定契約](../../../docs/design/line-group-interaction.md)

地址與描述更新經 [Repository 用例](application/commands/repository/update-repository-metadata.ts) 判定。請求指定的 Owner 必須與來源一致，操作者須具 Maintain 資格。封存或交易條件失效回傳衝突。新設定表單固定 governanceVersion；寫入交易核對 expectedVersion 與當前權限。既有未帶版本客戶端維持相容。[Bootstrap 接線](../../bootstrap/operations/repository/repository/manage-repository.server.ts) · [驗收](../../../tests/integration/repository-named-access.test.ts)

## 資料版本控制

新建 Repository 與唯一預設 main 原子成立，Branch 讀取回傳 null HEAD，Commit 清單回傳空集合；未知 Branch 或單筆 Commit 仍回查無資料。首次 Push 及顯式初始化重驗原分支與資格，保留分支建立事實；不推測舊容器歷史。[建立與首次提交驗收](tests/integration/version-control/version-control.test.ts)。

[具名命令](contracts/operations/version-control/manage-version-control.contract.ts)包括初始化、分支生命週期與保護、Push、Tag、Fork 與同步、PR 建立／更新／審查／留言／關閉／重開／更新來源與合併、Topics／Properties／Template；[讀取契約](contracts/operations/version-control/read-version-control.contract.ts)提供同一有界、授權後的版本工作區。各操作經[應用用例](application/commands/version-control/manage-version-control.ts)或[查詢](application/queries/version-control/read-version-control.ts)組合純 Domain，沿[交易 Port](application/ports/out/version-control/store.ts)與[原生 Firestore Adapter](../../bootstrap/dependencies/repository/firestore/version-control.server.ts)共用庫授權、名稱保留及一致性交易。[交易驗收](tests/integration/version-control/version-control.test.ts) · [正式頁面驗收](../../../tests/e2e/repository-versions.spec.ts)。

[公開 Workflow](application/commands/actions/manual-workflow.ts) 以 [交易 Port](application/ports/out/actions/manual-workflow.ts) 與 [持久化接線](../../bootstrap/dependencies/repository/firestore/manual-workflow.server.ts) 原子保存真實 Run、Attempt、收據及排隊；REST 與驗收見 [API 清冊](../../routes/api/README.md) 與 [交易驗收](tests/integration/actions/manual-workflow.test.ts)。

[編輯 Issue](application/commands/issue/edit-issue.ts) 與 [消費方 Port](application/ports/out/issue/edit-issue.ts) 使用共享 UnitOfWork；PATCH 接受 expectedContentRevision、title、body，獨立於 lifecycle 命令。來源授權、歷史、事件、待投遞原子提交。 [整合驗收](../../../tests/integration/issue-edit-notification.test.ts)
