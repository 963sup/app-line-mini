# LINE Conversation 操作

Conversation 從兩個參考專案採用群組摘要、私訊交付及來源引用的做法。Conversation 維護用途政策及快照，沿用 Account 綁定、Firebase 持久化與 LINE 整合。 [私訊摘要參考](https://github.com/kkdai/LINE-Bot-ChatSummarizer) · [結構化摘要與來源引用參考](https://github.com/kiras0518/Line-Summary-Bot)

## 啟用與停用

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A["有管理權的 Owner 將 Bot 群組綁定未封存組織 Repository"]
    A --> B["告知用途、AI 提供者、涉及文字的成員、期限及撤銷方式"]
    B -->|取得明確授權| C["逐項填授權用途、成員 LINE user ID、公告或授權紀錄 ID"]
    C --> D["伺服器設 OPENAI_API_KEY；以既有 Firebase 工作階段送 POST /api/line/group-notifications"]
```

綁定依[群組操作](group-integration.md#使用者操作)。下例適用於文字摘要及問答，識別須換成實際值。

```json
{
  "action": "conversation-enable",
  "resource": { "kind": "Repository", "id": "<repository-id>" },
  "groupId": "C00000000000000000000000000000000",
  "destination": "U00000000000000000000000000000000",
  "membersNotifiedAndAuthorized": true,
  "notice": "群組公告與成員授權紀錄識別",
  "retentionHours": 24,
  "authors": ["U11111111111111111111111111111111"]
}
```

群組識別來自已驗簽查核，`destination` 是 Webhook 的 Bot user ID。伺服器信任資源管理者提交的告知與授權確認；LINE 事件沒有提供本功能適用的逐人成員同意欄位。相同 Bot 和群組同一時間只能綁定一份收集政策。取代仍有效的政策前先停用。政策已到期或舊綁定失效時，經授權的新綁定可直接開啟新世代，原快照與衍生資料隨交易覆寫。

| `action`                        | 操作                                                                                                     |
| ------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `conversation-enable`           | 啟用一個 1 至 168 小時的固定窗口，從啟用時收集。                                                         |
| `conversation-disable`          | 帶入查詢所得的 `policyId` 移除該世代快照。舊世代與現存政策不同時回 409。下一次啟用需有新授權與告知紀錄。 |
| `conversation-delete-message`   | 加 `messageId` 刪除內容，保留最小標記並使快取摘要失效。                                                  |
| `conversation-summary`          | 手動增量摘要，回傳結構化主題及來源 ID。                                                                  |
| `conversation-query`            | 回傳政策 ID、摘要、收集與覆蓋數，媒體政策另含各來源的解析狀態。                                          |
| `conversation-retry`            | 管理者以目前 `policyId` 恢復尚未完成的解析與候選工作。                                                   |
| `conversation-ask`              | 帶 `question` 查問可用證據，回傳含來源 ID 的回答。                                                       |
| `conversation-confirm`          | 依 `policyId`、`messageId`、`sourceVersion` 確認明確送審的訊息。                                         |
| `conversation-review-candidate` | 以 policyId、candidateId、revision 與 decision 修改、拒絕或確認候選；舊版本回傳 409。                    |
| `conversation-review-inbox`     | 由目前工作階段讀取仍可審核的候選與來源引用。                                                             |
| `conversation-tools`            | 由目前工作階段讀取已確認且仍可查閱的工具投影。                                                           |

收件匣與工具查詢依已驗證的身分定位可讀來源，前端傳入 `expectedSubject` 防止帳戶切換。其餘群組操作除各自欄位外送出 `action`、`resource`、`groupId`、`destination`。也可在 LINE 群組原生標註 Bot 並輸入「群組摘要」。結果私訊給已驗證的管理者，群組只收到狀態。LINE 私訊可能受官方帳號好友關係限制。

## 邊界與驗收

<a id="diagram-02"></a>

```mermaid
flowchart TD
  LINE --> Signed[Webhook 驗簽]
  Signed --> Policy[來源授權和收集政策]
  Policy --> Store[Conversation 快照]
  Store --> Op[手動摘要操作]
  Op --> AI[AI Provider Port]
  AI --> Review[來源引用、授權與版本重查]
  Review --> Store
  Store --> Query[授權查詢]
  Query --> DM[LINE 私訊]
```

收集接受白名單成員、非標註、最多 1000 字的文字，每份快照最多 100 則。編輯必須對應已收集來源；編輯、刪除與收回使舊摘要失效。容量滿時可先摘要，其後需在政策窗口結束或撤銷後重新啟用。自動私訊摘要另需下方的每日訂閱授權。版本比對防止較慢的 AI 回應覆蓋新資料；提供者失敗或版本衝突後，可以重送原操作。LINE 以事件 ID 導出的 retry key 防止重複私訊。

Firestore `lineConversations` 為 Conversation 所有，以 Bot 與群組識別定位。到期立即阻止讀取及處理，實體清理由配置的 Firestore TTL 非同步執行。授權或綁定失效時立即阻止讀取及生成，收到下一事件時清除失效快照，否則由 TTL 清除。摘要提供者使用 `store: false`；仍須依部署的 OpenAI 資料處理設定確認外部保存政策。已送達 LINE 的訊息由平台管理。

```sh
pnpm firebase:exec 'node --test tests/integration/line-conversation.test.ts tests/integration/webhook.test.ts'
node --test src/contexts/repository/tests/domain/conversation/conversation.test.ts
```

Emulator 使用替身提供者及 LINE 客戶端驗證回覆。正式 LINE 私訊、AI 憑證與 Firestore TTL 實際清除需部署驗收。

[輸入契約](../../../../src/contexts/repository/contracts/operations/conversation.input.ts) · [摘要用例](../../../../src/contexts/repository/application/commands/conversation/summarize-conversation.ts) · [資料治理](../../../design/line/group/message-policy.md)

## 在通知收件匣確認群組事項

啟用收集政策後，列入政策的作者在綁定群組傳送「待確認：核對日期」（一般文字，不需標註機器人）。政策管理者登入 MINI App 的 Notifications，於 Inbox 的「群組待確認事項」按「確認」。確認後該筆移出待確認清單。同一事件重送維持原決定。來源收回後無法確認舊版本。收件匣從 [Conversation](../../../../src/contexts/repository/application/queries/conversation/read-conversation-projections.ts) 讀取待確認事項與來源證據，並依目前政策與 [Content 的群組綁定](../../../../src/contexts/repository/CONTEXT.md) 重新查核讀取資格，不另存通知本文。

## 群組文字與已確認事項

已確認事項時間軸位於首頁。導覽保留目前帳戶及團隊，直接管理正式事項仍以使用者在操作頁選定的儲存庫及伺服器查得的當前資格為準。對話行程和提醒由 Content 的對話模組持有，待辦歸 Project，公告歸 Content，報銷歸 Finance。聊天記錄匯入頁位於 `/chat-import`。經授權匯入的群組附件原檔位於對應儲存庫的 Content → Files。各操作繼續使用來源用例的狀態、交易與既有事件。群組綁定由帳戶或儲存庫設定管理。[直接操作驗收](../../../../tests/e2e/line-group-notifications.spec.ts)

收集政策允許的作者可在綁定群組傳送下表格式，在 Notifications 確認後，政策管理者可在首頁時間軸查看已確認事項。各頁沿用來源的保留期限、編輯與收回規則。編輯後需重新確認。月曆的「未來 90 天議程」依日期列出從裝置本地今天起 90 個日曆日內的已確認事項，再按一次可回到原本選取的日子。時間軸彙整已確認的這五類事項，有日期的依指定日，其餘依訊息日。

| 群組文字範例              | 對應畫面                        |
| ------------------------- | ------------------------------- |
| 待辦：核對報價            | 待辦                            |
| 行程：2026-12-15 材料驗收 | 月曆、時間軸                    |
| 公告：集合地點改到二樓    | 公告                            |
| 提醒：2026-12-14 準備文件 | 提醒清單、月曆                  |
| 報帳：TWD 180.50 車資     | 報帳明細，亦接受 USD 或整數 JPY |

提醒提供日期與未結清單，政策管理者可另行訂閱每日私訊。財務核銷與歷史回填仍待實作。文字格式只處理明確送審的來源，摘要沿用既有群組摘要入口。

以「@機器人 問答：集合地點在哪裡？」向同一群組可用的來源提問，回答僅私訊提問者並附來源 ID。問答沿用摘要的提供者與交易前後核對，回答不覆寫摘要。聊天匯入工具可在本機預覽 LINE TXT 的日期、時間、暱稱與多行內容。預覽不將暱稱當成已授權作者，也不寫入群組記錄。

若群組告知與授權涵蓋附件的類型及檔名，在啟用政策時傳入 `collectAttachmentMetadata: true`。預設只收文字。已授權作者的圖片、語音、PDF 與其他檔案事件可進入把關，確認後可在首頁時間軸查閱。此路徑只登記附件類型和可取得的檔名，沿用收回與期限，不下載或送往 AI。

儲存庫 Owner 若要將新附件原檔保存至 **Content → Files**，須在告知中載明儲存庫讀者可下載、正式檔案的保存方式，以及授權的作者與期間。以同一個 `conversation-enable` 入口傳入 `archiveAttachmentsToFiles: true`，並確認 `membersNotifiedAndAuthorized: true`。接收範圍沿用既有的群組綁定、組織儲存庫、授權作者及有效期間。只匯入 LINE 託管且符合 Files 4 MiB 上限的新附件。收回、撤權、到期或解除綁定會阻止尚未提交的匯入。已提交的正式檔案依 Content 與儲存庫的權限管理。

## 自然語言候選

取得成員對 AI 抽取、用途及來源保存的授權後，在既有 `conversation-enable` 操作加入 `candidateTimeZone`，例如 `Asia/Taipei`。使用 IANA 時區，依各則訊息的發送日解讀相對日期。服務端需要配置可呼叫 Responses API 的 OpenAI 金鑰。

一般群聊先依 Conversation 的收集政策處理。到 Notifications 查閱候選與各則來源引用，編輯可修改類型、標題、日期及負責人，儲存後仍需確認。拒絕後不再列入把關。確認後可在首頁時間軸查閱。日期未知的行程不占月曆日期。過期畫面若收到 HTTP 409，重新讀取最新候選後再操作。

驗收使用專用合成群組、隔離的 Firebase Emulator 和真實 OpenAI。提供測試用金鑰後可執行：

```sh
LIVE_CONVERSATION_AI=1 pnpm firebase:exec "pnpm exec playwright test tests/e2e/line-group-notifications.spec.ts -g '真實 OpenAI'"
```

測試透過簽章 Webhook 送入寒暄、行程及改期，核對人工把關、月曆和時間軸。正式 LINE 真機的事件傳遞仍需另外驗收。

容量回歸使用 `pnpm firebase:exec "node --test tests/integration/line-conversation.test.ts"`。案例以群組上限寫入，再反轉訊息順序並重讀所有候選，驗證位元組引用仍還原至相同訊息。查閱生產負載時應量測每個活躍群組的快照大小、交易重試、模型重送次數及 TTL 刪除延遲；本機量測見[群組快照容量與競爭](../../../design/line/conversation/architecture.md#群組快照容量與競爭)。

## 讓群組附件進入人工把關

1. 在組織儲存庫的「設定 → 群組」開啟「LINE 群組整合」並完成綁定，確認畫面顯示該群組已啟用。先取得作者對原文保存、送往 OpenAI 解析及人工把關用途的授權，告知保留期限。
2. 政策管理者以既有已登入的群組設定 API 啟用政策。沿用上方 `conversation-enable` 範例，加入 `"processAttachmentContent": true` 和 `"candidateTimeZone": "Asia/Taipei"`。單獨啟用 `collectAttachmentMetadata` 只登記附件供人工查閱。已有有效政策時回傳衝突；切勿為測試而停用擁有真實訊息的政策，停用會刪除快照。
3. 配置具有 Messaging API 內容讀取能力的 `LINE_CHANNEL_ACCESS_TOKEN`、Webhook 驗簽用 `LINE_CHANNEL_SECRET`，以及可使用 Responses 和音訊轉錄的 `OPENAI_API_KEY`。圖像與 PDF 沿用 `OPENAI_VISION_MODEL`（預設 `gpt-4.1-mini`），音訊使用 `gpt-4o-mini-transcribe`。LINE Developers 的 Messaging API 頁面需開啟 Webhook redelivery，使暫時失敗的群組事件可再送達。 [取得 LINE 內容](https://developers.line.biz/en/reference/messaging-api/#get-content) · [Webhook 重送](https://developers.line.biz/en/docs/messaging-api/receiving-messages/#webhook-redelivery)
4. 已授權作者在相同群組以一般文字提出行程，再傳圖片補充日期、TXT 檔補充負責人、語音更正日期。可辨識 PNG、JPEG、WebP、PDF，以及 WAV、MP3、MP4 容器的語音；純文字附件限 UTF-8 的 `.txt`。每次下載限 8 MiB，解析結果限 1,000 個 UTF-16 碼元。過長內容整筆排除，避免一段截斷文字變成完整交辦。
5. 開啟 Notifications → Inbox → 群組待確認事項。逐則核對時間、作者、原文或解析引用及媒體訊息 ID，可先編輯再確認。確認後到月曆或首頁時間軸查閱。收回語音後，舊決定立即失效，剩餘來源需重新把關。
6. 沒有待審項目時，以同一管理者呼叫 `conversation-query`。已開啟媒體處理的政策另回傳 `media`，可依 ID 查[解析狀態與重試條件](#附件與候選重試)。先核對授權、綁定與作者名單。外部 URL 不會下載。來源已收回或政策失效時，舊模型結果無法提交；可用原有管理操作刪除無法解析的來源。

跨來源驗收使用前節的真實模型指令，包含暫時下載失敗後重送、並發語音、四則來源共同引用、人工修正、重複確認、月曆與時間軸重讀、收回後重新判定及 PDF 辨識。LINE 平台在測試中只提供合成來源檔，需真機另驗成員告知、媒體格式與保留期內的實際下載及收回。

### 恢復待處理來源及查問附件

政策管理者沿用已登入的 `POST /api/line/group-notifications` 及相同 `resource`、`groupId`、`destination`。

1. 送 `{"action":"conversation-query"}` 取得有效政策的 `policyId`。
2. 媒體下載或模型呼叫暫時失敗時送 `{"action":"conversation-retry","policyId":"查詢回傳的 UUID"}`，等待完成再查狀態。已完成不重建候選，過期或政策世代不符須重查，`media` 的 `excluded` 表示已排除，不可強制收集。

成員告知及授權另外涵蓋「管理者使用解析文字問答」時，在新政策同時指定 `processAttachmentContent: true`、`candidateTimeZone` 及 `includeMediaInAnswers: true`。政策管理者可以在群組標註機器人輸入「問答：辦公室為什麼關閉？」或從相同 HTTP 入口送出 `conversation-ask` 與 `question`。對照回傳主題的 `sources` 與公告附件 ID；收回唯一支持答案的附件後，再問應無可用答案。此問答不修改已儲存摘要。既有政策保持原有用途。

## 每日摘要、未結事項與結案

政策管理者須已綁定組織 Repository。政策須涵蓋下次 UTC 03:00（例如設 48 小時），並完成每日文字摘要與未結事項私訊的成員告知及授權。一般群聊 AI 抽取另需 `candidateTimeZone`。

<a id="diagram-03"></a>

```mermaid
flowchart TD
    A[作者在綁定群組交辦] --> B[管理者在 Notifications → Inbox → 群組待確認事項核對原文並確認]
    B --> C["首頁 → 個人待辦 → /tasks"]
    D[明確送審的提醒] --> E["提醒頁 /reminders"]
    C & E -->|結案| F[查看已結案]
    F -->|同版本重送| G[保留首次結案時間]
```

### 每日私訊

提醒頁「每日群組摘要與提醒 · 群組 ID」列出本人管理且政策有效的群組。無已確認事項或最後來源已收回仍可管理。填入本帳戶連結的 LINE 使用者 ID 與成員授權紀錄，按「啟用每日私訊」。收件人須為政策管理者本人且註冊有效。「取消每日私訊」立即使待送工作失效。

- UTC 03:00 切分前 24 小時文字，首期從訂閱生效起算。業務日採候選時區，預設 UTC。
- 私訊列群組、Repository、實際窗口、AI 整理及來源訊息 ID。原對話提案僅列 AI 整理。另列最多五筆正式未結事項或當日行程及總數。無文字也無到期／未結事項時不傳。
- 無日期待辦提醒至結案，有日期待辦與提醒列到期及逾期項，行程限當日。每次派送前重驗本人、授權、綁定、期限與來源。已送達 LINE 的訊息無法追回。

### 操作契約

沿用已驗證的 `POST /api/line/group-notifications`、`resource`、`destination`、`groupId`，切換工作階段帶 `expectedSubject`。

- `conversation-tools` 加 `includeDigestGroups: true` 讀本人有效政策，提醒頁按群組需要載入設定。
- `conversation-digest-settings` 讀 `policyId`、訂閱 `version` 與 `nextAt`。`conversation-set-digest` 帶 ID、版本、`recipient` 和 `notice`，取消設 `recipient: null`。版本過期回 409，重查再決定。
- `conversation-complete-item` 帶 `conversation-tools` 回傳的 `origin`、`itemId`、`sourceVersion`、`policyId`。拒絕未確認、失效或其他資源的候選。

### 部署與排程

部署需要有效的 `CRON_SECRET`、LINE push 權限、對應的已連結 LINE 帳戶及 OpenAI 設定。部署既有 Firestore 索引及 TTL 設定。受保護的 `GET /api/internal/retry-repository-events` 使用 `Authorization: Bearer <CRON_SECRET>`。UTC 03:00 切分每日摘要窗口。Vercel Hobby 暫用每日排程 `0 3 * * *`（台北時間 11:00 至 11:59 觸發）。日後方案支援更高頻率時，可將 `vercel.json` 的 `schedule` 改回 `*/15 * * * *`，每 15 分鐘接續派送與重試。每次最多處理 60 個到期期別及 20 筆 LINE 派送。未處理期別保留原游標，同一期內可用原排程入口接續。Cron 的 HTTP 200 表示本次掃描已返回；查該時間槽的 `lineDeliveries.state` 判定 LINE 是否已接受，以 `accepted` 為準。登入帳戶密碼及查詢字串都無法授權此操作。部署與實際 LINE 好友可達性須獨立驗收。

```sh
LIVE_CONVERSATION_AI=1 pnpm firebase:exec "pnpm exec playwright test tests/e2e/line-group-notifications.spec.ts -g '每日群組摘要'"
```

## 診斷與重送

摘要派送結果不明時，用原請求指紋判讀回應。圖中的「待核對」代表診斷階段。

<a id="diagram-04"></a>

```mermaid
stateDiagram-v2
    state "固定收件人與訊息指紋" as Prepared
    state "已送出請求" as Sent
    state "待核對" as Unknown
    state "重讀授權與來源" as Check
    [*] --> Prepared
    Prepared --> Sent
    Sent --> accepted : 同指紋成功或同指紋 409 附接受憑據
    Sent --> Unknown : 尚無接受憑據
    Unknown --> Check : 準備重試
    Check --> unconfirmed : 內容或資格已變
    Check --> Sent : 仍合資格且指紋相同，依協定重試
```

### 附件與候選重試

同一政策下，已授權解析的單筆附件依[來源模型](../../../../src/contexts/repository/domain/conversation/conversation.ts)變更狀態。收回或政策失效後不能用舊結果還原來源。

<a id="diagram-05"></a>

```mermaid
stateDiagram-v2
    state "待解析 pending" as P
    state "排除 excluded" as X
    state "受阻待查 blocked" as B
    state "就緒 ready" as R
    [*] --> X : 外部來源、已知超限或不支援的檔名
    [*] --> P : 通過收集時的附件檢查
    P --> P : 暫時失敗，保留待重送
    P --> B : 缺少憑證或服務錯誤待查
    B --> P : 同一政策的管理者重試
    P --> X : 無內容、超限、格式不符或來源不可取
    P --> R : 有效解析文字通過交易重驗
```

[同批離群、收回與收集交易](../../../design/line/conversation/architecture.md#資料流與提交點)完成後，若有群組 ID 查核，先回覆再按群組處理來源。

<a id="diagram-06"></a>

```mermaid
flowchart TD
    C["依原政策世代逐一處理本群開始時待解析的附件"]
    C -->|交易外下載或解析暫時失敗| D["保留失敗來源，繼續其他附件"]
    C -->|附件處理完畢| E{"有待抽取來源與候選時區？"}
    D -->|其餘附件處理完畢| E
    E -->|是| F["交易外推論，交易內比對快照版本"]
    F -->|第一次版本不符| E
    F -->|第二次版本不符且仍待抽取| R["保留待處理來源，回傳可重送失敗"]
    F -->|已寫回或已無待抽取來源| G{"有附件暫時失敗？"}
    E -->|否| G
    G -->|有| R
    G -->|無| H["完成本群來源處理"]
```

[每次處理](../../../../src/contexts/repository/application/commands/conversation/process-conversation-sources.ts)的候選推論最多兩次。版本不符就捨棄該次結果。後到來源由其事件接續。平台重送與管理者重試均重驗當前授權。`media` 的 `blocked` 附安全 HTTP 狀態或缺少憑證標記，未知 HTTP 400 保留查核。修正配置後由政策管理者[重試](#恢復待處理來源及查問附件)。

### 停用與回執

Conversation 停用時同交易刪除快照並寫入 `lineConversationRevocations/{policyId}`。授權維運者按政策 ID 查操作者、提交時間及結果。重送保留首次紀錄，不存本文、檔名、群組內容或來源引文。

人工指令的 `inline-attempted` 表示已準備傳送，尚無接受憑據。
