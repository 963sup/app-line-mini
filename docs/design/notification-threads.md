# Issue 指派收件匣

Repository 擁有 Issue 與每次有效指派。Notification 以接收者、Repository ID、Issue ID 識別一條 Thread，原因為 assignment。Subject 是 Issue，Recipient 是 Firebase UID。訂閱描述未來事件的接收資格，Saved 只描述個人的收藏意圖。LINE 群組派送與個人收件匣各有自己的生命週期。

| 輸入                       | 可觀察結果                                           |
| -------------------------- | ---------------------------------------------------- |
| 首次指派                   | 建立未讀、未收藏、未完成的 Thread                    |
| 更高版本的再次指派         | 更新排序時間與版本，設為未讀、未完成，保留收藏       |
| 重送或收到較早版本         | 保留目前版本與三個個人狀態                           |
| 標記、收藏、完成或反向操作 | 僅改變所指定的布林值                                 |
| 撤權或來源消失             | 名稱、明細、計數、操作與來源導覽均需遵守當前來源授權 |

Inbox 選取未完成項目，Saved 和 Done 可重疊。以 Thread ID 識別操作對象，Issue ID 用於讀取來源，事件 ID 用於辨識來源事實。GitHub 提供針對 thread 的已讀、完成與訂閱操作。[官方通知契約](https://docs.github.com/en/rest/activity/notifications)

分頁每頁最多 40 條。Cursor 保留 Firestore 的查詢時間與最後一條可見 Thread 的排序鍵。來源權限仍依目前交易逐頁查核。Firestore 查詢快照到期時重新從第一頁查詢。首次指派建立啟用訂閱的 Thread，接收者可在 Inbox 切換後續指派訂閱。

## 驗收依據

| 階段 | 決策及可重現的檢查 |
| --- | --- |
| Inspect | 原查詢由接收者的全量指派逐筆取得來源及狀態。Graphify、Repomix、架構 AST 與 LSP 均可由 Notification 的 Firestore Adapter 追至 Repository 公開契約。 |
| Design | 逐事件的狀態改為依 Thread 維護。來源指派保留完整歷史。Subject、Reason、Subscription 及三項獨立旗標見上文。 |
| Domain | [領域測試](../../src/contexts/notification/tests/domain/inbox/thread.test.ts)驗證重送、版本倒序及訂閱狀態。 |
| Operation | 兩項既有 RPC 保留 Operation ID，Scaffold dry-run 可確認契約重用。狀態操作接受 Thread ID 清單並核對來源權限。 |
| Experience | [瀏覽器測試](../../tests/browser/workspace-navigation.spec.ts)由 Issue 指派進入 Inbox，透過批次收藏、已讀、完成與重開驗證導覽及重整。 |
| Validate | [Emulator 測試](../../tests/integration/notification-inbox.test.ts)涵蓋訂閱切換、並行異動、跨接收者拒絕、來源消失與分頁期間排序改變。 |
| Verify | 用同一工作樹執行 `pnpm verify:full`。正式環境的索引建置、讀取窗口及來源資料需在部署前核對。 |
