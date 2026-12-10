# command-bus

- **Responsibility**　維護受租約保護的命令執行機制。
- **Ownership**　租約更新與命令協調。
- **Boundary**　只負責租約續期與停止，命令授權、執行及重試政策由呼叫者提供。
- **Dependencies**　依賴共用協定，具體命令由外層注入。
- **Public API**　`lease-heartbeat.server.ts` 的 `leaseHeartbeat`。
- **Placement**　命令處理機制。
- **Naming**　以 command 或 lease 能力命名。
- **Runtime**　Server。
- **Verification**　`pnpm firebase:exec 'node --test tests/integration/issue-achievement.test.ts'` 驗證事件消費，租約變更另核對 LINE inbox 呼叫端的續期、失敗與停止。
