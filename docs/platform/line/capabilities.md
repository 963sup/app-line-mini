# LINE 平台能力骨架

下表描述各類平台能力。採用前依[選型規則](selection.md)和[互動能力矩陣](interaction-matrix.md)核對場景、環境與受眾。

| 能力類別 | 包含項目 | 如何與其他類別組合 |
|---|---|---|
| 平台拓撲與環境 | Provider、Official Account、Messaging API channel、MINI App channel、LIFF ID；Developing、Review、Published | 記錄各環境的 channel、LIFF ID、endpoint 與憑證用途。使用者 ID 有 Provider 範圍，跨 channel 比對身分前先確認歸屬。[MINI App Console](https://developers.line.biz/en/docs/line-mini-app/discover/console-guide/) · [LINE Login](https://developers.line.biz/en/docs/line-login/integrate-line-login/) |
| 身分與關係 | 使用者、群組、多人聊天室、好友／封鎖、群組加入／退出、OAuth scope 與同意 | 分開保存已驗證的操作者、事件來源、資源歸屬與投遞對象。伺服器驗證憑證，業務用例依資源判斷權限。[LIFF API](https://developers.line.biz/en/reference/liff/) · [Webhook 規格](https://github.com/line/line-openapi/blob/main/webhook.yml) |
| 發現與導覽 | Rich Menu、訊息中的 URI、QR code、LIFF URL、MINI App permanent link | Rich Menu 可採預設或個人設定，alias 可配合切換動作。連結可指向特定頁面；重新開啟或轉傳後仍須重新確認存取權。[Rich Menu](https://developers.line.biz/en/docs/messaging-api/using-rich-menus/) · [永久連結](https://developers.line.biz/en/docs/line-mini-app/develop/permanent-links/) |
| 聊天呈現 | 文字、圖片、影音、貼圖、位置、Template、Flex、Quick Reply | 訊息內容、附帶的選項與發送方法是三個欄位。例如 Flex 可以攜帶按鈕，再由 Reply 或 Push 發送。[Messaging API 規格](https://github.com/line/line-openapi/blob/main/messaging-api.yml) |
| 動作與事件 | Message、Postback、URI、日期時間選擇、相機、相簿、位置、剪貼簿；Message、Follow／Unfollow、Join／Leave、Unsend 等事件 | 動作須符合載體允許的類型。URI 開啟目的地；Postback 將資料送回 webhook；相機、相簿、位置屬 Quick Reply 的特定動作。[Actions](https://developers.line.biz/en/docs/messaging-api/actions/) · [Webhook 規格](https://github.com/line/line-openapi/blob/main/webhook.yml) |
| MINI App 執行環境 | LIFF 初始化、登入、同意、頁面表單、返回、重新進入、分享 | 分別記錄聊天來源與目前瀏覽器。透過 LIFF 查詢 API 可用性，並處理初始化失敗、取消、登入逾時及外部開啟。[LIFF API](https://developers.line.biz/en/reference/liff/) |
| 發送與受眾 | Reply、Push、Multicast、Narrowcast、Broadcast；使用者主動分享；MINI App Service Message | 記錄發送者、收件對象、觸發原因、token 與成本。使用者主動選人分享、Bot 投遞、服務通知各有不同資格與可觀察結果。[Messaging API](https://developers.line.biz/en/reference/messaging-api/) · [服務通知](https://developers.line.biz/en/docs/line-mini-app/develop/service-messages/) |
| 可靠性與營運 | 原始本文驗簽、事件去重、重送與順序、發送 API 重試、額度、限流、審核 | webhook 入口先驗原始本文，再逐事件處理及依 webhookEventId 去重。發送重試依各端點支援條件；記錄平台接受請求與可確認的投遞結果。正式上線前核對地區、方案、配額及審核狀態。[Webhook](https://developers.line.biz/en/docs/messaging-api/receiving-messages/) · [Messaging API](https://developers.line.biz/en/reference/messaging-api/) |

## 組合示意

群組內的 Flex 按鈕可用 URI 開啟 MINI App 的特定頁。群組是發現入口，瀏覽器是執行環境，伺服器驗證的使用者是操作者。若結果只允許本人查看，可在通過授權後顯示於頁面；無須向來源群組發訊息。同一連結被轉傳時，接收者也要經過同一項授權。

LINE webhook 的接收、去重與批次失敗驗收見 [Webhook 接收契約](webhook.md)。
