# Repository 持久化

[來源清冊](../../../contexts/repository/firestore-collections.json) · [技術邊界](../README.md)

| 追查項目                 | 來源與實作                                                                                                         |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| 群組綁定、查核、離群     | [IAM 帳戶綁定](../iam/firestore/line-group-bindings.server.ts)                                                     |
| 打卡收據                 | [Repository 簽到](firestore/group-check-in.server.ts)                                                              |
| 群聊快照、來源訊息與候選 | [內容模組](../../../contexts/repository/CONTEXT.md)的[對話紀錄](firestore/conversation.server.ts)                  |
| 已確認的日期與提醒       | [對話行事曆](firestore/calendar-entry.server.ts)保留 `scheduleCalendarEntries`、文件鍵和歸屬世代，未確認項目不寫入 |

設定及 Emulator 測試命令見[群組能力接入](../../../../docs/development/integrations/line/group-integration.md)。診斷重送時，先確認交互紀錄與 LINE 回覆工作，再核對來源活動是否已提交。
