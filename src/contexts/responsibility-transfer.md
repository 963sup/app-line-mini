# Bounded Context 職責移交映射

以 f8c3745 為盤點基準。20 項逐筆依 [0022](../../docs/decisions/README.md#decision-0022) 與其前序決策裁定。切換維持已發布的路徑、來源識別及交易，在 [M06／M07](../../docs/development/architecture-change-v2.md#v2-遷移與驗收矩陣) 核對實際差異。

| # | Context | 來源能力及權威證據 | 裁定與生效範圍 |
| --- | --- | --- | --- |
| 1 | Conversation | LINE 綁定、在席、資源世代及渠道資格由 [Interaction 綁定](interaction/domain/binding/group-binding.ts) 管理。 | **保留來源**。Interaction 仍擁有渠道綁定、在席及資源世代。Conversation 每次按用途與資源資格重查。 |
| 2 | Conversation | 原文、收回、附件解析結果、候選與人工決定共用原政策世代及 [交易](../infrastructure/persistence/conversation/firestore/conversation.server.ts)。 | **直接遷移**。依 0022 整體移交 Conversation，原文件鍵、世代、版次、撤回及重送交易維持。 |
| 3 | Conversation | [審核收件匣與 Tools](conversation/application/queries/conversation/read-conversation-projections.ts) 只呈現當前可讀來源。Notification 畫面提供入口。 | **拆分遷移**。Conversation 擁有投影、公開輸出與完成命令，Bootstrap 接入當前授權及分頁，Notifications 提供呈現入口。 |
| 4 | Conversation | [摘要、答覆與附件](conversation/ports.md) 依同一用途授權和快照，模型只提供結果。 | **跨域協作**。Conversation 擁有用途政策、摘要、問答與附件處理狀態。OpenAI 與 LINE 保留技術接入，目的端以自己的命令建立正式事實。 |
| 5 | Automation | Repository 以 [來源事件接線](../bootstrap/events/repository-event-bus.server.ts) 交付關閉事實，由來源記錄 Actions Run，Account 決定自身成就。 | **保留來源**。Repository 持有 Issue 關閉與庫內 Actions Run，Account 持有成就。各依已發布事件與交付契約運作。 |
| 6 | Automation | [每日摘要](conversation/application/commands/conversation/scheduled-digest.ts) 與 LINE worker 各有訂閱、游標、租約與交付結果。 | **保留來源／隨群聊快照移交**。摘要訂閱、游標與來源一起移交 Conversation。LINE worker 租約屬技術機制。 |
| 7 | Automation | 跨庫版本化委派、端到端 Run、目的端操作的對帳與重試。 | **首批接線，進階未實作**。Automation 可由同 Owner 明示啟動關閉 Issue 的跨庫後續工作，目的 Issue 與 Run 同交易提交。通用委派及事件訂閱仍依 0006／0021。 |
| 8 | Content | Content 持有檔案、修訂、原檔及 [固定版本](content/domain/file/file.ts)，Account [Gist](account/domain/gist/gist.ts) 由 Account 持有。 | **依 [0023](../../docs/decisions/README.md#decision-0023) 移交**。Content 接管既有檔案用例與集合。Contract Evidence 經 Content 查核固定版次。 |
| 9 | Content | [群聊附件](conversation/domain/conversation/conversation.ts) 和公告條目使用既有政策期限與來源版本，Repository Wiki／Discussion 使用庫的治理語意。 | **保留來源**。群聊解析與 Tool 公告由 Conversation 按對話政策處理。Repository Wiki、Discussion 屬庫內資源。 |
| 10 | Content | 獨立保管的 Asset／Revision、保留約束及公告發布。 | **首批接線，進階未實作**。Content 擁有獨立純文字公告的發布、固定首版及撤回。一般 Asset／Revision 與跨用途保存依 0005／0019。 |
| 11 | Analytics | [Pulse](repository/domain/pulse/pulse.ts)、[Contribution](repository/domain/contribution/period.ts)、[Actions 用量](repository/application/queries/actions/read-action-runs.ts) 是庫內或個人的來源統計。 | **保留來源**。Repository 統計與 Actions 用量沿用來源口徑與存取。 |
| 12 | Analytics | [Organization Insights](../app/widgets/organization/organization-insights.tsx) 把可見庫與可見專案兩個計數並列，Explore 提供可讀結果，Project 擁有收錄及規劃。 | **拆分遷移**。Analytics 取得兩類可見資源計數口徑。Repository／Project 各自授權，Widget 接入並呈現。 |
| 13 | Analytics | 以歷史收錄及當時資格計閉合與重開的跨來源指標。 | **尚未實作**。0007／0021 的週報仍依歷史覆蓋、當時資格及時間口徑核定。 |
| 14 | Schedule | [月曆、時間軸與提醒](../app/features/conversation/conversation/conversation-tools.tsx) 呈現 Conversation 已確認來源，另有 Repository [Milestone](repository/domain/milestone/milestone.ts) 期限。Project／Contract 維持各自規劃與履約。 | **跨域協作**。Conversation 保有聊天確認日期；Milestone、Project 和 Contract 各自管理原始日期，Notification 管派送。 |
| 15 | Schedule | 由具安排權的 Actor 建立、改期、取消正式行程或一次性提醒。 | **首批接線，進階未實作**。Schedule 擁有單次 UTC 時段與安排、改期、取消。提醒、週期、排他預約仍依 0002／0016／0020。 |
| 16 | Finance | [群聊報帳](conversation/domain/conversation/conversation-item.ts) 是對話事項。Contract [基準](contract/domain/contract/baseline.ts) 管合約標的、金額義務與證據，Content File 保有版次。 | **保留來源**。群聊報帳由 Conversation 投影，履約與價金由 Contract 保有。收據版次由 Content 提供。 |
| 17 | Finance | Expense Claim、核准金額、結算證明、財務摘要。 | **首批接線，進階未實作**。Finance 以組織歸屬接受費用，在同庫固定收據上按原幣獨立核銷。結算及跨幣小計仍依 0003／0018。 |
| 18 | Knowledge | Repository [Wiki](repository/domain/wiki/wiki.ts)、Account Gist、Conversation 摘要／有效引文與 Explore 結果。 | **保留來源**。Wiki、Gist、群聊摘要與引文、Explore 結果各有自己的授權及生命週期。 |
| 19 | Knowledge | 可引用的主張、證據驗證、讀取範圍、發布及撤回。 | **首批接線，進階未實作**。Knowledge 擁有固定主張的草稿、具名驗證、發布及撤回。同庫 File Revision 失效即停止披露。 |
| 20 | 七域共用協作 | Account 名冊、IAM 資格決定、Notification 收件與派送。 | **跨域協作**。Account 保有名冊，IAM 裁定資格，Notification 維護自己的收件及派送。目的端每次重驗所需資格。 |

## 依賴順序

先確認 Account／IAM 名冊與資源的目前歸屬，再以完整快照切換 Conversation。Schedule、Content、Finance 與 Knowledge 分別以既有 Repository 資格及必要 File Revision 建立閉環。Automation 沿用既有來源 Issue 查詢與目的建立操作，Analytics 消費組織頁原有的兩個授權查詢。跨域組裝和具名直接匯入依 [Context Map](domain-map.md#context-map上下文關係) 及 [直接映射](context-mapping.json)。

## 抽取前基準證據

Graphify 本機圖譜以來源路徑追蹤審核、工具、摘要、庫內 Run 和組織統計。Repomix 1.19.0 封裝 921 個 Context、組裝、基礎設施、路由和決策檔案；TypeScript Native LSP 7.0.2 回查八個現行 Context 的 16 個代表符號及使用處。前後 AST 視圖的 50 個根集合所有權、13 筆跨域檔案依賴與 152 個框架入口宣告一致。架構／操作契約、型別與變更檔案 lint 通過，現有群聊隔離 Emulator 測試 7 項通過，涵蓋審核與工具原讀取路徑、來源收回、跨頁查詢及重送。

## 0022 切換證據

Graphify 重新建立依賴圖，Repomix 1.19.0 重新封裝上下文與接線，TypeScript Native LSP 7.0.2 核對 11 個代表性符號的來源及引用。AST 逐筆比對，152 個原框架入口與 13 筆具名直接跨域依賴保留。新增五個 HTTP 入口與五個領域根集合。原有兩個 LINE 群聊根的實體名稱保留，唯一所有者改為 Conversation。兩份正式建置的 59 組 RPC ID 與 handler 名稱一致，32 組原 HTTP 方法及路徑全部保留。[V2 遷移證據](../../docs/development/architecture-change-v2.md#0022-領域權責切換) · [運算及交易驗證](../../tests/integration/context-activation.test.ts)
