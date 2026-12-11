# Conversation 領域模型

## 交談、證據與後續效果

[Conversation](domain/conversation/conversation.ts)是有界的群組政策快照。政策世代是所有來源及候選的共同一致性邊界，訊息與候選各自有穩定 ID，引用須指回當代有效來源。文字與附件授權分開；下載及推論在交易外。回寫核對版本、收回與政策。明確標記的[工具事項](domain/conversation/conversation-item.ts)與模型提出的[候選](domain/conversation/candidate.ts)各自解析。人工決定保護候選版本，Tools 從各筆已確認且證據仍有效的項目推導；無關新訊息不應遮蔽其他項目。[候選轉移](domain/conversation/review-candidates.ts) · [事項投影](domain/confirmed-item/confirmed-tools.ts)

訂閱、下次 UTC 時間槽與版本屬於政策世代。相同設定可辨認上一次版本的重送；收回、撤權、取消與租約過期都可能在派送前發生。私訊已被供應商接受時不能追回。派送的技術狀態與候選確認各有不同提交點。[訂閱決定](domain/daily-digest/digest-subscription.ts) · [排程用例](application/commands/conversation/scheduled-digest.ts) · [交易、TTL 及重送](../../../docs/design/line-conversation-architecture.md)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

## 交談快照內的模組邊界

| 模組決定 | 所有者與判斷 | 不能拆開的提交或重驗 |
| --- | --- | --- |
| 保留 binding、capability、interaction | GroupBinding 是有修訂的綁定根；能力與起始時間是綁定上的值。InteractionIntent 是命令值，已處理交互以 destination／event ID 識別。 | 查核憑據只使用一次，分派時比對當時有效能力與來源資格；真正出勤狀態由 Repository 裁決。 |
| conversation 內分出來源與審核 | 以政策世代區隔快照，訊息及 Candidate 為根內實體。CandidateFields 是欄位值，抽取提案經領域規則比對、去重、產生版本。ConversationEvent 是渠道輸入的紀錄形狀，提交後的對外整合事件另需具名契約。 | 收回或編輯使依賴的來源失效；人工決定與來源版本共同核對。外部解析不可持有交易。 |
| 區分事項讀取與完成命令 | [confirmed-tools](domain/confirmed-item/confirmed-tools.ts) 依有效來源投影已確認事項。[移交命令](application/commands/conversation/prepare-conversation-operation.ts)核對該訊息或候選的版本。 | 指定來源、世代、版本及類型才能將結案命令交給 Project 或 Schedule。重送由目的域保留首次完成時間。 |
| 摘要時段歸入摘要訂閱 | [每日摘要時段](domain/daily-digest/digest-window.ts)供訂閱決策與排程用例共用。摘要從同一份已確認事項投影選取到期項目。 | 訂閱版次、游標與本期工作需一致；派送前還要重驗接收者及來源。游標、技術租約、已確認候選是三種狀態。 |

每個政策快照由 Conversation 單一寫入，lineConversations 的實體識別、政策世代和 lineConversationRevocations 的撤權收據沿用既有交易。Interaction 的綁定狀態仍須在交易內查核。[0022](../../../docs/decisions/README.md#decision-0022)

**相同欄位的不同規則。** 明示訊息和 AI 候選都檢查真實日曆日期。兩者共用本域的日期值規則，但標記行程必須有日期，候選允許未知；明示報帳亦有 AI 候選未提供的幣別與金額。保留各自的輸入型別與來源身分，僅在投影時轉為可顯示的事項。[標記語法](domain/conversation/conversation-item.ts) · [候選欄位](domain/conversation/candidate.ts)

**邊界輸入。** [模型欄位與提案](domain/conversation/candidate.ts)以純型別描述，必要的日曆日期規則留在 [Conversation](domain/conversation/date.ts)。[Valibot 輸入](contracts/conversation-candidate.ts)服務人工操作及候選供應者；有無日期、待審與已確認仍由具名模型決定。

候選與訊息審核屬同一政策世代下的證據決定。[讀取投影](application/queries/conversation/read-conversation-projections.ts)使用來源版次產生審核清單、工具識別與完成狀態。正式行程、發布與核銷各由目的命令另行成立。

附件解析的來源版次採訊息識別加上來源時點。同一識別的新編輯形成新證據，舊解析不得回填。候選抽取取同一群組政策快照，並發版次失效時由現行用例重讀。模型只取得群內作者代號。[來源處理](application/commands/conversation/process-conversation-sources.ts)

候選可在待審時改版。確認後，正式資源的日期、完成、取消、撤回和申報走各目的域，後續聊天推論不得改寫已確認的候選。來源撤回仍停止 Tools 與摘要披露。
