# Interaction

- **Responsibility**　管理介面綁定、能力啟用、資源定位、交互結果及重送識別。
- **Ownership**　Interaction 擁有群組綁定、查核憑據、離群記錄、交互紀錄與 Conversation 政策、訊息快照及摘要。
- **Boundary**　來源用例執行業務操作，IAM 提供授權，LINE Adapter 驗簽及傳輸。
- **Dependencies**　依 [Context 共通規則](../AGENTS.md) 與 Core 的資源識別。
- **Public API**　依 `contracts/index.ts`、`client.ts`、`application.ts` 與 `persistence.ts` 公開綁定、能力、交互契約、用例及持久化模型。
- **Placement**　綁定、能力與交互紀錄依各自變更理由放置。
- **Naming**　依 [通用語言](language.md)。
- **Runtime**　純業務規則與 Port；跨域交易於 Bootstrap 組合。
- **Invariants**　群組憑據、授權與同交易提交規則見下文。
- **Verification**　依 [章程](CONTEXT.md) 驗收成功、拒絕、重送及派送撤權。

- **MUST** 群組查核憑據限同一帳戶使用一次，自捕捉時起十分鐘內有效。
- **MUST** 群組能力僅於綁定、能力均有效且當前來源授權允許時執行。
- **MUST** 群組命令的業務寫入、交互結果與待回覆工作使用同一筆交易。
- **MUST** 群組訊息收集、排除、保存、存取及處理遵循[群組訊息治理契約](../../../docs/design/line-group-message-policy.md)。
- **MUST NOT** 以群組成員資格取得來源資源權限。
- **MUST** LINE 回覆格式由平台 Adapter 依解析後的交互結果呈現。HTTP／RPC 沿對應來源 Operation 的身分與冪等契約接入。

- **MUST** 附件內容處理需要明確的用途授權，取得解析文字後共用既有候選、把關及 Tools 契約。下載、解析與重送必須遵守[來源生命週期](../../../docs/design/line-conversation-architecture.md#媒體來源的交易與保存)。

- **MUST** 媒體問答只使用政策另行授權且仍有效的來源。人工恢復與平台重送共用既有處理路徑，並核對目前政策世代。[操作與驗收](../../../docs/development/line-conversation.md#恢復待處理來源及查問附件)

- **MUST** 排程生成與投遞須重驗現行訂閱世代。正式提醒與畫面共用已確認 Tools 投影，來源失效、結案或取消後重查當下可交付資料。[交易與驗收](../../../docs/design/line-conversation-architecture.md#每日摘要與未結提醒)
