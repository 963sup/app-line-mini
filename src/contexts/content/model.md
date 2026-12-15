# Content 領域模型

## announcement

Announcement 是公告聚合根。現有識別以 Owner、Repository 與 ID 定位。首次發布建立標題及純文字內文。已發布的直接公告可依當前版次修訂，同一公告保留原識別。新公告使用新識別。

發布、修訂及撤回須在未封存的來源提交。撤回須匹配版次並保留終態識別以防復活。每次讀取重查來源資格，撤回即停止披露。

庫內原檔及其固定版本由 Content 的 [file 模組](domain/file/README.md) 持有，透過來源 Repository 每次重查資格。Wiki、Discussion 與 Account Gist 由各來源持有。群聊公告依對話來源與審核版次驗證。

[實作](domain/announcement/announcement.ts) · [集合清冊](firestore-collections.json) · [Port](ports.md)

公告固定於原 Repository 歸屬世代。同 Owner 重新取得資源時，上一世代的公告仍不可重開。

## 限制來源的公告

群聊公告保留原始查閱主體，查詢重驗群聊證據、政策、綁定、目前庫授權與歸屬世代。撤回保留原公告識別並停止披露，確認重送沿用原記錄。其識別空間與 Repository 公告公開端點隔離。[程式入口](application/commands/announcement/manage-restricted-announcement.ts)

直接操作使用既有公告與庫讀取權限。群聊採納公告維持原有讀者資格，且沿其來源入口撤回。

公告集合查詢 `feed` 接受至多 30 筆明確公告引用，在同一快照依來源完整讀權及歸屬世代讀取個人庫與組織庫。Content 保留首次引用順序並去重；撤回後停止披露。

## 群組與政策作用域

[綁定查核](../account/application/queries/group-binding/find-present-group-binding.ts)回傳當前在席的啟用綁定。綁定保存的 Owner 與歸屬世代使用同一比對規則；政策授權、來源和候選版次由 [對話模型](#交談證據與後續效果)裁定。

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

配對包含完整 Scope、Owner 與資源世代；相同群組可出現在多個配對。 [群組綁定設計](../../../docs/design/line-group-interaction.md)

## 交談、證據與後續效果

[Conversation](domain/conversation/conversation.ts)是有界的群組政策快照。政策世代是所有來源及候選的共同一致性邊界，訊息與候選各自有穩定 ID，引用須指回當代有效來源。文字與附件授權分開；下載及推論在交易外。回寫核對版本、收回與政策。明確標記的[工具事項](domain/conversation/conversation-item.ts)與模型提出的[候選](domain/conversation/candidate.ts)各自解析。人工決定保護候選版本，Tools 從各筆已確認且證據仍有效的項目推導；無關新訊息不應遮蔽其他項目。[候選轉移](domain/conversation/review-candidates.ts) · [事項投影](domain/confirmed-item/confirmed-tools.ts)

訂閱、下次 UTC 時間槽與版本屬於政策世代。相同設定可辨認上一次版本的重送；收回、撤權、取消與租約過期都可能在派送前發生。私訊已被供應商接受時不能追回。派送的技術狀態與候選確認各有不同提交點。[訂閱決定](domain/daily-digest/digest-subscription.ts) · [排程用例](application/commands/conversation/scheduled-digest.ts) · [交易、TTL 及重送](../../../docs/design/line-conversation-architecture.md)

[摘要選取](domain/daily-digest/digest-items.ts)以時段在當前群組政策時區的曆日為準，未設定時採 UTC。提交時重讀有權查看的來源，排除已結項目。行程只取當日，待辦與提醒取無日期、到期或逾期項目。固定 UTC 排程不改變當地曆日。[跨日測試](tests/domain/daily-digest/digest-items.test.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

## 已確認的日期與提醒

[日期與提醒](domain/confirmed-item/calendar-entry.ts)保留已確認對話的來源定位與歸屬世代。[操作](application/commands/conversation/manage-calendar-entry.ts)透過[存取契約](application/ports/out/calendar-entry-store.ts)讀寫，與原文、候選及政策快照分開保存。採納、改期、取消與完成的條件見[章程](CONTEXT.md#對話日期與提醒)。

## 交談快照內的模組邊界

| 模組決定                      | 所有者與判斷                                                                                                                                                                                  | 不能拆開的提交或重驗                                                                                  |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| conversation 內分出來源與審核 | 以政策世代區隔快照，訊息及 Candidate 為根內實體。CandidateFields 是欄位值，抽取提案經領域規則比對、去重、產生版本。ConversationEvent 是渠道輸入的紀錄形狀，提交後的對外整合事件另需具名契約。 | 收回或編輯使依賴的來源失效；人工決定與來源版本共同核對。外部解析不可持有交易。                        |
| 區分事項讀取與完成命令        | [confirmed-tools](domain/confirmed-item/confirmed-tools.ts) 依有效來源投影已確認事項。[移交命令](application/commands/conversation/prepare-conversation-operation.ts)核對該訊息或候選的版本。 | 指定來源、世代、版本及類型才能將結案命令交給 Project 或本域的提醒用例。重送由目的域保留首次完成時間。 |
| 摘要時段歸入摘要訂閱          | [每日摘要時段](domain/daily-digest/digest-window.ts)供訂閱決策與排程用例共用。摘要從同一份已確認事項投影選取到期項目。                                                                        | 訂閱版次、游標與本期工作需一致；派送前還要重驗接收者及來源。游標、技術租約、已確認候選是三種狀態。    |

每個政策快照由 Conversation 單一寫入，lineConversations 的實體識別、政策世代和 lineConversationRevocations 的撤權收據沿用既有交易。綁定狀態須在交易內經具名查詢查核。Account 管理配對與能力窗口，Repository 管理群組打卡收據。

**相同欄位的不同規則。** 明示訊息和 AI 候選都檢查真實日曆日期。兩者共用本域的日期值規則，但標記行程必須有日期，候選允許未知；明示報帳亦有 AI 候選未提供的幣別與金額。保留各自的輸入型別與來源身分，僅在投影時轉為可顯示的事項。[標記語法](domain/conversation/conversation-item.ts) · [候選欄位](domain/conversation/candidate.ts)

**邊界輸入。** [模型欄位與提案](domain/conversation/candidate.ts)以純型別描述，必要的日曆日期規則留在 [Conversation](domain/conversation/date.ts)。[Valibot 輸入](contracts/conversation-candidate.ts)服務人工操作及候選供應者；有無日期、待審與已確認仍由具名模型決定。

候選與訊息審核屬同一政策世代下的證據決定。[讀取投影](application/queries/conversation/read-conversation-projections.ts)使用來源版次產生審核清單、工具識別與完成狀態。發布與核銷各由目的命令另行成立。

附件解析的來源版次採訊息識別加上來源時點。同一識別的新編輯形成新證據，舊解析不得回填。候選抽取取同一群組政策快照，並發版次失效時由現行用例重讀。模型只取得群內作者代號。[來源處理](application/commands/conversation/process-conversation-sources.ts)

候選可在待審時改版。確認後，正式資源的日期、完成、取消、撤回和申報走各目的域，後續聊天推論不得改寫已確認的候選。來源撤回仍停止 Tools 與摘要披露。

## knowledge-entry

[KnowledgeEntry](domain/knowledge-entry/knowledge-entry.ts) 由 Owner、Repository 和條目 ID 定位，綁定來源歸屬世代。草稿固定主張、同庫 File ID 及 Revision ID。重送相同草稿取得原條目，不能以相同識別置換內容或證據。

草稿 → 已驗證 → 已發布 → 已撤回。每一步要求當前版次，驗證與發布分別記錄決策者。來源封存後禁止變更。即使固定證據失效，仍可撤回未封存來源的已發布條目。重新取得同一儲存庫不會恢復舊世代條目。

File 模組持有原檔和不可變版次。條目只持有引用與策展決定，引用不授予讀權。
