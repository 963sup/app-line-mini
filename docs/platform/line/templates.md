# LINE 開發模板

這份目錄供開發者在建立 LINE 操作時選擇技術入口與呈現方式。業務意圖、資源權限與受眾仍由[操作契約](../../../scripts/generate/templates/documents/feature-contract.md)決定。各模板 ID 對應下表的流程與呈現方式。

## 套用骨架

依[選型規則](selection.md)將能力寫入決策 JSON，使用[功能生成器](../../architecture/feature-generation.md)產生所選入口。下表列出各入口共用的平台程式，路徑相對於 `src/integrations/line/`。

| 子目錄 | 何時採用 |
|---|---|
| `messaging/webhook/`、`messaging/events/`、`messaging/inbox/` | 驗證 webhook，選出已註冊事件並寫入收件匣 |
| `messaging/delivery/` | 由伺服器回覆或推送訊息 |
| `mini-app/` | 在瀏覽器初始化 LIFF、顯示登入狀態或由使用者分享 |

## 接線規則

- **MUST** Webhook 路由將原始 `Request` 交給 `handleLineWebhook`。伺服器接線提供 channel secret、事件註冊與收件匣。每個 channel 使用獨立的收件匣，以 webhookEventId 去重。寫入失敗時讓 LINE 重送。[伺服器接線](../../../src/composition/line-webhook.server.ts)
- **MUST** 投遞端建立官方 Node SDK 的 messagingApi.MessagingApiClient，直接呼叫 replyMessage 或 pushMessage。push 第一次發送前保存 UUID 與 payload；重試使用相同內容與 UUID。收到 409 時，檢查 x-line-accepted-request-id 以辨識先前已受理的請求。[Messaging API](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/)
- **MUST** MINI App 頁面透過 `miniAppSession` 查詢平台 Session。需要登入時才初始化 LIFF，並將 LINE ID token 送到平台登入端點。登入後才顯示分享操作。使用者取消分享時保留原畫面。私人資料由伺服器從平台 Session 解析 Principal，再由用例檢查資源權限。[用戶端接線](../../../src/composition/mini-app-access.ts) · [LIFF API](https://developers.line.biz/en/reference/liff/)
- **MAY** 分享不可用時提供複製連結。
- **MUST** 在專案根目錄執行 `node --test tests/contract/line-adapters.test.mjs`。測試使用替身。採用時另測資料庫並行重送、LINE Console Verify、實機登入及收件。

## 先選開發流程

| 建議模板 ID | 適用流程 | 套用時交付與驗收 |
|---|---|---|
| webhook-event | LINE 事件啟動用例 | server route 取得原始本文，驗簽後逐件分派。以空批次、無效簽章、重送與缺 replyToken 驗收。[接收契約](webhook.md) |
| miniapp-page | 私人查詢、複雜表單或資源管理 | 頁面處理 LIFF 初始化、登入恢復及降級；server function 驗證操作者並呼叫用例。驗收外部瀏覽器、深層連結與換人開啟。[TanStack 映射](tanstack-start-mapping.md) |
| outbound-delivery | 用例完成後回覆、推送或服務通知 | 由伺服器 adapter 選投遞 API，將可揭露的欄位交給 renderer。依[能力矩陣](interaction-matrix.md)測試過期 token、重試與無法投遞。 |

## 再選呈現模板

| 建議模板 ID | 載體與選用條件 | 輸入、產物及重點驗收 |
|---|---|---|
| bot-template | Bot 發送固定版型。按鈕選單用 buttons，兩個選項用 confirm，多欄項目用 carousel，圖片導覽用 image_carousel | 由文案、圖片與動作組出 type=template、altText、template。依子型別檢查按鈕數及必填欄位；點選後由用例再確認操作有效。[Template Messages](https://developers.line.biz/en/reference/messaging-api/#template-messages) |
| bot-flex | 固定版型無法表達的資訊層次或摘要 | 輸出 type=flex、altText，以及 bubble 或 carousel。altText 與卡片均只含該受眾可見資料。測試長文字、空值及行動端顯示。[Flex Message](https://developers.line.biz/en/reference/messaging-api/#flex-message) |
| liff-share | 使用者主動選人分享，或從支援的聊天開啟 LIFF 後發回當前聊天 | 共用已授權的顯示資料，按 sendMessages 或 shareTargetPicker 建立訊息。兩者的 Template／Flex 只允許 URI action，每次最多 5 則。測試含 Postback 的資料不會流入分享版本，以及取消、外部瀏覽器與手動複製連結。[LIFF API](https://developers.line.biz/en/reference/liff/) |
| rich-menu | 官方帳號一對一聊天的固定入口 | 規劃底圖、觸控區域、action、預設或個人指派；分頁切換記錄 alias。圖片上傳與建立物件是兩步；換圖需建立新版選單，再切換指派並保留回退方式。測試圖片尺寸與觸控區是否對齊。[Rich Menu](https://developers.line.biz/en/docs/messaging-api/using-rich-menus/) |
| miniapp-service-message | 使用者操作後，符合平台許可用途的服務通知 | 依 channel 在 Console 設定的模板產生 templateName（含語言後綴）及 params。伺服器在投遞階段加入 notificationToken，處理更新 token、剩餘次數與失效。測試語系缺漏、參數缺失及資格不足。[服務通知](https://developers.line.biz/en/docs/line-mini-app/develop/service-messages/) |

純文字可直接作為呈現或降級。Quick Reply 是附加於訊息的選項，應與其宿主訊息一起測試。[Quick Reply](https://developers.line.biz/en/docs/messaging-api/using-quick-reply/)

## 實作與驗收規則

- **MUST** 從操作契約選一個流程和所需載體，複製規格單；若只是頁面或純文字操作，可註明無須呈現模板。
- **MUST** 首個操作在所屬上下文實作。輸入 adapter 處理 webhook／頁面請求，輸出 adapter 負責 LINE 傳輸；可重用 renderer 接收最小化的顯示資料，回傳訊息物件。憑證與收件者識別由投遞端管理。
- **MUST** 以固定輸入測試輸出格式、動作、替代文字與授權欄位。在測試 channel 驗證實際點擊、顯示與收件情境。Rich Menu 和 Service Message 各自走其專用驗收流程。[Messaging API](https://developers.line.biz/en/reference/messaging-api/)
- **MAY** 使用 Bot 對應的 validate 端點驗證 messages。
- **SHOULD** 第二個操作採用相同結構時核對輸入契約、語系、受眾與可用動作，再決定是否抽成共用實作。規格單記錄受影響的操作及回歸測試。

## LIFF 瀏覽器測試

執行 `pnpm test:browser`，以官方 LIFF Mock 驗證首頁與生成的深層路由。真機登入、授權及訊息顯示使用測試 channel 驗收。
