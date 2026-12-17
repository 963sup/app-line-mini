# 資源協作收件匣

[現行架構 · Context 內部構件與跨域協作](../../development/architecture.md#context-內部構件與跨域協作)

Repository 持有 Issue、Pull Request、Discussion 及其已提交的協作事件。個人收件匣與 LINE 群組派送各有生命週期。

- Thread 鍵＝接收者 Firebase UID＋Repository ID＋來源種類＋穩定資源 ID（Issue 沿用原識別）。
- 操作用 Thread ID，讀來源用帶種類的資源 ID，辨識來源事實用事件 ID。

## 指派與個人狀態

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A{"接收者已有此通知串？"} -->|否| B["建立通知串，預設未儲存"]
    A -->|是| C{"仍訂閱且事件時間不早於接收起點？"}
    C -->|否| D["保留版本與個人狀態"]
    C -->|是| E{"指派版本更高？"}
    E -->|否| D
    E -->|是| F["更新版本，保留儲存旗標與較晚的排序時間"]
    B --> G["標為未讀、未處理"]
    F --> G
```

[指派與提及](../../../src/contexts/repository/domain/inbox/thread.ts)各自比對版本。已有提及通知串時，首次指派也要檢查訂閱與接收起點。

手動切換只改指定旗標。Inbox 僅列未處理項，取消已處理即返回，不改來源狀態或指派。Saved（已儲存）與 Done（已處理）可重疊，皆可篩選未讀。[領域模型第 17 章](../platform/domain-model.md#17-通知訂閱與收件匣notification--inbox) · [GitHub 通知契約](https://docs.github.com/en/rest/activity/notifications)

### 訂閱與分頁

訂閱決定後續事件接收資格，可在 Inbox 切換。指派可啟用個別資源訂閱，停收仍停收，僅 Watch 不自動訂閱。[事件、政策、接收窗口與有界投遞](../../../src/contexts/repository/CONTEXT.md)

每頁最多 40 條，逐頁依當前交易重驗來源權限。撤權或來源消失時限制名稱、明細、計數、操作與導覽。Cursor 保存 Firestore 查詢時間與最後可見 Thread 排序鍵，快照到期從首頁重查。

### 寫入後的查詢刷新

[通知 Query Key](../../../src/app/features/repository/query-keys.ts) 依實際來源分開失效。成功變更 Watch 只重驗目標庫的 Watch 設定及本人的追蹤總覽，不重讀既有 Thread 與其計數。成功變更 Thread 旗標時重驗本人明細；done 另重驗未處理庫計數，subscribed 另重驗資源訂閱計數，read／saved 不改這兩項計數。寫入失敗或結果不確定時保留本人的通知範圍重驗，不依舊結果推斷授權；帳戶撤權仍走原有的跨來源清除流程。其他身分的快取不受影響，同批讀取由既有刷新器合併。

### IAM 邀請

IAM 持有邀請狀態與接受操作，不建立 Notification Thread 或額外授權。一般 Inbox 僅列待處置邀請，完成後從通知中心「邀請」重讀。具名 Repository 邀請僅在發起資格、資源世代與受邀者目前皆有效時附來源名稱，歷史或失效項沿用穩定識別。分享連結沿用預覽後主動接受契約。

## 驗收依據

- [領域測試](../../../src/contexts/repository/tests/domain/inbox/thread.test.ts)涵蓋重送、版本倒序、旗標與訂閱。
- [瀏覽器測試](../../../tests/browser/mini-app-navigation.spec.ts)驗證指派通知可批次儲存及標為已處理，並在重整與取消已處理後核對狀態和來源。
- [收件匣交易驗收](../../../tests/integration/notification-inbox.test.ts)以 Emulator 驗證未讀篩選、檢視重疊、計數、來源狀態、訂閱切換、並行異動、跨接收者拒絕、來源消失及分頁期間排序改變。
- [協作投遞驗收](../../../tests/integration/repository-collaboration-notifications.test.ts)涵蓋跨種類識別、分頁、Watch、參與、審查、重送與撤權。
- 使用 [pnpm 驗收入口](../../development/workflow/pnpm.md#驗收入口) 選擇最小充分檢查；正式環境索引、讀取窗口及來源資料在部署前核對。歷史驗收不代表當前版本通過。
