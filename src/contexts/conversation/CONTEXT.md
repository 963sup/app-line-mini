# Conversation

核心子域「對話理解與證據把關」。Conversation 擁有政策、有效群聊來源與解析、候選、人工決定、已確認事項及完成時間、摘要訂閱與游標。群組作者提供證據，政策管理者核准用途，審核者判定候選，有資格的讀者查閱當前有效來源。Interaction 提供群組綁定、Bot 在席與資源世代；LINE 與 OpenAI 提供技術接入。[0022](../../../docs/decisions/README.md#decision-0022) · [模組](model.md) · [Port](ports.md)

群組訊息治理以 Conversation 的收集政策及用途授權為準。手動啟用後，Conversation 可收集有限的授權文字、產生摘要並以私訊交付。 [群組訊息治理](../../../docs/design/line-group-message-policy.md)

Conversation 是現有及舊世代快照的唯一寫入方。開啟自然語言抽取的群聊維護候選、支持來源與審核決定。每次確認重新核對目前的政策、操作者、修訂與支持來源；無法查證的候選不得確認或列入 Tools。Notifications 畫面接入 Conversation 的人工決策，Tools 合併已確認來源與目的域資源。詳見[一般訊息候選的交易邊界](../../../docs/design/line-conversation-architecture.md#一般訊息的候選與人工決策)。

Conversation 以獨立授權處理圖片、短檔與語音。解析後的文字與一般訊息共同支持候選，解析結果僅在來源仍有效時原子提交。[來源交易與保存](../../../docs/design/line-conversation-architecture.md#媒體來源的交易與保存) · [跨來源驗收](../../../tests/browser/line-group-notifications.spec.ts)

政策管理者可在同一世代恢復未完成的來源處理。媒體問答需另授權，回答在現行政策與來源版本核對後交付。[對照清單與驗收](../../../docs/design/groupscribe-capability-extraction.md)

每個群組政策可授權管理者訂閱每日私訊。Conversation 界定可引用的文字窗口，Automation 依日期和目的域的未結狀態評估摘要項目，派送工作保存定位及請求指紋，詳見[每日摘要與未結提醒](../../../docs/design/line-conversation-architecture.md#每日摘要與未結提醒)。

停用針對查詢回傳的政策世代。新綁定只可接替已失效的舊政策。Tools 與提醒依各筆正式事項的來源決定可見性；其他來源等待處理不影響已確認事項。

撤銷政策時，以政策 ID 唯一記錄操作者、提交時間及結果；來源快照同時刪除。來源的解析失敗依可恢復性個別處理，詳見[操作與驗收](../../../docs/development/line-conversation.md#診斷與重送)。

每日摘要訂閱僅由收集政策管理者讀取、啟用及取消。變更綁定政策識別與訂閱版本；緊接一次相同變更的重送可成功，其他過時請求保留原狀。[用例](application/commands/conversation/prepare-conversation-operation.ts) · [決策驗收](tests/domain/conversation/digest-subscription.test.ts)

Conversation 的確認成立對話判斷。Repository 的 Issue、Schedule 的正式行程、Finance 的核銷及 Knowledge 的發布，各由目的端按自己的身分與不變量提交。Notifications 提供審核畫面，技術派送結果由 LINE 交付記錄保存。[Domain Map](../domain-map.md) · [移交映射](../responsibility-transfer.md)

可以開始或繼續收集的範圍為具管理資格、在席已綁定且未封存的組織 Repository。外部附件呼叫沿用原政策及實際來源版本。[收集範圍](application/queries/conversation/permits-conversation-policy.ts)
