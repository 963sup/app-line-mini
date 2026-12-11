# line

- **MUST** 以原始本文驗簽後解析 Webhook，依目的地及事件 ID 去重，需可靠處理的事件在回應成功前持久收件；批次失敗可診斷，區分平台接受、明確拒絕及結果未確認。
- **MUST** 伺服器驗證 ID Token 的 audience，跨 Channel 對應 user ID 限同 Provider，保留 LIFF 原始目的地；會員資格由 Account 查核，Webhook 收件資格與群組內容收集授權分開判定。[治理契約](../../../../docs/design/line-group-message-policy.md)
- **MUST** 各 Channel 使用自身憑證，MINI App 通知 Session 與 Messaging outbox 分開；開發模式與安全 Tunnel 依 [LINE 指南](../../../../docs/development/line.md)。
