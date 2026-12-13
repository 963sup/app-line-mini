# Notification 通用語言

Thread 的 version 對應來源指派版本。subscribedSince 是恢復接收後的時間界線；Watch 的 since 則屬一對 User 與 Repository。Done、Read、Saved 可分別設定。

| 詞彙              | 在此上下文的意義                                                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Assignment        | Repository 記錄的指派變更，包含來源 Issue、版本與接收者。                                                                           |
| Notification      | 特定接收者因來源事件而取得的收件匣項目。來源通知在既有讀取契約以 `AssignmentNotice` 表示，接收者設定的狀態以 `NoticeState` 表示。 |
| Thread            | 同一收件者、儲存庫及具種類的來源資源通知歷程，以穩定 Thread ID 進行單筆與批次操作。                                                        |
| Subject、Reason   | 來源資源與接收原因：指派、提及、參與、資源訂閱、Watch、審查請求。                                                                                       |
| Read、Saved、Done | 接收者可分別設定的三個屬性。                                                                                                        |
| Watch             | 使用者針對 Repository 的關注設定。                                                                                                  |
| Subscription      | 使用者針對特定資源的訂閱關係。                                                                                                      |

資料歸屬、已接通的原因與驗收入口見 [Context](CONTEXT.md)。

**候選派送群組**是事件發生時符合條件、可排入工作的群組。**可派送**還要求工作執行時同一版綁定與有效來源；**平台接受**由實際傳輸結果決定。

**Thread 訂閱（Thread Subscription）**控制後續來源事件可否重新開啟該通知串，其恢復時點是接受新事件的起點。**Repository Watch** 是收件者對來源庫的另一個訂閱，鍵與生命週期各自獨立。

Mention 是來源內容新增的有效提及原因，Notification 獨立決定接收；同一 Issue Thread 的指派與內容提及序列不可互相比較。

期限提醒的觸發依 Automation 與來源業務事實；Notification 保有接收者、訂閱、派送及已讀狀態。通知完成不等於來源工作完成。
