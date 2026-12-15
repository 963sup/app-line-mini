# Content 持久化

[現行架構 · Infrastructure 技術實作](../../../../docs/development/architecture.md#infrastructure-技術實作)

群組綁定、查核及離群由 [Account](../account/firestore/line-group-bindings.server.ts) 持久化。群組打卡收據由 [Repository](../repository/firestore/group-check-in.server.ts) 保存。

群聊快照由 Content 的對話模組擁有。收集政策、來源訊息與候選的資料路徑見 [Content 章程](../../../contexts/content/CONTEXT.md) 與 [Conversation Adapter](firestore/conversation.server.ts)。

[對話日期與提醒](firestore/calendar-entry.server.ts)沿用 `scheduleCalendarEntries` 的文件鍵及歸屬世代，僅處理已確認的對話來源。

設定及 Emulator 測試命令見[群組能力接入](../../../../docs/development/line-group-integration.md)。診斷重送時，先確認交互紀錄與 LINE 回覆工作，再核對來源活動是否已提交。
