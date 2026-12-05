# Notification

依[章程](CONTEXT.md)確認所有權與交付範圍，[通用語言](language.md)定義術語。跨域共同不變量見[跨域規則](../AGENTS.md)。

## 不變量

- **MUST** `Notification` 必須具有明確的接收者、來源資源、觸發事件及通知原因。
- **MUST** `Notification` 的接收者必須為有效的 `User`。
- **MAY** `Notification` 可以由 `Mention`、`Assignment`、`Participation`、`Subscription` 或 `Watch` 觸發。
- **MUST** `Subscription` 管理使用者對特定資源的訂閱關係。
- **MUST** `Watch` 管理使用者對 `Repository` 的關注設定。
- **MUST NOT** 為同一使用者和資源保存重複的有效訂閱。
- **MUST NOT** 為同一事件和接收者重複產生通知。
- **MUST** `Notification` 的已讀、未讀、完成及儲存狀態由接收者獨立管理。
- **MUST NOT** 因取消訂閱或關注影響其他使用者的通知。
- **MUST NOT** 以通知作為來源資源的授權依據。
- **MUST NOT** 在來源資源撤權後透過通知揭露受保護的內容。
- **MUST** 所有存取控制統一由 `iam` 評估。

## 派送與讀取邊界

- **MUST** LINE outbox 的送達結果由 LINE 傳輸維護，來源操作結果及接收者狀態各由其業務所有者維護。
- **MUST** 發送和開啟時重新驗證來源可見性。舊已讀紀錄、排程或過期事件負載不得成為內容存取授權。

## 驗收

待驗收：同一事件重送只產生一則接收者通知；撤銷來源權限後，既有通知無法顯示受保護內容。
