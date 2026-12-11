# line

- **MUST** 以原始本文驗簽後解析 Webhook，依目的地及事件 ID 去重，需可靠處理的事件在回應成功前持久收件；批次失敗可診斷，區分平台接受、明確拒絕及結果未確認。
- **MUST** 伺服器驗證 ID Token 的 audience，跨 Channel 對應 user ID 限同 Provider，保留 LIFF 原始目的地；會員資格由 Account 查核，Webhook 收件資格與群組內容收集授權分開判定。[治理契約](../../../../docs/design/line-group-message-policy.md)
- **MUST** 各 Channel 使用自身憑證，MINI App 通知 Session 與 Messaging outbox 分開；開發模式與安全 Tunnel 依 [LINE 指南](../../../../docs/development/line.md)。
- **SHOULD** 官方帳號常駐功能入口使用 Rich Menu，應用內導覽使用 MINI App Router，跨介面頁面入口使用 MINI App Permanent Link。
- **SHOULD** 聊天內結構化資訊使用 Flex Message，簡單選項使用 Quick Reply，結構化操作使用 Postback，複雜操作使用 MINI App UI。
- **MUST** LINE 平台事件由 Webhook 接收，業務操作經來源 Operation 執行。
- **SHOULD** 事件即時回覆使用 Reply Message，非同步官方帳號通知使用 Push Message，符合 MINI App 服務通知條件的訊息使用 Service Message。
- **MUST** 使用者主動分享及原生交互使用 LIFF 對應能力，官方帳號投遞使用後端 Messaging API。
- **MUST** 前端取得 LINE 身分，後端驗證 LINE 身分並建立可信的應用程式身分。
- **MUST** Rich Menu 建立、更新及發布沿用既有 Rich Menu 發布工具。
