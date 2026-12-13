# 資源協作收件匣

Repository 擁有 Issue、Pull Request、Discussion 及其已提交的協作事件。Notification 以接收者、Repository ID、來源種類與穩定資源 ID 識別 Thread；Issue 保留原識別。Recipient 是 Firebase UID。訂閱描述未來事件的接收資格，Saved 只描述個人的收藏意圖。LINE 群組派送與個人收件匣各有自己的生命週期。

| 輸入                       | 可觀察結果                                           |
| -------------------------- | ---------------------------------------------------- |
| 首次指派                   | 建立未讀、未收藏、未完成的 Thread                    |
| 更高版本的再次指派         | 更新排序時間與版本，設為未讀、未完成，保留收藏       |
| 重送或收到較早版本         | 保留目前版本與三個個人狀態                           |
| 標記、收藏、完成或反向操作 | 僅改變所指定的布林值                                 |
| 撤權或來源消失             | 名稱、明細、計數、操作與來源導覽均需遵守當前來源授權 |

Inbox 選取未完成項目，Saved 和 Done 可重疊。以 Thread ID 識別操作對象，具種類的資源 ID 用於讀取來源，事件 ID 用於辨識來源事實。GitHub 提供針對 thread 的已讀、完成與訂閱操作。[官方通知契約](https://docs.github.com/en/rest/activity/notifications)

分頁每頁最多 40 條。Cursor 保留 Firestore 的查詢時間與最後一條可見 Thread 的排序鍵。來源權限仍依目前交易逐頁查核。Firestore 查詢快照到期時重新從第一頁查詢。首次指派建立啟用資源訂閱的 Thread，接收者可在 Inbox 切換後續訂閱。僅由 Watch 觸發者不自動成為資源訂閱。現行事件、政策、接收窗口與有界投遞見 [Notification 章程](../../src/contexts/notification/CONTEXT.md)。

## 驗收依據

- [領域測試](../../src/contexts/notification/tests/domain/inbox/thread.test.ts)：重送、版本倒序、旗標與訂閱。
- [瀏覽器測試](../../tests/browser/mini-app-navigation.spec.ts)：正式指派到 Inbox、批次收藏／已讀／完成／重開及重整。
- [協作投遞驗收](../../tests/integration/repository-collaboration-notifications.test.ts)：跨種類識別、分頁、Watch、參與、審查、重送與撤權。
- [Emulator 測試](../../tests/integration/notification-inbox.test.ts)：訂閱切換、並行異動、跨接收者拒絕、來源消失及分頁期間排序改變。
- 使用 [pnpm 驗收入口](../development/pnpm.md#驗收入口) 選擇最小充分檢查；正式環境索引、讀取窗口及來源資料在部署前核對。歷史驗收不代表當前版本通過。

通知中心提供「邀請」檢視；一般 Inbox 只呈現尚待處置的 IAM 邀請，完成後可由邀請檢視重讀。邀請狀態與接受操作仍由 IAM 擁有，不偽裝成 Notification Thread 或授予額外讀權。具名 Repository 邀請僅於現行發起資格、資源世代及受邀者有效時附上來源名稱；歷史、失效項沿用穩定識別。分享連結沿用預覽後主動接受的既有契約。
