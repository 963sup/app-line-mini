# 資源協作收件匣

[現行架構 · Context 內部構件與跨域協作](../development/architecture.md#context-內部構件與跨域協作)

Repository 擁有 Issue、Pull Request、Discussion 及其已提交的協作事件。Repository 收件匣以接收者、Repository ID、來源種類與穩定資源 ID 識別 Thread；Issue 保留原識別。Recipient 是 Firebase UID。訂閱描述未來事件的接收資格，Saved 表示接收者已儲存該通知串。LINE 群組派送與個人收件匣各有自己的生命週期。

| 輸入                           | 可觀察結果                                                   |
| ------------------------------ | ------------------------------------------------------------ |
| 首次指派且尚無通知串           | 建立未讀、未儲存、未處理的通知串                             |
| 訂閱期間收到更高版本的再次指派 | 更新指派版本，排序時間不倒退，設為未讀、未處理，保留儲存狀態 |
| 重送同一指派或收到較早版本     | 保留目前版本與三個個人狀態                                   |
| 切換已讀、已儲存或已處理       | 僅改變所指定的布林值                                         |
| 撤權或來源消失                 | 名稱、明細、計數、操作與來源導覽均需遵守當前來源授權         |

收件匣（Inbox）列出尚未處理的通知串。已儲存（Saved）與已處理（Done）可重疊，兩者都能再篩選未讀通知。取消已處理會讓通知串回到收件匣，來源 Issue 的狀態與指派保持不變。以 Thread ID 識別操作對象，具種類的資源 ID 用於讀取來源，事件 ID 用於辨識來源事實。相關用語見[領域模型第 17 章](domain-model.md#17-通知訂閱與收件匣notification--inbox)與 [GitHub 通知契約](https://docs.github.com/en/rest/activity/notifications)

分頁每頁最多 40 條。Cursor 保留 Firestore 的查詢時間與最後一條可見 Thread 的排序鍵。來源權限仍依目前交易逐頁查核。Firestore 查詢快照到期時重新從第一頁查詢。指派可啟用個別資源訂閱，已停收的通知串維持停收，接收者可在 Inbox 切換後續訂閱。僅由 Watch 觸發者不自動成為資源訂閱。現行事件、政策、接收窗口與有界投遞見 [Repository 收件匣章程](../../src/contexts/repository/CONTEXT.md)。

## 驗收依據

- [領域測試](../../src/contexts/repository/tests/domain/inbox/thread.test.ts)涵蓋重送、版本倒序、旗標與訂閱。
- [瀏覽器測試](../../tests/browser/mini-app-navigation.spec.ts)驗證指派通知可批次儲存及標為已處理，並在重整與取消已處理後核對狀態和來源。
- [收件匣交易驗收](../../tests/integration/notification-inbox.test.ts)以 Emulator 驗證未讀篩選、檢視重疊、計數、來源狀態、訂閱切換、並行異動、跨接收者拒絕、來源消失及分頁期間排序改變。
- [協作投遞驗收](../../tests/integration/repository-collaboration-notifications.test.ts)涵蓋跨種類識別、分頁、Watch、參與、審查、重送與撤權。
- 使用 [pnpm 驗收入口](../development/pnpm.md#驗收入口) 選擇最小充分檢查；正式環境索引、讀取窗口及來源資料在部署前核對。歷史驗收不代表當前版本通過。

通知中心提供「邀請」檢視；一般 Inbox 只呈現尚待處置的 IAM 邀請，完成後可由邀請檢視重讀。邀請狀態與接受操作仍由 IAM 擁有，不偽裝成 Notification Thread 或授予額外讀權。具名 Repository 邀請僅於現行發起資格、資源世代及受邀者有效時附上來源名稱；歷史、失效項沿用穩定識別。分享連結沿用預覽後主動接受的既有契約。
