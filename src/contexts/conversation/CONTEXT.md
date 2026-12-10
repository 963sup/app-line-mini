# Conversation

**設計候選 · 核心子域「對話理解與證據把關」。** 讓有資格的人從可能修正或收回的群聊中判定「哪些話支持什麼意圖」，並在來源變動後知道哪個判斷仍可信。目標所有權為收集與用途政策、授權消息、解析證據、候選、審核決策和來源失效。群組作者提供證據，政策管理者授權用途，審核者判定候選，讀者在有效來源範圍內查閱。角色可由同一人擔任，資格各自檢查。

## 現行能力與證據

現行全部由 [Interaction](../interaction/CONTEXT.md) 擁有。LINE 訊息在有效綁定及政策世代內收集，選擇性下載並解析圖片、PDF、TXT 和語音，模型提出有引用的變更，Notifications 呈現人工決策，Tools 投影已確認事項。即時摘要、單群問答及每日摘要使用有限且授權的來源。撤權、來源收回、舊世代拒絕、快照大小及重送都有驗收案例。TXT 匯入目前只在裝置預覽。[用例接線](../../bootstrap/operations/line-messaging/line-conversation.server.ts) · [操作輸入](../interaction/contracts/operations/conversation.input.ts) · [交易與保存](../../../docs/design/line-conversation-architecture.md) · [整合](../../../tests/integration/line-conversation.test.ts) · [瀏覽器](../../../tests/browser/line-group-notifications.spec.ts) · [匯入預覽](../../app/features/interaction/conversation/chat-import.tsx)

## 邊界與交付

Interaction 供應外部群組、Bot 在席、綁定世代及交互路由。Account／IAM 與 Repository 分別供應身分、存取決策及真實資源歸屬。Conversation 的「確認」成立的是一次對話判定。Repository Issue、Schedule 正式行程、Finance 費用與 Knowledge 發布各由目的用例決定。Notification 可承接呈現及派送資格，現有摘要訂閱／游標仍依 Interaction。完整方向見 [Context Map](../domain-map.md#候選協作)。

**啟動條件。** 有一條具名來源或目的消費旅程需要獨立維護審核及失效語意，核定 Interaction → Conversation 的權威切換、舊世代與共存期間的單一寫入來源，並確認正式 Operation 相容性。第一個切片先以單群、單候選、一次人工決定與來源撤回驗收，沿用現有資料與授權語意。已有群聊功能不構成自行遷移資料的授權。

**獨立驗收。** 兩則訊息把週五改到週一，審核只成立一個版本。重送不重建，配合離群、撤銷與收回拒絕確認舊版。無關消息處理失敗時，其餘有效事項仍可見。跨群長期搜尋、歷史回填與原媒體歸檔暫緩。匯入何種作者證明可接受、是否引入群組之外的來源，待決。

**提升判定。** 保留為獨立 Bounded Context 候選。對話審核有自己的語言與失效規則，現行與舊世代群聊均由 Interaction 單一寫入。以同一來源世代的收集、抽取、把關及收回作為最小交接單位。[決策 0001](../../../docs/decisions/README.md#decision-0001)

**能力與事實邊界。** 本候選針對需獨立審核的來源意圖設計證據與人工決策。現有及舊世代群聊由 Interaction 提供與寫入，另案裁決才可能具名移交。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)
