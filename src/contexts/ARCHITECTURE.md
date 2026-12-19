# 業務邊界 · 目標架構

從要保護的業務事實決定歸屬，再依同一次提交必須成立的條件劃定聚合。模組是閱讀及修改的單位。一個模組可以包含多個聚合，純查詢也可以沒有寫入根。業務語意與跨域交接以 [Domain Map](domain-map.md#domain-module-map) 和各域模型為準。

## 目標目錄

```text
src/contexts/
├── iam/          身分、名冊、關係判定與有效資格
├── project/      專案規劃、收錄與獨立工作清單
├── repository/   儲存庫、協作資源、來源授權與資料版本
└── resource/     五類營運資源的可用性、承諾、使用與證據
```

## 單一 Context 的內部結構

```text
<context>/
├── domain/
│   └── <業務模組>/       依語意放置實體、值、政策與狀態轉移
├── application/
│   ├── commands/         具名寫入與交易協調
│   ├── queries/          依當前資格讀取及投影
│   ├── services/         多個用例共用的應用協作
│   ├── event-handlers/   可延後、可重送的消費
│   └── ports/
│       ├── in/           具名意圖
│       └── out/          消費端需要的儲存及外部能力
└── contracts/
    └── operations/       對外操作的輸入與結果
```

只建立有消費者的目錄。以下逐域列出完整 Domain TypeScript 檔案樹，省略治理文件、說明文件與純設計目錄。檔名反映業務詞彙。共用同一識別、版本與轉移條件的規則放在一起。只有新增獨立生命週期或需要集中維護的規則時才拆分。

## 依賴邊界

Domain 只引用本域 Domain 與獲准的 Core 協定。Application 在執行及提交時確認來源資格、版本與重送條件。跨 Context 依 [引用清冊](context-mapping.json) 使用來源公開契約。同步共同提交保留各自的決策權。事件只承接可延後的效果。

## 歸屬範例

查詢儲存庫列表時，來源用例決定可見集合與計數。查詢 Issue 時，Repository 提供已授權的事實，[用戶端契約](repository/contracts/client.ts) 接入 IAM 的指派判定。[檢視規則](repository/domain/issue/select-issue-view.ts) 只在可見集合中計數與篩選。被指派、參加討論或出現在索引中都不會授予讀權。

## IAM

[身分與治理模型](iam/model.md) 將帳戶寫入、關係判定與操作准入分開。

| 模組                                          | 一致性與責任                                                                                                            |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| user、identity、username、profile             | 自然人識別延續。登入綁定、可變名稱與公開資料各有生效條件，名稱不可取代穩定 ID。                                         |
| enterprise、organization、ownership、team     | 每個治理帳戶以自身版本保護名冊、有效 Owner 與 Team。Team 是帳戶內實體，重建後須區分世代。組織歸附及團隊連結須核對兩端。 |
| relationship                                  | 集中十類關係的純判定。Team 變更消費父子政策。邀請核銷由來源交易連同授權一起提交。                                       |
| follow、gist、sponsors、achievement、reminder | 追蹤、個人內容、刊登、成就及提醒依各自的身分與來源判定。首次成就只消費已提交的 Issue 事實。                             |

```text
src/contexts/iam/domain/
├── achievement/
│   └── issue-achievement.ts
├── enterprise/
│   ├── effective-membership.ts
│   ├── enterprise.ts
│   └── verification.ts
├── follow/
│   └── follow.ts
├── gist/
│   └── gist.ts
├── identity/
│   ├── group-evidence.ts
│   └── line-binding.ts
├── organization/
│   └── organization.ts
├── ownership/
│   ├── active-line-capability.ts
│   ├── capabilities.ts
│   ├── governed-account.ts
│   └── resource-group.ts
├── profile/
│   ├── interface-locale.ts
│   └── status.ts
├── relationship/
│   ├── access-account-entry.ts
│   ├── access-account.ts
│   ├── access-owner.ts
│   ├── access-team-entry.ts
│   ├── affiliation.ts
│   ├── assignment.ts
│   ├── collaboration.ts
│   ├── governance-namespace.ts
│   ├── hierarchy.ts
│   ├── invitation.ts
│   ├── issue-hierarchy.ts
│   ├── membership.ts
│   ├── ownership.ts
│   ├── permission.ts
│   ├── repository-links.ts
│   └── role.ts
├── reminder/
│   └── source-reminder.ts
├── sponsors/
│   └── sponsor-page.ts
├── team/
│   └── team.ts
├── user/
│   └── user.ts
└── username/
    ├── address.ts
    └── username.ts
```

## Project

[規劃模型](project/model.md) 區分容器、規劃狀態與被引用的工作。六個模組各有明確消費者。

| 模組                                      | 一致性與責任                                                                                                                            |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| project                                   | Project 根保護 Owner 範圍內的識別、編號、生命週期與摘要可見性。                                                                         |
| project-item、project-field、project-view | Item 是專案內實體。欄位值依當前定義驗證，視圖以自己的版本防止覆寫。草稿轉正保留 Item ID 與欄位值，並與 Repository 建立 Issue 共同提交。 |
| repository-link                           | 導覽連結限同 Owner。解除連結不會刪除 Item，也不會改變 Issue。                                                                           |
| task                                      | 個人或庫內清單的工作有自己的完成狀態。移交草稿保留終止收據，重送不得復活工作。規劃完成與 Issue 關閉各自判定。                           |

```text
src/contexts/project/domain/
├── project/
│   └── project.ts
├── project-field/
│   └── project-field.ts
├── project-item/
│   └── project-item.ts
├── project-view/
│   └── project-view.ts
├── repository-link/
│   └── repository-link.ts
└── task/
    └── task.ts
```

## Repository

[協作模型](repository/model.md#模組裁定) 以穩定庫 ID 定位資料。庫內的業務資源各自維護版本與合法轉移。

| 模組                                             | 一致性與責任                                                                                                                                             |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| repository、location                             | 容器控制歸屬、封存與來源 Grant。移轉保留識別並重驗兩端。建立容器與合法初始分支必須一起成功，因此 version-state.ts 留在建立模型。位置只提供值與計算。     |
| issue、issue-relation-graph                      | 單筆 Issue 的工作、內容及留言各自核對版本。跨庫關係按種類核對整圖與兩端資格。IAM 提供循環與階層判定，Repository 持有圖版本、寫入及揭露。                 |
| discussion、label、milestone、wiki、announcement | 討論控制答案與回覆。標籤及里程碑可獨立維護，指派限同庫。Wiki 頁面身分與 slug 分離。公告須依來源重新授權。                                                |
| version-control                                  | [六個子模組](repository/domain/version-control/README.md) 共用提交血緣。分支移動核對預期 HEAD，標籤引用固定提交，Fork 有新庫識別，合併提案核對兩端快照。 |
| actions、delivery、subscription、inbox           | 工作流程、執行與嘗試保留各自語意。訂閱、收件者通知串和群組送達分別處理撤銷、重送及未知結果。                                                             |
| contribution、pulse、traffic                     | 期間統計、活動量與訪問觀測分別計算。投影不持有原始 Issue 或成員資格。                                                                                    |

僅有文件的 [action](repository/domain/action/README.md) 與 [geofence](repository/domain/geofence/README.md) 是候選設計。[activity](repository/domain/activity/README.md) 說明跨域流程。現行簽到與圍欄判定歸 Resource.Human。複數 actions 是自動化流程。

```text
src/contexts/repository/domain/
├── actions/
│   ├── appointment.ts
│   ├── attempt-timing.ts
│   ├── automations.ts
│   ├── delivery-attempt.ts
│   ├── manual-workflow.ts
│   ├── public-metrics.ts
│   ├── run-metrics.ts
│   └── workflows.ts
├── announcement/
│   ├── announcement.ts
│   └── restricted-announcement.ts
├── contribution/
│   └── period.ts
├── delivery/
│   └── group-delivery.ts
├── discussion/
│   ├── contribution-insights.ts
│   └── discussion.ts
├── inbox/
│   ├── collaboration.ts
│   ├── notice-state.ts
│   └── thread.ts
├── issue/
│   ├── follow-up.ts
│   ├── issue.ts
│   ├── mentions.ts
│   ├── publication.ts
│   ├── read-model.ts
│   ├── select-issue-view.ts
│   └── work-state.ts
├── issue-relation-graph/
│   └── dependency-insights.ts
├── label/
│   └── label.ts
├── location/
│   ├── address.ts
│   └── location.ts
├── milestone/
│   └── milestone.ts
├── pulse/
│   └── pulse.ts
├── repository/
│   ├── collaboration-event.ts
│   ├── comment-history.ts
│   ├── comment-reactions.ts
│   ├── directory.ts
│   ├── governance.ts
│   ├── grants.ts
│   ├── metadata.ts
│   ├── repository.ts
│   ├── star.ts
│   └── version-state.ts
├── subscription/
│   └── repository-watch.ts
├── traffic/
│   └── traffic.ts
├── version-control/
│   ├── branches/
│   │   ├── branch.ts
│   │   └── lifecycle.ts
│   ├── commits/
│   │   ├── blocks.ts
│   │   ├── commit.ts
│   │   ├── community-standards.ts
│   │   ├── data-document.ts
│   │   ├── history-steps.ts
│   │   ├── issue-source.ts
│   │   ├── line-changes.ts
│   │   ├── merge.ts
│   │   ├── version-insights.ts
│   │   └── work-steps.ts
│   ├── fork/
│   │   └── fork.ts
│   ├── pull/
│   │   ├── pull-request.ts
│   │   └── review.ts
│   ├── push/
│   │   └── push.ts
│   └── tags/
│       └── tag.ts
└── wiki/
    └── wiki.ts
```

## Resource

[五類資源模型](resource/model.md) 各自定義身分、計量單位、承諾與證據。跨類別提交須逐一確認來源，沒有共用的 Resource 聚合。

| 模組                                                | 一致性與責任                                                                                                                |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [human](resource/domain/human/model.md)             | 以全域 User 配對進行中的場次。簽到指標、場次、必要收據及事件一起提交。無有效場次不得簽退。                                  |
| [financial](resource/domain/financial/model.md)     | 父子預算調撥共同守住容量。費用申請、補件、核銷及撥款各有轉移條件。Points 帳戶餘額與不可變交易共同維持帳本一致性。           |
| [physical](resource/domain/physical/model.md)       | Item 管理持有位置、保管人及數量。異動保留證據。設備預約另核對可用時段與排他性。                                             |
| [information](resource/domain/information/model.md) | File 以固定 Revision 提供可驗證引用。附件、知識條目及工項擷取依當前來源資格採用結果。                                       |
| [intangible](resource/domain/intangible/model.md)   | Conversation 管理收集政策、證據與推論預算。確認事項保留來源版本，摘要核對訂閱及當前資格。外部推論在交易外，採用前重驗來源。 |

```text
src/contexts/resource/domain/
├── financial/
│   ├── points/
│   │   ├── account/
│   │   │   └── points-account.ts
│   │   ├── authorization/
│   │   │   └── points-authorization.ts
│   │   ├── program/
│   │   │   └── points-program.ts
│   │   └── transaction/
│   │       └── points-transaction.ts
│   ├── budget.ts
│   ├── capacity.ts
│   ├── disbursement.ts
│   ├── expense-amount.ts
│   ├── expense-claim.ts
│   ├── expense-draft.ts
│   └── receipt.ts
├── human/
│   ├── check-geofence.ts
│   ├── check-in-access.ts
│   ├── check-in-receipt.ts
│   ├── group-check-in.ts
│   ├── leave.ts
│   ├── participation.ts
│   └── request-review.ts
├── information/
│   ├── asset.ts
│   ├── extraction-sources.ts
│   ├── file.ts
│   ├── knowledge-entry.ts
│   └── reference.ts
├── intangible/
│   ├── confirmed-item/
│   │   ├── calendar-entry.ts
│   │   └── confirmed-tools.ts
│   ├── conversation/
│   │   ├── candidate.ts
│   │   ├── citation.ts
│   │   ├── confirmed-answer.ts
│   │   ├── conversation-item.ts
│   │   ├── conversation.ts
│   │   ├── daily-budget.ts
│   │   ├── embedding.ts
│   │   ├── evidence.ts
│   │   ├── group-knowledge.ts
│   │   ├── index-state.ts
│   │   ├── knowledge-state.ts
│   │   ├── media-evidence.ts
│   │   ├── note-state.ts
│   │   ├── personal.ts
│   │   ├── private-access.ts
│   │   ├── review-candidates.ts
│   │   └── vector-state.ts
│   └── daily-digest/
│       ├── digest-items.ts
│       ├── digest-subscription.ts
│       └── digest-window.ts
└── physical/
    ├── item.ts
    ├── record.ts
    └── reservation.ts
```

## Repository 多地點

[地點設定](repository/domain/location/address.ts) 沿用 set-address。additionalSites 省略時保持原值，空陣列表示清除附加地點。替換必須攜帶 expectedVersion，主地址不可獨自清除。每筆附加地點需要地址與合法中心，正整數半徑可省略。沒有啟用半徑的地點不參與 [圍欄判定](resource/domain/human/check-geofence.ts)。

## 組織地圖

組織地圖是 repository.repository.list 的具名 RPC 查詢模式。登入主體須與預期身分相符，且具備組織成員資格。交易內重新檢查成員與來源授權。[投影規則](repository/domain/location/organization-map.ts) 排除外部組織、已封存、僅摘要和無讀權資料。附加地點只提供給具維護權的讀者。未提供座標的地址不在瀏覽器自動送往外部服務。
