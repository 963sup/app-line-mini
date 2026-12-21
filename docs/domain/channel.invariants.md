# 通訊端點與群組 · 不變量與驗收

驗收反例：解除綁定後重播已用證明，確認無法重新啟用舊能力。

[模組清冊](README.md) · [領域模型](channel.model.md) · [不變量](channel.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

## 決策條件

- **MUST** 端點配對、群組綁定、在席、能力窗口、會話政策、證據撤回與確認。IAM 仍驗證本人。
- **MUST NOT** 從快取、路徑或外部識別推定有效資格。
- **SHOULD** 驗證過期挑戰、重送、離群後再加入、撤回後索引命中、推論後來源版本改變。

<a id="ports"></a>

## 契約與驗收

沿用 interaction.groupBinding.*、既有私聊配對及會話入口。推論在交易外，回寫前核對政策、綁定及證據版次。Channel 核准自身的推論額度，Notification 裁定摘要訂閱。

### Intangible · AI 群組助理

[應用入口](../../src/contexts/communication/contracts/channel-application.api.ts) 透過 [Conversation Ports](../../src/contexts/communication/ports/outbound/channel-read-conversation-rows.out-port.ts) 使用來源授權、快照、媒體、模型及投遞。群組設定、LINE 事件與排程共用現行綁定與期限檢查。[操作輸入](../../src/contexts/communication/contracts/channel-conversation-input.schema.ts) 保留 Repository 作用域及既有動作名稱。跨來源寫入沿用同一交易。

<a id="ports-2"></a>

#### 群聊與證據

群聊契約由 Channel 持有。Repository 負責來源授權與公告採納。

| 能力與用例               | 操作者、資源、授權及狀態效果                                                                     | 模型／用例、入口或 Port                                                                                                                                                                                                    | Adapter／組裝與驗收                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| 收集、候選、把關及 Tools | 政策管理者按來源用途授權；編輯、確認與拒絕重驗候選版次及證據，舊世代停用與收回後的確認不得生效。 | [prepare-conversation-operation](../../src/contexts/communication/application/channel-prepare-conversation-operation.command.ts) · [契約](../../src/contexts/communication/contracts/channel-conversation-input.schema.ts) | [接線](../../src/contexts/communication/adapters/outbound/persistence/channel/firestore/channel-conversation.server.ts) |
| 摘要、附件解析與問答     | 政策允許才能讀取及解析證據。模型與 LINE I/O 在交易外，回答交付前查原文、引用及授權。             | [summarize-conversation](../../src/contexts/communication/application/channel-summarize-conversation.command.ts) · [契約](../../src/contexts/communication/ports/outbound/channel-summary-provider.out-port.ts)            | [接線](../../src/bootstrap/operations/line-messaging/line-messaging-line-conversation.server.ts)                        |
| 每日私訊與結案           | 政策主體為本人設定或取消；系統工作依訂閱世代、窗口與當前來源選取未結事項。重送辨識同次派送。     | [scheduled-digest](../../src/contexts/communication/application/channel-scheduled-digest.command.ts) · [契約](../../src/contexts/communication/contracts/channel-conversation-input.schema.ts)                             | [接線](../../src/bootstrap/operations/line-messaging/line-messaging-conversation-digest.server.ts)                      |

LINE 輸入以簽章及 isSelf 提及識別 Bot，先解析既有指令，剩餘不超過 300 字的問題沿用 conversation-ask。私訊交付重用 ConversationResponsePorts 與既有 Outbox，引用包含時間與原文片段。

conversation-ask 沿用 SummaryProvider 的問題分支，提供者須傳回各來源引文。Channel 在授權重讀後產生 citations，truncated 標示歷史掃描範圍。無可用內容時 summary 為 null。

[ConversationSourceStore](../../src/contexts/communication/ports/outbound/channel-source-processing.out-port.ts) 的 resolve 在同一交易核對政策、待解析訊息與時點，更新快照及授權證據。一般分頁不回傳解析文字。搜尋與交付前核對共用[有效來源投影](../../src/contexts/communication/domain/channel-conversation-media-evidence.vo.ts)，附件只採用同版解析文字。

問答沿用快照授權與 revision 核對，確認紀錄直接回覆，不送模型。

排序使用來源 at，不以匯入順序推斷事件日期。

Evidence Store 的 lookup 以最多 20 個政策雜湊詞補查 60 筆，原始證據覆寫時一併更新。未回填的舊資料及截斷查詢不能保證完整。

conversation-note 以 text 覆寫本人私註，空字串清空。conversation-private-search 傳入 policyId、query、groups（最多三組 groupId 與 policyId），一次快照核對全部政策。由 [questionBudget](../../src/contexts/communication/application/channel-question-budget.command.ts) 在每次交易重讀政策、版次、主體與授權，[recordQuestionUsage](../../src/contexts/communication/domain/channel-conversation.aggregate.ts) 裁決計數。見[問答扣次與失敗測試](../../tests/properties/properties-conversation-accounting.test.ts)。問答預設每政策最多 100 次推論嘗試，首次付費呼叫前以交易預扣一次，失敗不退額。語意查詢預扣時計入展開後的問題長度，生成前再驗權並累加序列化輸入字元數，降級不再扣次。字元數不能直接換算為計費 token。

conversation-reindex 傳入 policyId，以下一個 before 續跑，無 before 即完成。搜尋補查最多三頁，每頁 60 筆。

conversation-reindex 帶 vectors=true 每次最多 16 筆，依 before 續跑。EmbeddingProvider 與 SemanticEvidenceReader 供問答交叉排名，失敗回退原搜尋。

沿用 CandidateProvider 與 conversation-review-candidate，人工編輯後再確認。規則只作直接回答，別名展開附確認引用。

一對一輸入我的群組、選擇群組 1、記一下 內容、我的筆記、更新筆記 內容、刪除筆記、確認刪除筆記、搜尋 詞、跨群搜尋 1,2 詞。選單限管理清單首頁 20 筆。

應用程式的 [DailySpend](../../src/contexts/communication/ports/outbound/channel-daily-spend.out-port.ts) 只讀寫同一交易中的 UTC 日額。[預留與結算](../../src/contexts/communication/application/channel-daily-budget.command.ts)在每次模型呼叫前重驗群組政策與綁定，向量及互動問答另核對準備時的版本與主體。交易提交後才進行外部呼叫。已撤權仍可釋放既有預留的差額，無法新增預留。Firestore 集合 `lineConversationSpend` 以 Bot、群組與日期的雜湊定位，僅儲存日期與微美元合計。更換政策不重置當日用量。

`CONVERSATION_DAILY_MICRO_USD` 為每 Bot 每群每日上限，預設 500000，0 暫停。涵蓋問答、摘要、候選、建索引與查詢向量，不含附件辨識與轉錄。生成最多 4096 輸出 token，最壞預留 425584 微美元，向量按每筆 8192 token 預留。未回報用量與未知結果保留預留額。每次按標準費率向上取整，快取視為原價。模型或定價變動時同步核對 [計費換算](../../src/infrastructure/integrations/openai/usage/openai-calculate-cost.protocol.ts)。既有政策問答次數限制獨立計算。

conversation-query 的 history 可帶 query 搜尋，不與 before 併用。先掃描最近 300 筆、額外讀取 1 筆判斷 truncated，回傳 matches 最多 10 筆，limit 可調低。

[ConversationEvidenceStore](../../src/contexts/communication/ports/outbound/channel-evidence-store.out-port.ts) 由 Channel 定義，與[快照](../../src/contexts/communication/adapters/outbound/persistence/channel/firestore/channel-conversation.server.ts)共用交易。conversation-query 可帶 history 物件，須指定 policyId，limit 預設 20、上限 50。依首次收集位置遞減排序，下一頁沿用相同 policyId 及回傳的 before，不含該位置。只有仍具管理權及有效綁定的政策主體可讀，每頁獨立授權。

[SummaryProvider](../../src/contexts/communication/ports/outbound/channel-summary-provider.out-port.ts) 只接收訊息識別、時間、文字及必要的問題或既有摘要。[CandidateProvider](../../src/contexts/communication/ports/outbound/channel-candidate-provider.out-port.ts) 使用快照內作者序號，由 [AI Adapter](../../src/contexts/communication/adapters/outbound/integrations/integrations-conversation-providers.server.ts) 轉成模型代號。[ConversationResponsePorts](../../src/contexts/communication/ports/outbound/channel-response-delivery.out-port.ts) 分開主體查詢、摘要讀取與派送。[LINE Adapter](../../src/contexts/communication/adapters/outbound/messaging/line/messaging-conversation-response.server.ts) 區分拒絕與結果未確認，沿用原事件重送鍵。

[AttachmentArchive](../../src/contexts/communication/ports/outbound/channel-attachment-archive.out-port.ts) 取得具檔名的原始位元組，下載受阻時中止歸檔。[ConversationMediaProvider](../../src/contexts/communication/ports/outbound/channel-source-processing.out-port.ts) 將下載與解析分開，讓用例在送往模型前重讀來源。兩者由[附件 Adapter](../../src/contexts/communication/adapters/outbound/integrations/integrations-conversation-media.server.ts) 轉換供應商結果。

[審核與 Tools](../../src/contexts/communication/application/channel-read-conversation-projections.query.ts) 消費 [ReadConversationRows](../../src/contexts/communication/ports/outbound/channel-read-conversation-rows.out-port.ts)。Bootstrap 在原有分頁與來源交易核對主體、政策、資源資格與綁定世代。設定、Webhook 和 Cron 沿用既有 URL，摘要派送前重新核對收件者及來源。[操作入口](../../src/interfaces/routes/api/line/group-notifications/route.ts) · [交付](../../src/contexts/communication/application/channel-deliver-conversation-response.command.ts)

[來源處理 Port](../../src/contexts/communication/ports/outbound/channel-source-processing.out-port.ts)分別提供有權快照、版次核對後的交易寫入、取檔、解析及受阻診斷。下載前、送往供應商前及寫回前都核對原來源。[來源處理用例](../../src/contexts/communication/application/channel-process-conversation-sources.command.ts)

確認與目的域採納使用同一 Firestore 交易。Conversation 提供政策世代、來源種類、來源識別與版本，目的域各自驗證授權及適用規則。Tools 查詢和摘要重新核對來源資格與目的域狀態。Conversation 查詢負責合併目的域狀態及唯讀相容投影。目的端尚無正式資料時保留歷史確認，目的端拒絕或資源已失效時略過該筆。歷史資料在原有確認重送或結案時才採納。[目的域接線](../../src/bootstrap/operations/line-messaging/line-messaging-conversation-tools.server.ts)

每日摘要接線傳入同一提交交易重讀的事項，由摘要用例核對收件者與版本，再由 Notification 依政策時區選取。

#### 群聊摘要

[分批入列](../../src/contexts/communication/application/channel-scheduled-digest.command.ts)限制每次掃描量。[未結事項](../../src/contexts/communication/domain/notification-daily-digest-digest-items.service.ts)只依提交時已授權的項目、時段及政策時區篩選。Channel 的會話快照保管原文、摘要訂閱及游標，Notification 裁決摘要時段及項目，Bootstrap 在同一交易建立派送工作並推進游標。

#### 渠道綁定與交互

| 能力與用例   | 操作者、資源、授權及狀態效果                                                                       | 模型／用例、入口或 Port                                                                                                                                                                           | Adapter／組裝與驗收                                                                                                            |
| ------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 管理群組綁定 | 具來源管理權的操作者用已驗簽事件產生的查核憑據選定資源、群組及能力。能力起點與綁定版本限制舊事件。 | [manage-line-group](../../src/contexts/communication/application/channel-manage-line-group.command.ts) · [契約](../../src/contexts/communication/contracts/channel-group-binding-input.schema.ts) | [接線](../../src/contexts/communication/adapters/outbound/persistence/channel/firestore/channel-line-group-bindings.server.ts) |

[群組證據](../../src/contexts/communication/domain/channel-group-binding-group-evidence.vo.ts)只接受較新的觀測，重送不得重開已核銷的憑據或回退離群時間。有效綁定查核供對話模組取得當前群組及在席。Repository 群組派送需要綁定識別、能力時點及在席證據，Group Binding 持有綁定設定及操作者。[狀態轉換](../../src/contexts/communication/domain/channel-group-binding-resource-group.aggregate.ts)決定有效變更，無變更時不更新版本或記錄。啟用、停用與能力窗口由[入口測試](../../tests/properties/properties-line-operations.test.ts)驗證。群組管理作用域查詢提供管理資格與資源世代。入口沿用群組設定與已驗簽 Webhook。[綁定查核](../../src/contexts/communication/application/channel-find-present-group-binding.query.ts)

### Private chat ownership

An active LINE principal issues a five-minute challenge. A private Telegram update presents it once to the configured bot. A second code must return to the same signed LINE principal within the original deadline. Account owns both the subject and bot/chat keys in accountChatLinks. Concurrent owners cannot confirm the same chat. Unlinking or account removal clears the reverse key. An expired pending key is reclaimable without allowing its previous owner to delete a newer mapping.

The private check-in preference stores the selected link generation. Rebinding does not refresh consent. A stale enable event cannot revive a revoked destination.

## Channel 驗收限制

- **MUST** 配對須通過時間與世代檢查。在席不能授予來源存取權。撤回或過期證據不可因索引、摘要或重新綁定恢復。
- **MUST NOT** 在 Domain 直接查詢資料庫、系統時鐘或傳輸服務。
- **SHOULD** 對照[模型](channel.model.md#model)驗證過期挑戰、重送、離群後再加入、撤回後索引命中、推論後來源版本改變。

## Confirmed items

- **MUST** Verify the correspondence between the confirmation date and original evidence.

## Group conversation evidence

- **MUST** Derive pending-confirmation recipients and summary cache validity from the same source version. After inference, recheck policy, version, group binding, and private-message recipients.
- **MUST NOT** Let the persistence layer independently determine pending-confirmation eligibility, reuse invalid summaries, or call the model within a retried transaction.

## Group binding

群組工作沿用綁定的版次與在席證據。[查詢](../../src/contexts/communication/application/channel-resolve-line-resource.query.ts)先驗資格及資源世代再讀名稱。Project 沿用管理權。Repository 的讀、填報與交付、質檢與退回、驗收分別要求可讀、寫入、維護、管理存取，封存後只讀。[命令](../../src/contexts/communication/application/channel-manage-line-group.command.ts)在同一交易檢查有效綁定、工作版本和輸入，成功才同時暫存工作與異動紀錄。退回回到填報，保留進度。詳見[階段與權限法則](../oracles/channel/group-work.md)及[拒絕與回讀案例](../../tests/properties/properties-line-work.test.ts)。

- **MUST** Check pairing at the source decision time, including Bot departure and redelivery. Verify that rebinding never restores the old capability window.
- **MUST NOT** Infer a person's identity or resource authority from group presence. See the [verification cases](channel.model.md#domain-group-binding-cases) and [domain model](iam.model.md#model).

- **MUST** Channel 的[群組互動](../../src/contexts/communication/application/channel-group-check-in.command.ts)在同一交易重驗在席、能力窗口、來源授權、綁定世代及唯一目標，互動收據與待回覆工作同時暫存；只委由 Workforce 決定實際休息異動。重送不能再次委派或寫入。見[群組互動驗收](../../tests/properties/properties-line-work.test.ts)。
