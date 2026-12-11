# Interaction 持久化

[`firestore/line-group-bindings.server.ts`](firestore/line-group-bindings.server.ts) 實作群組綁定、查核、離群與交互紀錄存取。集合歸屬依 [Interaction 集合清冊](../../../contexts/interaction/firestore-collections.json)。配對文件鍵取自資源範圍與群組，事件文件鍵取自 LINE destination 與事件 ID。Adapter 依[持久化規則](../AGENTS.md)接入 Bootstrap 傳入的交易。

[交談快照 Adapter](../conversation/firestore/conversation.server.ts) 依目的地與群組讀寫收集政策、來源訊息與候選，並提供把關、工具及到期摘要的查詢。撤銷政策時在同一交易刪除快照並記錄政策世代。

設定及 Emulator 測試命令見[群組能力接入](../../../../docs/development/line-group-integration.md)。診斷重送時，先確認交互紀錄與 LINE 回覆工作，再核對來源活動是否已提交。
