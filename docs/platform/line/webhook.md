# LINE Messaging API webhook 接收契約

適用於 LINE 平台送到 Bot 的 HTTPS POST。TanStack Start 的 server route 接收原始 Request，輸入 adapter 分派事件，業務授權與操作由對應用例負責。

| 階段 | 專案約定 |
|---|---|
| 設定與驗簽 | 在目標 Messaging API channel 設定 HTTPS URL、Verify 並啟用 Use webhook。以入口設定所對應的 channel secret 對原始本文位元組做 HMAC-SHA256，Base64 簽章應與 x-line-signature 相符。優先使用官方 SDK；先驗簽才解析 JSON。缺簽或錯簽回非 2xx，停止分派。 |
| 驗證與批次 | 已驗簽且 events 為空陣列時回 200。一次 POST 可含多筆事件，逐件依自己的 type、source、mode 與可用欄位處理；未知類型記錄後略過。standby 事件沒有 replyToken，處理時不發送聊天訊息。 |
| 接收與確認 | 本專案建議先將有效事件交付可恢復的工作紀錄，再迅速回 200。無法可靠接收時回非 2xx；若部分已接收，重送時保留其既有進度。Console 可啟用 webhook redelivery，仍須有失敗監控與內部重試。 |
| 去重與順序 | 每個 channel 依 webhookEventId 建立唯一工作紀錄。重送沿用原 webhookEventId 與原有的 replyToken；deliveryContext.isRedelivery 可作觀測；所有事件皆執行去重。以事件 timestamp 判讀發生時間，並用資源現況或版本判斷狀態轉移。工作中斷後恢復待辦；交易式寫入或用例冪等鍵保護已完成的副作用。 |
| 情境與授權 | 簽章確認來源與完整性。依已驗證的來源身分映射操作者；群組／聊天室事件須容許缺 userId。涉及個人權限且身分不足時，導向可登入的私人流程。 |
| 投遞與觀測 | 回 HTTP 200 表示接收成功。要向聊天回覆，另依該事件的 replyToken 與時限決定。記錄 channel、事件識別、接收與處理狀態；避免將 token、完整訊息或秘密寫入日誌。 |

## 接收規則

- **MUST** 在解析及分派前驗證原始本文簽章。缺簽或錯簽回非 2xx，空事件批次驗簽後回 200。
- **SHOULD** 優先用官方 SDK 驗簽。有效事件持久接收後迅速回 200，可靠接收失敗時回非 2xx。
- **MUST** 每個 channel 用 `webhookEventId` 去重，用資源現況或版本檢查較舊事件。以已驗證的來源映射操作者，缺私人身分時導向登入。
- **MUST NOT** 對 standby 事件發送聊天訊息，或記錄 token、完整訊息與秘密。

### 驗收情境

- **MUST** 驗證同一有效簽章搭配修改過的本文、缺簽章：拒絕且無工作紀錄。有效簽章加空事件：回 200 且無業務副作用。
- **MUST** 驗證一批含兩個不同來源和一個未知類型：已知事件各自分派，未知類型可觀測。
- **MUST** 驗證相同事件並行抵達、批次部分寫入後失敗、程序接收後重啟：已完成的效果只出現一次，尚未完成的事件仍可恢復。
- **MUST** 驗證較舊事件晚到、缺操作者或缺 replyToken：保護目前資源狀態，依契約降級。另於 LINE Console 執行 Verify，再以實際事件確認訂閱及回覆管道。

[原始本文驗簽](https://developers.line.biz/en/docs/messaging-api/verify-webhook-signature/) · [接收與重送](https://developers.line.biz/en/docs/messaging-api/receiving-messages/) · [事件欄位](https://developers.line.biz/en/reference/messaging-api/#webhook-event-objects)

- **MUST** 在操作契約區分收件去重與業務意圖。以不同事件識別並行送入，驗證用例只產生允許的效果，且下一次合法操作仍可成功。

## Worker 與失敗恢復

webhook 對一批已選事件以 Firestore 交易入列，文件 ID 依 destination 與 webhookEventId 產生。私人 postback 和 process-event 只儲存處理所需欄位。worker 從同一個專案版本載入生成的 LINE adapter，以 operation 識別找處理器，成功後原子地改為已完成、可回覆或回覆已逾時。

- **MUST** 網站與 worker 使用相同版本、channel 和持久磁碟。

工作租約為 30 秒，執行中每 10 秒續租。失敗可在租約到期後重試，最多八次。程序可能在業務資料提交後、記錄工作完成前中斷。回覆 token 的本地 55 秒期限從接收時計算，過期後背景業務仍可執行。

- **MUST** 用意圖鍵或交易保護副作用冪等，回覆只送往原事件。
- **MUST NOT** 在 Reply 過期時自動改送 Push。

失敗工作保留最小事件資料供修復與重試。可在該 channel 的資料庫查詢 `SELECT destination,event,attempts FROM replies WHERE state='failed'`，修復後使用 `pnpm line:worker --retry-failed <destination> <webhookEventId>` 將指定工作排回佇列，再由常駐 worker 處理。失敗時清除原回覆 token，重試已失敗工作只恢復業務處理。
