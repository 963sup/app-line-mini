# Firebase-first 切換驗收

從空白 Emulator 與新使用者驗收。各用例的授權位置、UI 更新方式及測試入口見[正式用例的資料路徑](../../src/integrations/firebase/README.md#正式用例的資料路徑)。

| 邊界 | 從正式入口驗收 |
| --- | --- |
| LINE 與平台身分 | 聊天註冊核對 webhook 簽章與 Messaging API 取得的 Bot User ID 對應的 destination。Messaging API 與 LINE Login channel 使用同一 Provider。同一人重送註冊或登入 MINI App 得到相同 UID。私人入口驗證 Firebase ID token 或 Session Cookie，驗證登出與撤權後的拒絕行為。 |
| 資源與授權 | 以新 UID 進入工作區、建立與重讀資源。以另一帳戶驗證越權拒絕。依實際用例測試並行寫入、重送與跨資源不變量。Client SDK 存取以正式 Security Rules 驗收，Admin SDK 寫入由伺服器用例執行授權。 |
| 即時資料 | Firestore snapshot 接入 TanStack DB。測試訂閱卸載、跨分頁更新、失敗回復，以及撤權或切換帳戶後清除不可見資料。 |
| LINE 投遞與對外契約 | 保留已登記入口的授權、狀態碼與回應契約。收件匣與 worker 驗證去重、重試、程序重啟及限時回覆。 |

## 驗收入口

用 `pnpm dev` 重現工作區操作，用 `pnpm verify:full` 在全新 Emulator 執行完整驗收。發布前核對目標專案、資料庫、桶及規則差異。[本地設定](../../src/integrations/firebase/firebase.local.json) · [部署設定](../../firebase.json)

正式 LINE 真機驗收須使用實際 channel 與裝置。正式部署及正式資料操作另行授權。

## 即時讀取的切換約束

- **MUST** 在訂閱能維持同等讀取範圍、撤權與分頁語意之前，保留該畫面的身分限定 Query，以及寫入後更新所需的查詢失效。
- **MUST** 切換畫面時，在同一變更移除同一查詢範圍的舊 Query 讀取與重查，並驗證跨分頁、重讀、撤權和帳戶切換。同步更新 Firebase 整合文件中該用例的資料路徑與驗收案例。
- **MUST** 保留已登記的 LINE、Firebase Session 與其他 HTTP 消費契約。新增應用內操作依[技術基準](../../AGENTS.md#技術基準)選入口。
