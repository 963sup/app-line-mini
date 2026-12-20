# Channel · model

配對須通過時間與世代檢查。在席不能授予來源存取權。撤回或過期證據不可因索引、摘要或重新綁定恢復。

驗證情境包括過期挑戰、重送、離群後再加入、撤回後索引命中、推論後來源版本改變。

<a id="intangible--群聊模型"></a>

## Channel · 群聊模型

### 群組與政策作用域

[綁定查核](../application/channel-find-present-group-binding.query.ts)回傳當前在席的啟用綁定。綁定保存的 Owner 與歸屬世代使用同一比對規則；政策授權、來源和候選版次由 [對話模型](#交談證據與後續效果)裁定。

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

配對包含完整 Scope、Owner 與資源世代；相同群組可出現在多個配對。 [群組綁定設計](../../../../docs/design/line/group/interaction.md)

### 交談、證據與後續效果

[Conversation](../domain/channel-conversation.model.ts)是有界的群組政策快照。政策世代是所有來源及候選的共同一致性邊界，訊息與候選各自有穩定 ID，引用須指回當代有效來源。文字與附件授權分開；下載及推論在交易外。回寫核對版本、收回與政策。明確標記的[工具事項](../domain/channel-conversation-item.model.ts)與模型提出的[候選](../domain/channel-conversation-candidate.model.ts)各自解析。人工決定保護候選版本，Tools 從各筆已確認且證據仍有效的項目推導；無關新訊息不應遮蔽其他項目。[候選轉移](../domain/channel-conversation-review-candidates.policy.ts) · [事項投影](../domain/channel-confirmed-item-confirmed-tools.model.ts)

摘要與候選擷取共用政策授權的來源，分別驗證引用與待處理證據。模型格式錯誤或服務失敗不等於空結果，不可據此清除待處理工作。候選的作者序號只在政策快照內有效。

[即時摘要私訊](../application/channel-deliver-conversation-response.command.ts)缺少使用者識別時不讀取也不派送。讀取前後主體必須有效且相同才能帶出內容，改綁或解除後僅能核對原事件回執。平台接受不代表已讀。

附件解析從 pending 轉為 ready、excluded 或 blocked。無可用內容時排除，需修正配置時記錄受阻狀態，暫時失敗則保留 pending 供重試。診斷值只供顯示與記錄。原檔[歸檔](../application/channel-archive-attachment.command.ts)在下載前授權，發布交易內重新授權。儲存庫、所有者、歸屬世代、操作者任一不符或授權失效，均不得寫入。

確認來源由政策 ID、來源種類（message 或 candidate）、來源 ID 與版本共同識別。目的紀錄再固定所有者、Repository、歸屬世代及事項 ID。讀取、採納或後續操作若發現來源不符，須拒絕沿用，不能回退為尚未採納。原生事項沒有群組來源。[交易驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-conversation.test.ts)

訂閱、下次 UTC 時間槽與版本屬於政策世代。相同設定可辨認上一次版本的重送；收回、撤權、取消與租約過期都可能在派送前發生。私訊已被供應商接受時不能追回。派送的技術狀態與候選確認各有不同提交點。[訂閱決定](../domain/notification-daily-digest-digest-subscription.model.ts) · [排程用例](../application/channel-scheduled-digest.command.ts) · [交易、TTL 及重送](../../../../docs/design/line/conversation/architecture.md)

[摘要選取](../domain/notification-daily-digest-digest-items.model.ts)以時段在當前群組政策時區的曆日為準，未設定時採 UTC。提交時重讀有權查看的來源，排除已結項目。行程只取當日，待辦與提醒取無日期、到期或逾期項目。固定 UTC 排程不改變當地曆日。[跨日測試 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/daily-digest/digest-items.test.ts)

[根集合登記](firestore-collections.json) · [操作與驗收](ports.md)

### 已確認的日期與提醒

[日期與提醒](../domain/channel-confirmed-item-calendar-entry.model.ts)保留已確認對話的來源定位與歸屬世代。[操作](../application/channel-manage-calendar-entry.command.ts)透過[存取契約](../application/channel-calendar-entry-store.out-port.ts)讀寫，與原文、候選及政策快照分開保存。採納、改期、取消與完成的條件見[章程](../../collaboration/repository/CONTEXT.md#對話日期與提醒)。

### 交談快照內的模組邊界

| 模組決定                      | 所有者與判斷                                                                                                                                                                                                        | 不能拆開的提交或重驗                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| conversation 內分出來源與審核 | 以政策世代區隔快照，訊息及 Candidate 為根內實體。CandidateFields 是欄位值，抽取提案經領域規則比對、去重、產生版本。ConversationEvent 是渠道輸入的紀錄形狀，提交後的對外整合事件另需具名契約。                       | 收回或編輯使依賴的來源失效；人工決定與來源版本共同核對。外部解析不可持有交易。                        |
| 區分事項讀取與完成命令        | [confirmed-tools](../domain/channel-confirmed-item-confirmed-tools.model.ts) 依有效來源投影已確認事項。[移交命令](../application/channel-prepare-conversation-operation.command.ts)核對該訊息或候選的版本。 | 指定來源、世代、版本及類型才能將結案命令交給 Project 或本域的提醒用例。重送由目的域保留首次完成時間。 |
| 摘要時段歸入摘要訂閱          | [每日摘要時段](../domain/notification-daily-digest-digest-window.model.ts)供訂閱決策與排程用例共用。摘要從同一份已確認事項投影選取到期項目。                                                                              | 訂閱版次、游標與本期工作需一致；派送前還要重驗接收者及來源。游標、技術租約、已確認候選是三種狀態。    |

即時回答攜帶推論時的 Conversation 版次。私訊保留後若主體、綁定、政策或版次改變，停止發送。已接受的相同事件重送不再生成或派送。

[Citation](../domain/channel-conversation-citation.model.ts) 綁定政策、來源、時間、版本及逐字引文。歷史文字與命中的附件解析使用來源版次，未命中的窗口附件及舊快照使用整體快照版次。問答不寫回摘要。證據變更時拒絕舊回答。

評估以 Top 10 預期來源召回率、關鍵事實命中且引用完整正確的答對率、正確引用占比及無證據拒答率分開計算。撤權需零讀取證據，服務錯誤不算拒答。關鍵字命中不能證明語意正確。

確認紀錄引用候選版次與原始來源識別，人工修正不冒充聊天原文。

最新問題採七日半衰期，一般問題採六十日，以讀取範圍最新來源為基準並保留文字相關性下限。

五維二元 Embedding 以餘弦相似度補足價格、期限、負責人、會議與改期同義詞，未涵蓋一般語言推論。

政策可設定 aliases、memberAnswers 及 questionLimit。公開事項標題須以「公開：」起首，個人待辦比對管理者設定的姓名。每群一則本人私註與政策同時失效。

群組每日推論預算以 Bot、群組及 UTC 日為界，跨政策世代累計。可用額度扣除已結算及未決預留。當日授權與剩餘額度皆有效才能預留，晚到結算僅影響原日。金額採整數微美元。

回填依位置遞減，每次最多 100 筆，僅更新有效來源的衍生欄位。

政策明確開啟 semantic 才可使用 512 維 text-embedding-3-small。向量與來源同檔，版次或政策不符即失效。

公告候選保留「別名：簡稱=全名」及「規則：主題=內容」格式，不發布為一般公告。僅有有效來源且同鍵無衝突才可引用。

選單綁定 Bot、LINE 身分、本人與政策，十分鐘後失效。筆記刪除確認綁定版次，逾五分鐘及已處理事件拒絕。

歷史搜尋只使用當代有效文字，依完整片語、相符詞數、首次收集位置排序。附件名稱不代表附件內容。掃描範圍外可能仍有答案。

[ConversationEvidence](../domain/channel-conversation-evidence.model.ts) 以 Bot、群組、政策世代與訊息識別定位。首次接收配置單調遞增的位置及第 1 版。較新的編輯覆寫本文並遞增版本，位置不變。收回與人工刪除覆寫為無本文、無位置的收回標記，阻止重送復活。歷史保留最新有效版本與獲授權的附件類型及名稱。政策同時允許解析及媒體問答時，將最多 1000 字的解析文字與來源版次寫入同一筆證據，共用期限。編輯清除舊解析，收回清除內容。既有附件不回填，不保存原檔、問答結果或作者帳號。

窗口滿時移出最早可替換的訊息並清除舊摘要。審核項目、候選引用、待擷取與待處理或受阻的附件均保留。全滿且無可替換來源時僅寫歷史，不自動補跑 AI。既有政策在下次收集或刪除交易初始化可見窗口，先前未收集的訊息無法回補。政策到期即拒讀，Firestore TTL 非同步清除所有歷史及標記。

每個政策快照由 Conversation 單一寫入，lineConversations 的實體識別、政策世代和 lineConversationRevocations 的撤權收據沿用既有交易。綁定狀態須在交易內經具名查詢查核。Account 管理配對與能力窗口，Repository 管理群組打卡收據。

**相同欄位的不同規則。** 明示訊息和 AI 候選都檢查真實日曆日期。兩者共用 Core 的公曆日期驗證，但標記行程必須有日期，候選允許未知；明示報帳亦有 AI 候選未提供的幣別與金額。保留各自的輸入型別與來源身分，僅在投影時轉為可顯示的事項。[標記語法](../domain/channel-conversation-item.model.ts)

**邊界輸入。** [模型欄位與提案](../domain/channel-conversation-candidate.model.ts)以純型別描述，[Core](../../../core/time/time-calendar-day.core.ts) 驗證公曆日期，Conversation 決定哪些指令必須明示日期。[Valibot 輸入](../contracts/channel-conversation-candidate.schema.ts)服務人工操作及候選供應者；有無日期、待審與已確認仍由具名模型決定。

候選與訊息審核屬同一政策世代下的證據決定。[讀取投影](../application/channel-read-conversation-projections.query.ts)使用來源版次產生審核清單、工具識別與完成狀態。發布與核銷各由目的命令另行成立。

附件解析的來源版次採訊息識別加上來源時點。同一識別的新編輯形成新證據，舊解析不得回填。候選抽取取同一群組政策快照，並發版次失效時由現行用例重讀。模型只取得群內作者代號。[來源處理](../application/channel-process-conversation-sources.command.ts)

候選可在待審時改版。確認後，正式資源的日期、完成、取消、撤回和申報走各目的域，後續聊天推論不得改寫已確認的候選。來源撤回仍停止 Tools 與摘要披露。

### 綁定與交互

[Group Binding](../domain/channel-group-binding-resource-group.model.ts)記錄渠道群組、資源定位、歸屬世代、能力起點及修訂。[能力表](../domain/channel-group-binding-capabilities.model.ts)列出各種資源可啟用的動作。[能力判定](../domain/channel-group-binding-active-line-capability.model.ts)核對事件是否落在有效窗口。[Workforce](../../operations/application/workforce-group-check-in.command.ts)解析簽到簽退目標並記錄結果。

## LINE group work

A signed self mention opens a MINI App route scoped to a group. Neither a URL nor LINE group membership is an authorization grant. The authenticated subject and current resource scope are read again in the transaction. The group directory lists eligible resources only. The management directory uses binding management permissions. The work directory uses repository read permission or project owner management. Recheck current ownership generation, active binding, Bot presence, delivery revision and work version before a write.

| Action | Repository requirement | Transition |
| --- | --- | --- |
| 查詢進度 | Read | Read the current record |
| 填報進度 | Write | Start or update a report at 0–100%, or start a new cycle after acceptance |
| 交付 | Write | Reported at 100% → delivered |
| 質檢 | Maintain | Delivered → checked, or return to reporting |
| 驗收 | Admin | Checked → accepted, or return to reporting |

Project work uses the current project management authority. One active binding holds one current report. The current note and actor change at each step. The append-only binding change record keeps the actor, time, action and submitted values. Unbinding removes the current record. A new pairing must start fresh. Group replies must never contain work notes or resource lists.
