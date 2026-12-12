# Interaction 持久化

[`firestore/line-group-bindings.server.ts`](firestore/line-group-bindings.server.ts) 實作群組綁定、查核、離群與交互紀錄存取。集合歸屬依 [Interaction 集合清冊](../../../contexts/interaction/firestore-collections.json)。配對文件鍵取自資源範圍與群組，事件文件鍵取自 LINE destination 與事件 ID。Adapter 依`../AGENTS.md`接入 Bootstrap 傳入的交易。

群聊快照由 Conversation 擁有。收集政策、來源訊息與候選的資料路徑見 [Conversation 章程](../../../contexts/conversation/CONTEXT.md) 與 [Conversation Adapter](../conversation/firestore/conversation.server.ts)。

設定及 Emulator 測試命令見[群組能力接入](../../../../docs/development/line-group-integration.md)。診斷重送時，先確認交互紀錄與 LINE 回覆工作，再核對來源活動是否已提交。

## 目錄樹

```text
interaction/
└── firestore/
```
