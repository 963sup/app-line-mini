# LINE 互動能力矩陣

搭配[平台能力骨架](capabilities.md)查閱。先選能力，再核對聊天場景、執行環境和服務設定。下表「可」表示該場景有平台入口，「條」表示另須具備表內條件，「—」表示不適用。聊天表的群組與多人聊天室涵蓋來源事件及投遞目的地；瀏覽器表另列 MINI App 執行條件。

## 聊天介面與 Bot

| 能力 | 1:1 | 群組 | 多人聊天室 | 用戶端／服務前提 | 不可用時 |
|---|---|---|---|---|---|
| Rich Menu | 條 | — | — | 使用者開啟與官方帳號的聊天；依個人／預設選單與支援的行動版 LINE 顯示。[規格](https://developers.line.biz/en/docs/messaging-api/using-rich-menus/) | 提供可開啟的連結或文字入口。 |
| Flex Message | 可 | 條 | 條 | Bot 須能向目的地 Reply／Push；依用戶端支援選擇元件，填寫 altText。[規格](https://developers.line.biz/en/reference/messaging-api/#flex-message) | 提供文字摘要或 URI。 |
| Quick Reply | 可 | 條 | 條 | 依附訊息，在支援的行動用戶端顯示，群組或多人聊天室中應考慮其他成員可見。[規格](https://developers.line.biz/en/docs/messaging-api/using-quick-reply/) | 接受文字指令或導向頁面。 |
| Postback | 可 | 條 | 條 | 由支援的訊息或選單元件觸發；接收 webhook 後核對操作者、資源與重送。群組入口可使用訊息按鈕。[動作](https://developers.line.biz/en/docs/messaging-api/actions/) | 提供 URI；過期操作可重新取得目前狀態。 |
| Reply | 條 | 條 | 條 | 事件須有可用 replyToken，限時且只能成功使用一次；回覆去向跟隨事件來源。[規格](https://developers.line.biz/en/reference/messaging-api/#send-reply-message) | 逾時後依 Push 資格、受眾與隱私重新判斷；可在頁面提供結果。 |
| Push | 條 | 條 | 條 | 個人須符合平台規定的可推送條件；群組／多人聊天室須有 Bot 加入且有目的地 ID。核對額度與封鎖狀態對送達的影響。[規格](https://developers.line.biz/en/reference/messaging-api/#send-push-message) | 保留可查詢結果；避免擅自改投其他對象。 |
| Multicast／Narrowcast／Broadcast | 條 | — | — | 對符合資格的使用者清單、受眾或好友發送；各端點的受眾、額度與條件分開核對。[規格](https://developers.line.biz/en/reference/messaging-api/) | 縮小受眾或改為使用者主動查詢。 |

## MINI App、分享與服務通知

| 能力 | 聊天來源 | LIFF browser | 外部瀏覽器／其他環境 | 條件與降級 |
|---|---|---|---|---|
| Permanent link | 私聊、群組、多人聊天室或無聊天來源 | 可導至特定頁面 | 可作為入口；依裝置、登入及實際開啟環境處理 | 使用對應環境的 MINI App URL，保留路由，重新確認資源權限。資源失效時顯示可理解的狀態。[規格](https://developers.line.biz/en/docs/line-mini-app/develop/permanent-links/) |
| 身分與業務操作 | 任一來源 | 初始化後依 scope 取得憑證 | 視登入與同意狀態恢復流程 | 登入端點驗證 ID token 與 channel 並建立平台 Session，用例依 Session 中的 Principal 授權後查詢或寫入。拒絕同意時保留可公開使用的部分。[LIFF API](https://developers.line.biz/en/reference/liff/) |
| liff.sendMessages | 須有支援的聊天開啟情境 | 條 | — | 需 chat_message.write 且符合 API 的啟動情境；發往當前聊天。不可用時留在頁面呈現結果。[規格](https://developers.line.biz/en/reference/liff/#send-messages) |
| Share Target Picker | 由使用者選擇對象 | 條 | 條 | 確認登入、Console 設定與 liff.isApiAvailable('shareTargetPicker')。處理使用者取消及無法取得分享結果；可提供手動複製連結。[規格](https://developers.line.biz/en/reference/liff/#share-target-picker) |
| Service Message | 與發起操作的使用者相關 | 操作可觸發服務流程 | 發送由服務端執行 | 確認 MINI App 環境、驗證資格、核准用途、模板及服務通知 token。條件不符時提供頁面狀態。[規格](https://developers.line.biz/en/docs/line-mini-app/develop/service-messages/) |

## 設計與驗收規則

- **MUST** 標記操作發生在哪個聊天、哪種瀏覽器、哪個 channel 環境，以及結果允許誰看。
- **MUST** 逐列確認所選能力及替代路徑。可用性會隨裝置、LINE 版本、地區、同意範圍及後台設定改變；依各列官方規格與執行時檢查判斷。
- **MUST** 在對應測試環境實測正常操作與降級路徑，例如從群組開啟私人資源、分享取消、Reply token 失效。官方規格描述平台條件，產品另行記錄採用理由與實測結果。

## 發送者、API 與可用動作

| 發送者與 API | 收件位置 | 訊息格式與動作限制 | 時限、取消與重試 |
|---|---|---|---|
| Bot：Reply | 觸發事件的聊天 | Flex／Template 依元件規格選用 URI 或 Postback 等動作 | replyToken 一次，收到 webhook 後 1 分鐘內使用；重送事件可於重新收到後 1 分鐘內使用，但原 token 已用或事件發生已滿 20 分鐘即不可用。 |
| Bot：Push、Multicast、Narrowcast、Broadcast | 依 API 的收件資格與受眾 | 依 Messaging API 及各端點支援的訊息格式 | 對同一發送請求從首次嘗試起沿用同一 X-Line-Retry-Key。LINE 保存 24 小時，逾期可能視為新發送。Webhook 入站去重另見[接收契約](webhook.md)。 |
| 使用者：liff.sendMessages | 開啟 LIFF 的支援聊天 | 需 chat_message.write；Flex／Template 動作僅 URI | 檢查環境、授權與 Promise 結果。需要 Postback 的 Bot 卡片另備 URI 版本。 |
| 使用者：shareTargetPicker | 使用者選取的分享對象 | Flex／Template 動作僅 URI；需啟用功能並登入，外部瀏覽器另需符合 SSO session 條件 | 檢查 API 可用性，區分成功、取消／無結果及錯誤。 |
| MINI App 服務端：Service Message | 與服務操作關聯的使用者 | 使用已設定的通知模板與參數 | 每個服務通知 token 自核發起有效 1 年，最多 5 則。成功後依回應更新 token、expiresIn 與 remainingCount，後續通知使用更新值；失效或額度用盡時改由頁面查詢。 |

[Reply](https://developers.line.biz/en/reference/messaging-api/#send-reply-message) · [發送重試](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/) · [LIFF API](https://developers.line.biz/en/reference/liff/) · [服務通知 API](https://developers.line.biz/en/reference/line-mini-app/)

## 腳手架實作與驗收對照

| 能力 | 契約與生成入口 | 執行與驗收邊界 |
|---|---|---|
| 身分、資源、受眾 | actor、resource、permission、audience；私人 HTTP／RPC adapter | LINE token 驗證後傳入用例。隔離案例涵蓋缺憑證、拒絕存取與不同入口冪等。實際資源歸屬及交易由用例提供。 |
| 聊天與生命週期 | chat 選文字／postback 或事件，conversations 限制來源，action 決定立即排回覆或延後執行 | webhook 驗簽、批次持久化、租約與 worker。隔離案例涵蓋並行重送、重新開啟資料庫、無 reply token 及同一業務意圖。 |
| 投遞與呈現 | chat.format 選文字或 Flex；私人操作及背景事件可選 delivery | 支援原聊天 Reply、明選的私人 postback Push 與無投遞。line.queue 為四種支援 retry key 的 API 保存出站工作；line.bot 提供同步 SDK 呼叫。chat.message 可登錄官方 Message 與其動作。 |
| 資源與導航 | Query 的 page 可含具名路徑參數；searchParams、staleTimeMs 控制公開查詢 | TanStack loader → RPC／HTTP → 輸入驗證。正式 SPA 深層連結、搜尋參數與路徑參數以隔離瀏覽器測試驗收。 |
| MINI App | actor、ui、page 選取登入與頁面接線 | line.liff 登錄 SDK 方法及含情境檢查的 sendToChat、shareMessages。line.service 登錄服務通知的核發與發送；隔離瀏覽器透過相同 HTTP、SDK 與 token 驗證流程執行。 |
| Rich Menu | richMenu 選靜態入口；六格設計另有版本化 JSON | 編輯器、PNG、熱區、CI 發布與預設選單。line.bot 支援個人／批次指派、alias、批次操作與進度查詢。 |
| 持久化與背景執行 | dependency、idempotency 生成用例與儲存 port；process-event 使用平台收件匣 | 現行收件匣使用 Firestore。驗收持久化、租約、重啟與失敗重試。業務資源由來源 Context 寫入 Firestore。 |
| 發布、觀測與升級 | verify:full、契約同步、Rich Menu workflow | 包含型檢、SPA／server 建置、隔離用例與瀏覽器測試。真機投遞、跨環境監控和模板自動升級另行驗收。 |

契約範例見[功能生成指引](../../architecture/feature-generation.md)，worker 狀態與重試見[webhook 接收契約](webhook.md)。

## SDK 審查與驗證範圍

鎖定版本為 `@line/bot-sdk 11.4.0`、`@line/liff 2.32.0`、`@line/liff-mock 1.1.0`。生成器按 SDK 原方法名稱及型別登錄。Bot 的 104 個操作以 API 行為計數，同一操作的 WithHttpInfo 形式歸在同一項；其中 82 個可選用 line.bot，4 個 LIFF 管理操作使用 LINE Login channel，18 個需要個別產品或合作夥伴條件。測試會比對已安裝 SDK，升級後出現未分類的方法時，全量驗證會指出差異。[機器契約](../../../scripts/generate/feature.schema.json) · [SDK 契約測試](../../../tests/contract/line-api-contract.test.ts)

| 決策 | 已接線的能力 | 自動驗收 |
|---|---|---|
| line.bot | 訊息驗證、五種發送、受眾管理、媒體下載、好友／群組／聊天室、帳號連結 token、已讀、載入動態、Webhooks、額度與 Insights、Rich Menu 圖檔／個人指派／alias／批次 | 官方 LineBotClient 對本機 HTTP 與二進位端點執行。測試核對狀態變更、回應標頭、404、409 及權杖用途。 |
| line.queue | Push、Multicast、Narrowcast、Broadcast | Firestore 在首次嘗試時記錄時間，重啟後重用 retry key；收到 LINE 的 accepted request ID 即終止重送；超出期限停止。 |
| line.channelToken、line.liffAdmin | 10 個 channel token 方法，以及 LIFF app 新增、變更、列出與刪除 | 核發、驗證、列出 key ID、撤銷與撤銷後拒絕；LIFF 管理另驗證 Login channel 的憑證。模擬器採預先登錄的測試 assertion。 |
| line.liff | 初始化後的登入、環境、profile、好友、scope、聊天與分享、永久連結、掃碼、捷徑、子視窗、活動與日曆 API | Chromium 載入官方 LIFF Mock，執行生成的 client registration。分享取消、權限不足及聊天送出有獨立結果。[瀏覽器驗收](../../../tests/browser/scaffold.spec.ts) |
| line.service | MINI App 通知 token 核發、模板通知與更新後的 token、期限及剩餘次數 | 正式及本機使用相同 notifier HTTP 流程；測試錯誤 channel、無效模板、舊 token 與用盡次數。 |
| chat | 私人 postback 可取得日期時間等 params；chat.event 可選生命週期、媒體、帳號連結、Beacon、影片播放完成與訊息編輯 | 驗簽後依來源、事件及訊息型別登錄。文字精確匹配優先於一般文字訂閱。[Webhook 驗收](../../../tests/integration/webhook.test.ts) |

優惠券與付費會員需要商品或會員方案。電話通知、舊版合作夥伴已讀、Module Channel 聊天控制及 Mission Sticker 需要特定合作關係與設定；上述 18 個 Bot 操作保留在審查清單。MINI App 內購需要平台商品、定價及履約規則。LIFF 私有方法與已停用 API 由 SDK 管理。模擬及正式頻道的驗收依下節。模擬器提供可重現的資料與回應。[Messaging API](https://developers.line.biz/en/reference/messaging-api/) · [LIFF](https://developers.line.biz/en/reference/liff/) · [MINI App](https://developers.line.biz/en/reference/line-mini-app/)

## 正式頻道驗收規則

- **MUST** 在操作契約記錄正式頻道的審核、受眾資格、統計隱私門檻、裝置支援與實際收件結果。
