# Content 持久化

[現行架構 · Infrastructure 技術實作](../../../../docs/development/architecture.md#infrastructure-技術實作)

- 要追查哪種群組紀錄？ （綁定、查核或離群）→ Account · line-group-bindings；要追查哪種群組紀錄？ （打卡收據）→ Repository · group-check-in；要追查哪種群組紀錄？ （群聊快照與候選）→ Content · conversation。
- Content · conversation → 是否為已確認的日期或提醒？；是否為已確認的日期或提醒？ （是）→ calendar-entry 沿用文件鍵與歸屬世代；是否為已確認的日期或提醒？ （否）→ 不寫入對話行事曆。

[Account 綁定](../account/firestore/line-group-bindings.server.ts) · [Repository 收據](../repository/firestore/group-check-in.server.ts)

群聊快照由 Content 的對話模組擁有。收集政策、來源訊息與候選的資料路徑見 [Content 章程](../../../contexts/content/CONTEXT.md) 與 [Conversation Adapter](firestore/conversation.server.ts)。

[對話日期與提醒](firestore/calendar-entry.server.ts) 沿用 `scheduleCalendarEntries`。

設定及 Emulator 測試命令見[群組能力接入](../../../../docs/development/integrations/line/group-integration.md)。診斷重送時，先確認交互紀錄與 LINE 回覆工作，再核對來源活動是否已提交。
