# Bounded Context 職責移交映射

沿用 f8c3745 的盤點編號，已移除的項目保留空號。現行權責及未啟用條件以各來源章程為準。切換維持已發布的路徑、來源識別及交易，在 [M06／M07](../../docs/development/architecture.md#變更與驗收) 核對實際差異。

| # | Context | 來源能力及權威證據 | 裁定與生效範圍 |
| --- | --- | --- | --- |
| 1 | Account | LINE 綁定、在席、資源世代及渠道資格由 [Account 綁定](account/domain/group-binding/group-binding.ts) 管理。 | **移交 Account**。群組配對模組擁有渠道綁定、在席及資源世代。對話模組每次按用途與資源資格重查。 |
| 2 | Content | 原文、收回、附件解析結果、候選與人工決定共用原政策世代及 [交易](../infrastructure/persistence/content/firestore/conversation.server.ts)。 | **直接遷移**。整體移交 Content 的對話模組，原文件鍵、世代、版次、撤回及重送交易維持。 |
| 3 | Content | [審核收件匣與 Tools](content/application/queries/conversation/read-conversation-projections.ts) 只呈現當前可讀來源。通知 畫面提供入口。 | **拆分遷移**。Content 擁有投影、公開輸出與完成命令，Bootstrap 接入當前授權及分頁，Notifications 提供呈現入口。 |
| 4 | Content | [摘要、答覆與附件](content/ports.md) 依同一用途授權和快照，模型只提供結果。 | **跨域協作**。Content 擁有用途政策、摘要、問答與附件處理狀態。OpenAI 與 LINE 保留技術接入，目的端以自己的命令建立正式事實。 |
| 5 | Automation | Repository 以 [來源事件接線](../bootstrap/events/repository-event-bus.server.ts) 交付關閉事實，由來源記錄 Actions Run，Account 決定自身成就。 | **保留來源**。Repository 持有 Issue 關閉與庫內 Actions Run，Account 持有成就。各依已發布事件與交付契約運作。 |
| 6 | Automation | [每日摘要](content/application/commands/conversation/scheduled-digest.ts) 與 LINE worker 各有訂閱、游標、租約與交付結果。 | **保留來源／隨群聊快照移交**。摘要訂閱、游標與來源一起移交 Content 的對話模組。LINE worker 租約屬技術機制。 |
| 7 | Automation（已移交） | 同 Owner 跨庫後續工作與成功收據。 | **已移交 Repository.Issue**。[交易與歷史相容](repository/ports.md#跨庫後續工作)涵蓋目的 Issue、編號與收據。一般委派與事件訂閱未啟用。 |
| 8 | Content | Content 持有檔案、修訂、原檔及 [固定版本](content/domain/file/file.ts)，Account [Gist](account/domain/gist/gist.ts) 由 Account 持有。 | **移交 Content**。Content 接管既有檔案用例與集合。 |
| 9 | Content | [群聊附件](content/domain/conversation/conversation.ts) 和公告條目使用既有政策期限與來源版本，Repository Wiki／Discussion 使用庫的治理語意。 | **保留來源**。群聊解析與 Tool 公告由對話模組按對話政策處理。Repository Wiki、Discussion 屬庫內資源。 |
| 10 | Content | 獨立保管的 Asset／Revision、保留約束及公告發布。 | **首批接線，進階未實作**。Content 擁有獨立純文字公告的發布、固定首版及撤回。一般 Asset／Revision 與跨用途保存仍依 Content 來源章程的生效條件。 |
| 11 | Repository | [Pulse](repository/domain/pulse/pulse.ts)、[Contribution](repository/domain/contribution/period.ts)、[Actions 用量](repository/application/queries/actions/read-action-runs.ts) 是庫內或個人的來源統計。 | **保留來源**。Repository 統計與 Actions 用量沿用來源口徑與存取。 |
| 12 | 組織洞察 | [Organization Insights](../app/widgets/organization/organization-insights.tsx) 供組織頁與 Dashboard 共用。 | **畫面彙整**。Repository 與 Project 各自授權。兩份清單都取得後，組織元件依各自的 ID [去重計數](../app/widgets/organization/visible-resources.ts)。 |
| 14 | Content | [月曆、時間軸與提醒](../app/features/conversation/conversation/conversation-tools.tsx) 呈現 Content 已確認的對話來源，另有 Repository [Milestone](repository/domain/milestone/milestone.ts) 期限。Project 維護規劃。 | **跨域協作**。對話模組保有聊天確認日期；Milestone 和 Project 各自管理原始日期，Account 管派送。 |
| 16 | Finance | [群聊報帳](content/domain/conversation/conversation-item.ts) 是對話事項。Content File 保有版次。 | **保留來源**。群聊報帳由對話模組投影。收據版次由 Content 提供。 |
| 17 | Finance | Expense Claim、核准金額、結算證明、財務摘要。 | **首批接線，進階未實作**。Finance 以組織歸屬接受費用，在同庫固定收據上按原幣獨立核銷。結算及跨幣小計仍依 Finance 來源章程核定。 |
| 18 | Content | Repository [Wiki](repository/domain/wiki/wiki.ts)、Account Gist、Conversation 摘要／有效引文與帳戶目錄結果。 | **保留來源**。Wiki、Gist、群聊摘要與引文、帳戶目錄結果各有自己的授權及生命週期。 |
| 19 | Content | 可引用的主張、證據驗證、讀取範圍、發布及撤回。 | **已移交**。[Content 知識條目](content/ports.md#知識條目)管理固定主張的草稿、具名驗證、發布及撤回。同庫 File Revision 失效即停止披露。 |
| 20 | 跨域協作 | Account 名冊、IAM 資格決定、Repository 收件匣收件與派送。 | **跨域協作**。Account 保有名冊，IAM 裁定資格，Repository 收件匣維護自己的收件及派送。目的端每次重驗所需資格。 |

## 依賴順序

先確認 Account／IAM 名冊與資源的目前歸屬，再以完整快照切換對話模組。Content 知識條目與 Finance 費用申請各自核對 Repository 資格及所需的固定檔案版次。Repository.Issue 沿用既有來源查詢與目的建立操作。跨域組裝和具名直接匯入依 [Context Map](domain-map.md#context-map上下文關係) 及 [直接映射](context-mapping.json)。

## 抽取前基準證據

Graphify 本機圖譜以來源路徑追蹤審核、工具、摘要、庫內 Run 和組織統計。Repomix 1.19.0 封裝 921 個 Context、組裝、基礎設施、路由和決策檔案；TypeScript Native LSP 7.0.2 回查當時八個 Context 的 16 個代表符號及使用處。前後 AST 視圖的 50 個根集合所有權、13 筆跨域檔案依賴與 152 個框架入口宣告一致。架構／操作契約、型別與變更檔案 lint 通過，現有群聊隔離 Emulator 測試 7 項通過，涵蓋審核與工具原讀取路徑、來源收回、跨頁查詢及重送。

## 歷史切換證據

Graphify 重新建立依賴圖，Repomix 1.19.0 重新封裝上下文與接線，TypeScript Native LSP 7.0.2 核對 11 個代表性符號的來源及引用。AST 逐筆比對，152 個原框架入口與 13 筆具名直接跨域依賴保留。新增五個 HTTP 入口與五個領域根集合。原有兩個 LINE 群聊根的實體名稱保留，唯一所有者改為 Conversation。兩份正式建置的 59 組 RPC ID 與 handler 名稱一致，32 組原 HTTP 方法及路徑全部保留。[變更證據](../../docs/development/architecture.md#變更與驗收) · [運算及交易驗證](../../tests/integration/context-activation.test.ts)

## 協作通知與個人提醒

[Repository](repository/CONTEXT.md#協作收件匣與關注)承接協作通知、Watch 與群組派送資格，管理 `notificationThreads` 和 `repositorySubscriptions`。[Account](account/CONTEXT.md#個人提醒與公告已讀)承接個人期限提醒、公告已讀規則與 `sourceReminderSubscriptions`。[Content](content/ports.md#群聊摘要)選取摘要項目並控制分批入列。通知頁仍組合各來源的公開功能。

沿用既有 Operation ID、事件消費者名稱、集合與文件鍵。帳戶及儲存庫清理先在同一交易讀完各自的資料，再一起提交或回滾。[交易驗收](../../tests/integration/resource-lifecycle.test.ts)
