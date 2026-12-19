# Channel · ports

沿用 interaction.groupBinding.*、既有私聊配對及會話入口。推論在交易外，回寫前核對政策、綁定及證據版次。由 Resource 核准推論額度，Notification 裁定摘要訂閱。

[操作清冊](../../../../docs/development/operations.md) · [Oracle](../../../../docs/oracles/README.md)

## Intangible · AI 群組助理

[應用入口](contracts/application.ts) 透過 [Conversation Ports](application/ports/out/conversation-services/conversation) 使用來源授權、快照、媒體、模型及投遞。群組設定、LINE 事件與排程共用現行綁定與期限檢查。[操作輸入](contracts/operations/conversation.input.ts) 保留 Repository 作用域及既有動作名稱。跨來源寫入沿用同一交易。

### 群聊與證據

群聊契約由 Channel 持有。Repository 負責來源授權與公告採納。

| 能力與用例               | 操作者、資源、授權及狀態效果                                                                     | 模型／用例、入口或 Port                                                                                                                                                                            | Adapter／組裝與驗收                                                                                                                                                                                                                     |
| ------------------------ | ------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 收集、候選、把關及 Tools | 政策管理者按來源用途授權；編輯、確認與拒絕重驗候選版次及證據，舊世代停用與收回後的確認不得生效。 | [prepare-conversation-operation](application/commands/conversation-services/conversation/prepare-conversation-operation.ts) · [契約](contracts/operations/conversation.input.ts)                   | [接線](../../../infrastructure/persistence/channel/firestore/conversation.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-conversation.test.ts) |
| 摘要、附件解析與問答     | 政策允許才能讀取及解析證據。模型與 LINE I/O 在交易外，回答交付前查原文、引用及授權。             | [summarize-conversation](application/commands/conversation-services/conversation/summarize-conversation.ts) · [契約](application/ports/out/conversation-services/conversation/summary-provider.ts) | [接線](../../../bootstrap/operations/line-messaging/line-conversation.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/line-group-notifications.spec.ts)      |
| 每日私訊與結案           | 政策主體為本人設定或取消；系統工作依訂閱世代、窗口與當前來源選取未結事項。重送辨識同次派送。     | [scheduled-digest](application/commands/conversation-services/conversation/scheduled-digest.ts) · [契約](application/ports/in/conversation-services/conversation/conversation-operation.ts)        | [接線](../../../bootstrap/operations/line-messaging/conversation-digest.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-conversation.test.ts)   |

LINE 輸入以簽章及 isSelf 提及識別 Bot，先解析既有指令，剩餘不超過 300 字的問題沿用 conversation-ask。私訊交付重用 ConversationResponsePorts 與既有 Outbox，引用包含時間與原文片段。

conversation-ask 沿用 SummaryProvider 的問題分支，提供者須傳回各來源引文。Channel 在授權重讀後產生 citations，truncated 標示歷史掃描範圍。無可用內容時 summary 為 null。

舊版知識評估已退役，預設使用合成資料與固定回答器，設定 `LIVE_KNOWLEDGE_AI=1` 才呼叫付費 Provider。讀取量為記憶體 Evidence Port 回傳頁列與按 ID 要求筆數，p95 涵蓋合成操作，不能推算正式帳單。

[ConversationSourceStore](application/ports/out/conversation-services/conversation/source-processing.ts) 的 resolve 在同一交易核對政策、待解析訊息與時點，更新快照及授權證據。一般分頁不回傳解析文字。搜尋與交付前核對共用[有效來源投影](domain/conversation/media-evidence.ts)，附件只採用同版解析文字。

問答沿用快照授權與 revision 核對，確認紀錄直接回覆，不送模型。

排序使用來源 at，不以匯入順序推斷事件日期。

Evidence Store 的 lookup 以最多 20 個政策雜湊詞補查 60 筆，原始證據覆寫時一併更新。未回填的舊資料及截斷查詢不能保證完整。

conversation-note 以 text 覆寫本人私註，空字串清空。conversation-private-search 傳入 policyId、query、groups（最多三組 groupId 與 policyId），一次快照核對全部政策。問答預設每政策最多 100 次推論嘗試，首次付費呼叫前以交易預扣一次，失敗不退額。語意查詢預扣時計入展開後的問題長度，生成前再驗權並累加序列化輸入字元數，降級不再扣次。字元數不能直接換算為計費 token。

conversation-reindex 傳入 policyId，以下一個 before 續跑，無 before 即完成。搜尋補查最多三頁，每頁 60 筆。

conversation-reindex 帶 vectors=true 每次最多 16 筆，依 before 續跑。EmbeddingProvider 與 SemanticEvidenceReader 供問答交叉排名，失敗回退原搜尋。

沿用 CandidateProvider 與 conversation-review-candidate，人工編輯後再確認。規則只作直接回答，別名展開附確認引用。

一對一輸入我的群組、選擇群組 1、記一下 內容、我的筆記、更新筆記 內容、刪除筆記、確認刪除筆記、搜尋 詞、跨群搜尋 1,2 詞。選單限管理清單首頁 20 筆。

[合成驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/conversation-assistant.test.ts)預設模擬外部服務。重建驗收後，僅在已授權付費測試時才可 量測索引、問題向量與生成的毫秒及 token。LINE 收發與候選提案仍為模擬，端到端時間從已簽章的提問至 Webhook 完成。依各模型當期費率分計一般輸入、快取輸入與輸出，建索引另計。[固定八題 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/contract/conversation-vector.test.ts)以 `LIVE_VECTOR_FIXTURE=1 node --test tests/contract/conversation-vector.test.ts` 比較字串、本機向量、模型向量、融合的首位命中數。

隔離試行將上述開關改為 `LIVE_CONVERSATION_PILOT=1`，使用合成文字、真實候選與問答模型、Firebase Emulator 和 LINE Simulator。測試只確認符合預期且有來源的兩項提案，其他提案留待審核。交付時間不含先前擷取、審核和建索引。沒有驗證真實 LINE 裝置送達。

這兩種付費驗收共用 Box 使用者家目錄的 `.conversation-pilot.sqlite`，只存 UTC 日期與微美元金額。`PILOT_DAILY_MICRO_USD` 預設與最大值 500000（USD 0.50），0 停用。依[試行帳本 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/support/pilot-ledger.ts)交易預留單次模型上限，餘額不足即拒絕。單次生成最多輸出 1024 tokens，每批向量最多三筆。按回傳用量向上取整至微美元，快取視為原價，未知結果保留全額。單次生成須有至少 420669 微美元餘額，因此可能提早停止。重跑前核對 [GPT-4.1 mini](https://developers.openai.com/api/docs/models/gpt-4.1-mini) 與 [Embedding](https://developers.openai.com/api/docs/models/text-embedding-3-small) 價格。這項限制只涵蓋同一帳本下的上述測試，其他工具、正式服務與平台費用另計。

應用程式的 [DailySpend](application/ports/out/conversation-services/conversation/daily-spend.ts) 只讀寫同一交易中的 UTC 日額。[預留與結算](application/commands/conversation-services/conversation/daily-budget.ts)在每次模型呼叫前重驗群組政策與綁定，向量及互動問答另核對準備時的版本與主體。交易提交後才進行外部呼叫。已撤權仍可釋放既有預留的差額，無法新增預留。Firestore 集合 `lineConversationSpend` 以 Bot、群組與日期的雜湊定位，僅儲存日期與微美元合計。更換政策不重置當日用量。

`CONVERSATION_DAILY_MICRO_USD` 為每 Bot 每群每日上限，預設 500000，0 暫停。涵蓋問答、摘要、候選、建索引與查詢向量，不含附件辨識與轉錄。生成最多 4096 輸出 token，最壞預留 425584 微美元，向量按每筆 8192 token 預留。未回報用量與未知結果保留預留額。每次按標準費率向上取整，快取視為原價。模型或定價變動時同步核對 [計費換算](../../../infrastructure/integrations/openai/usage/calculate-cost.ts)。既有政策問答次數限制獨立計算。

舊版合成評估的線上模式 限已授權付費使用，與上述試行共用隔離帳本。固定前 50 題，撤權案例不計入模型延遲，未開啟時離線跑完整 100 題。

conversation-query 的 history 可帶 query 搜尋，不與 before 併用。先掃描最近 300 筆、額外讀取 1 筆判斷 truncated，回傳 matches 最多 10 筆，limit 可調低。

[ConversationEvidenceStore](application/ports/out/conversation-services/conversation/evidence-store.ts) 由 Channel 定義，與[快照](../../../infrastructure/persistence/channel/firestore/conversation.server.ts)共用交易。conversation-query 可帶 history 物件，須指定 policyId，limit 預設 20、上限 50。依首次收集位置遞減排序，下一頁沿用相同 policyId 及回傳的 before，不含該位置。只有仍具管理權及有效綁定的政策主體可讀，每頁獨立授權。

[SummaryProvider](application/ports/out/conversation-services/conversation/summary-provider.ts) 只接收訊息識別、時間、文字及必要的問題或既有摘要。[CandidateProvider](application/ports/out/conversation-services/conversation/candidate-provider.ts) 使用快照內作者序號，由 [AI Adapter](../../../adapters/out/integrations/conversation-providers.server.ts) 轉成模型代號。[ConversationResponsePorts](application/ports/out/conversation-services/conversation/response-delivery.ts) 分開主體查詢、摘要讀取與派送。[LINE Adapter](../../../adapters/out/messaging/line/conversation-response.server.ts) 區分拒絕與結果未確認，沿用原事件重送鍵。

[AttachmentArchive](application/ports/out/conversation-services/conversation/attachment-archive.ts) 取得具檔名的原始位元組，下載受阻時中止歸檔。[ConversationMediaProvider](application/ports/out/conversation-services/conversation/source-processing.ts) 將下載與解析分開，讓用例在送往模型前重讀來源。兩者由[附件 Adapter](../../../adapters/out/integrations/conversation-media.server.ts) 轉換供應商結果。

[審核與 Tools](application/queries/conversation-services/conversation/read-conversation-projections.ts) 消費 [ReadConversationRows](application/ports/out/conversation-services/conversation/read-conversation-rows.ts)。Bootstrap 在原有分頁與來源交易核對主體、政策、資源資格與綁定世代。設定、Webhook 和 Cron 沿用既有 URL，摘要派送前重新核對收件者及來源。[操作入口](../../../routes/api/line/group-notifications/route.ts) · [交付](application/commands/conversation-services/conversation/deliver-conversation-response.ts)

[模型](../../collaboration/repository/model.md) · [操作清冊](../../../../docs/development/operations.md)

[來源處理 Port](application/ports/out/conversation-services/conversation/source-processing.ts)分別提供有權快照、版次核對後的交易寫入、取檔、解析及受阻診斷。下載前、送往供應商前及寫回前都核對原來源。[來源處理用例](application/commands/conversation-services/conversation/process-conversation-sources.ts)

確認與目的域採納使用同一 Firestore 交易。Conversation 提供政策世代、來源種類、來源識別與版本，目的域各自驗證授權及適用規則。Tools 查詢和摘要重新核對來源資格與目的域狀態。Conversation 查詢負責合併目的域狀態及唯讀相容投影。目的端尚無正式資料時保留歷史確認，目的端拒絕或資源已失效時略過該筆。歷史資料在原有確認重送或結案時才採納。[目的域接線](../../../bootstrap/operations/line-messaging/conversation-tools.server.ts)

每日摘要接線傳入同一提交交易重讀的事項，由摘要用例核對收件者與版本，再由 Notification 依政策時區選取。[提交驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/application/conversation/scheduled-digest.test.ts)

### 群聊摘要

[分批入列](application/commands/conversation-services/conversation/enqueue-due-digests.ts)限制每次掃描量。[未結事項](../notification/domain/daily-digest/digest-items.ts)只依提交時已授權的項目、時段及政策時區篩選。Channel 的會話快照保管原文、摘要訂閱及游標，Notification 裁決摘要時段及項目，Bootstrap 在同一交易建立派送工作並推進游標。[時區驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/daily-digest/digest-items.test.ts)

### 渠道綁定與交互

| 能力與用例   | 操作者、資源、授權及狀態效果                                                                       | 模型／用例、入口或 Port                                                                                                            | Adapter／組裝與驗收                                                                                                                                                                                                                                 |
| ------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 管理群組綁定 | 具來源管理權的操作者用已驗簽事件產生的查核憑據選定資源、群組及能力。能力起點與綁定版本限制舊事件。 | [manage-line-group](application/commands/group-binding/manage-line-group.ts) · [契約](contracts/operations/group-binding.input.ts) | [接線](../../../infrastructure/persistence/channel/firestore/line-group-bindings.server.ts) · [驗收 (歷史)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-group-interaction.test.ts) |

[群組證據](domain/group-binding/group-evidence.ts)只接受較新的觀測，重送不得重開已核銷的憑據或回退離群時間。有效綁定查核供對話模組取得當前群組及在席。Repository 群組派送需要綁定識別、能力時點及在席證據，Group Binding 持有綁定設定及操作者。[狀態轉換](domain/group-binding/resource-group.ts)決定有效變更，無變更時不更新版本或記錄。啟用、停用與能力窗口由[入口測試](../../../../tests/properties/line-operations.test.ts)驗證。群組管理作用域查詢提供管理資格與資源世代。入口沿用群組設定與已驗簽 Webhook。[綁定查核](application/queries/group-binding/find-present-group-binding.ts)

## Private chat ownership

An active LINE principal issues a five-minute challenge. A private Telegram update presents it once to the configured bot. A second code must return to the same signed LINE principal within the original deadline. Account owns both the subject and bot/chat keys in accountChatLinks. Concurrent owners cannot confirm the same chat. Unlinking or account removal clears the reverse key. An expired pending key is reclaimable without allowing its previous owner to delete a newer mapping.

The private check-in preference stores the selected link generation. Rebinding does not refresh consent. A stale enable event cannot revive a revoked destination. Verify with the [cross-channel flow (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/line-review.test.ts) and [concurrent pairing test (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/telegram-receipts.test.ts).
