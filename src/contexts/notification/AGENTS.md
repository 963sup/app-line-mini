# notification

- **Responsibility**　收件匣 Thread、訂閱、LINE 通知派送資格。
- **Ownership**　接收者狀態與訂閱資料由 Notification 維護，來源事件由 Repository 提供。
- **Boundary**　通知與訂閱不產生來源權限，LINE 收送與重試由平台 Adapter 執行。
- **Dependencies**　依[Context 共通依賴](../AGENTS.md)。
- **Public API**　Inbox、AssignmentNotice、`LineGroupDelivery` 與 `LineGroupClosure` 等 `contracts/index.ts` 契約及對應用例、Port。
- **Placement**　inbox、subscription 與 delivery 按資料與派送職責放置。
- **Naming**　依本目錄 [language.md](language.md) 與父層構件規則。
- **Runtime**　繼承 Context 的共享業務核心與 Port 注入約束。
- **Verification**　依 [CONTEXT.md](CONTEXT.md) 選正式入口與測試，命令依父層 Verification。

依[章程](CONTEXT.md)確認所有權與交付範圍，[通用語言](language.md)定義術語。跨域共同不變量見[跨域規則](../AGENTS.md)。

通知的設計詞彙包含 Mention、Assignment、Participation、Subscription 與 Watch。

## 不變量

- **MUST** `Notification` 必須具有明確的接收者、來源資源、觸發事件及通知原因。
- **MUST** 同一接收者、Repository 與 Issue 共用一條 Thread；只接受更高指派版本重開 Thread 並保留收藏。
- **MUST** `Notification` 的接收者必須為有效的 `User`。
- **MUST** `Subscription` 管理使用者對特定資源的訂閱關係。
- **MUST** `Watch` 管理使用者對 `Repository` 的關注設定。
- **MUST** `Notification` 的已讀、未讀、完成及儲存狀態由接收者獨立管理。
- **MUST NOT** 為同一使用者和資源保存重複的有效訂閱。
- **MUST NOT** 為同一事件和接收者重複產生通知。
- **MUST NOT** 因取消訂閱或關注影響其他使用者的通知。
- **MUST NOT** 以通知作為來源資源的授權依據。

## 派送與讀取邊界

- **MUST** LINE outbox 的送達結果由 LINE 傳輸維護，來源操作結果及接收者狀態各由其業務所有者維護。
- **MUST** 發送和開啟時重新驗證來源可見性。舊已讀紀錄、排程或過期事件負載不得成為內容存取授權。

## 驗收

- **MUST** 驗收同一事件重送後的通知數，以及來源撤權後開啟既有通知的內容可見性。

## LINE 群組通知

- **MUST** 派送 Issue 關閉通知時，目標須為明確綁定的群組，來源 Repository 須為公開且未封存。利用 Repository Event Bus 與 LINE outbox，使用同一投遞鍵重試。解除綁定、機器人離群、移轉、封存或改為私人後，尚未送出的通知必須重新檢查。
- **MUST** 部署驗收先在 Messaging API 啟用加入群組，確認正式 webhook 簽章、Channel token、MINI App 連結與既有 Repository 事件重試排程，再以真實群組驗證一次推送。
- **MUST** 如通知用途涉及群組內容，透過 Interaction 的[群組訊息治理契約](../../../docs/design/line-group-message-policy.md)核對用途及存取權。
- **MUST NOT** 藉群組成員資格授予平台資源權限。

- **MUST** Repository Watch 以本人 UID 與穩定 Repository ID 識別訂閱。重新關注相同訂閱須保留開始時間。讀取後續活動時重新查核來源權限，刪除來源庫或帳戶時在同一交易清理關聯。
- **MUST NOT** 由星標、活動、Issue 指派或組織成員資格推定 Repository Watch。Issue Thread 訂閱偏好只影響該接收者在該 Thread 的後續通知。
