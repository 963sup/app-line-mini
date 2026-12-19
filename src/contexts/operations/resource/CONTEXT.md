# Resource · 章程

**Current · resource** — Resource 保有五類投入。以下參與案例由 Workforce 決策，會話與綁定由 Channel 決策，摘要時窗由 Notification 決策。 [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)

## 使命與責任邊界

讓需求提出者與資源管理者知道可投入什麼、已承諾什麼及實際發生什麼。

- **自主決策**　Human、Financial、Physical、Information、Intangible 分別判定人力、資金、物品、資訊及受授權的 AI 能力。
- **協作邊界**　IAM 提供身分及群組綁定，Repository 提供來源資格與目的作業。使用事實不自動成立給付、公告或專案收錄。
- **生效依據**　由[模型](model.md)界定成立條件，由[契約](ports.md)確認已開放的操作。候選、歷史及遷移說明不授予新能力。

## 業務情境與驗收依據

資源是企業依權責取得、配置與使用的營運投入。Enterprise 負責策略與治理，Organization 協調組織資源，Repository 執行具體作業，Resource 提供作業所需投入。治理作用域依[領域地圖](../../domain-map.md#resource-scope-與-business-capability)。

| 維度                                            | 核心問題                                   | 來源責任                                                                                                                                                                                           |
| ----------------------------------------------- | ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Human 人力](domain/human/model.md)             | 誰能執行？具備哪些能力與可用時段？         | [Account](../../governance/iam/CONTEXT.md)持有身分與名冊，[IAM](../../governance/iam/CONTEXT.md)判定資格。排班與分配的權威待用例決定。                                                                                         |
| [Financial 財務](domain/financial/model.md)     | 可投入多少資金？用途受哪些限制？           | Resource.Financial 持有預算、撥配、消耗、財務意圖、費用、對帳與 Points 計畫、委派、餘額及不可變交易。Finance 與 Points 是保留的具名能力與歷史 Operation ID，不再是獨立 Context；原集合及交易不變。 |
| [Physical 實體](domain/physical/model.md)       | 哪些設備、車輛、空間與物料可用？           | Physical 管理物品、持有量與異動歷史。設備預約承諾仍為候選。                                                                                                                                        |
| [Information 資訊](domain/information/model.md) | 依據哪些文件、資料、證據與版次執行及決策？ | Resource.Information 持有檔案、不可變版次、知識條目及具名 Operation 與來源交易；Intangible 持有群聊證據，Repository.Content 持有公告，Repository 持有作業與引用，授權依當前來源。                  |
| [Intangible 無形](domain/intangible/model.md)   | 哪些 AI 能力可用？                         | Intangible 持有推論額度，Channel 持有收集政策及證據、確認事項與摘要訂閱。                                                                                                                                      |

現行 Workforce 已支援簽到、簽退、移動、休息、補卡、請假與查詢。人員能力與時段配置待確認。Workforce 負責群組目標解析、參與資格、候選範圍、場次、圍籬、重送、查詢及本人通知意圖。私訊是否可送仍須由投遞端重新核對。Repository 提供作用域與權限事實，保留 Activity 操作識別、觀測事實資料路徑及事件契約；Human 持有全域 activeCheckIns 配對指標。兩個入口共用[同一套用例](ports.md#human-參與配對)。

以設備維修為例，Repository 持有維修作業與活動紀錄。[投入分析](model.md#營運投入)涵蓋合格技師、工資與材料預算、工具與零件，以及維修手冊、操作規範與歷史紀錄。

設備候選用例是 Repository 為作業預約共用設備。Repository 保有作業意圖、活動紀錄及資源承諾的引用。既有來源所有權沿用原契約。設備消費者與預約政策確認後，再定義具名操作及接線。

## Intangible 來源責任

Resource 僅裁定推論額度。以下依賴說明以 [Channel](../../communication/channel/CONTEXT.md) 與 [Notification](../../communication/notification/CONTEXT.md) 為準。

### 群聊與證據

核心子域「對話理解與證據把關」由 [Channel](../../communication/channel/model.md) 持有。對話模組擁有政策、有效群聊來源與解析、候選、人工決定、已確認事項及完成時間、摘要訂閱與游標。群組作者提供證據，政策管理者核准用途，審核者判定候選，有資格的讀者查閱當前有效來源。[Account](../../governance/iam/CONTEXT.md#渠道綁定與交互)提供群組綁定、Bot 在席與資源世代；LINE 與 OpenAI 提供技術接入。[模組](../../collaboration/repository/model.md) · [Port](../../collaboration/repository/ports.md)

群組訊息治理以對話模組的收集政策及用途授權為準。手動啟用後，對話模組可收集有限的授權文字、產生摘要並以私訊交付。 [群組訊息治理](../../../../docs/design/line/group/message-policy.md)

對話模組是現有及舊世代快照的唯一寫入方。開啟自然語言抽取的群聊維護候選、支持來源與審核決定。每次確認重新核對目前的政策、操作者、修訂與支持來源；無法查證的候選不得確認或列入 Tools。Notifications 畫面接入對話模組的人工決策，Tools 合併已確認來源與目的域資源。詳見[一般訊息候選的交易邊界](../../../../docs/design/line/conversation/architecture.md#一般訊息的候選與人工決策)。

對話模組以獨立授權處理圖片、短檔與語音。解析後的文字與一般訊息共同支持候選，解析結果僅在來源仍有效時原子提交。[來源交易與保存](../../../../docs/design/line/conversation/architecture.md#媒體來源的交易與保存) · [跨來源驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/line-group-notifications.spec.ts)

政策管理者可在同一世代恢復未完成的來源處理。媒體問答需另授權，回答在現行政策與來源版本核對後交付。[對照清單與驗收](../../../../docs/design/line/conversation/architecture.md#能力採用邊界)

每個群組政策可授權管理者訂閱每日私訊。對話模組界定可引用的文字窗口，提交時依群組政策時區與目的域當前未結狀態選取摘要項目，派送工作保存定位及請求指紋，詳見[每日摘要與未結提醒](../../../../docs/design/line/conversation/architecture.md#每日摘要與未結提醒)。

停用針對查詢回傳的政策世代。新綁定只可接替已失效的舊政策。Tools 與提醒依各筆正式事項的來源決定可見性；其他來源等待處理不影響已確認事項。

撤銷政策時，以政策 ID 唯一記錄操作者、提交時間及結果；來源快照同時刪除。來源的解析失敗依可恢復性個別處理，詳見[操作與驗收](../../../../docs/development/integrations/line/conversation/WORKFLOW.md#診斷與重送)。

每日摘要訂閱僅由收集政策管理者讀取、啟用及取消。變更綁定政策識別與訂閱版本；緊接一次相同變更的重送可成功，其他過時請求保留原狀。[用例](../../communication/channel/application/commands/conversation-services/conversation/prepare-conversation-operation.ts) · [決策驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/conversation/digest-subscription.test.ts)

對話模組的確認成立對話判斷。Repository 的 Issue、Finance 的核銷及知識條目的發布，各由目的端按自己的身分與不變量提交。Notifications 提供審核畫面，技術派送結果由 LINE 交付記錄保存。[Domain Map](../../domain-map.md) · [移交映射](../../responsibility-transfer.md)

可以開始或繼續收集的範圍為具管理資格、在席已綁定且未封存的組織 Repository。外部附件呼叫沿用原政策及實際來源版本。[收集範圍](../../communication/channel/application/queries/conversation-services/conversation/permits-conversation-policy.ts)

### 對話日期與提醒

僅處理已確認的對話來源。沿用原有 scheduleCalendarEntries 文件鍵及歸屬世代，拒絕讀寫無對話來源的舊資料。行程可待定日期，提醒需要有效日期。取消或完成後禁止改期。獨立行程、獨立提醒及正式時段 API 已移除，歷史資料保留並繼續阻止空庫刪除。
