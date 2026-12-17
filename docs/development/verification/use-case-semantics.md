# 用例語意驗收

從 [Operation 清冊](../operations.md#傳輸入口與意圖的雙向對照) 或 [Internal 入口](../operations.md#internal-的事件作業及維運入口) 定位正式入口，再追到來源 Context、公開契約、Application、交易與 Adapter。歷史逐案審查和測試紀錄由 Git 保留；不得當作目前 SHA 的驗收。

## 證明責任

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Call["從 HTTP、RPC、UI 或事件入口送出意圖"] --> Result{"觀察到什麼？"}
    Result -->|成功| Success["重讀事實與適用的事件"]
    Result -->|拒絕| Reject["重讀持久狀態，確認無受保護寫入或成功事件"]
    Result -->|結果不明| Unknown["依原意圖重讀與對帳"]
    Unknown -->|確認已提交| Success
    Unknown -->|仍無法確認| Pending["記錄待核對結果與風險"]
    Success --> Race["如適用，再驗並行與重送"]
    Reject --> Race
```

- 定義 Actor、Resource、Action、Authorization、Policy、State、Event 及預期可觀察結果；識別真正所有者和共同提交的不變量。
- 依情境驗證回滾。具名契約、接線及靜態檢查無法單獨證明執行期行為。
- 不可因重試成功推定原失敗已修正。依 [pnpm 驗收](../workflow/pnpm.md#驗收入口) 選最小充分檢查。
- 記錄實際 SHA、命令、退出碼、覆蓋及阻礙。來源業務規則回寫來源章程及對應測試，不在本頁建立平行業務清冊。

## 尚需證明的風險

- Storage 與 Firestore 無共同原子交易。File 提交結果未知或物件清理失敗時，仍須證明持久化對帳、安全孤兒回收及真實服務故障處理；清除前證明沒有已提交固定版次引用該物件。
- Auth 清理與 Actions 後續執行須保持先提交可恢復事實、後處理效果；真實 LINE、Auth、Firebase App Check、Security Rules 等正式平台行為另取對應證據。
- 以撤權及綁定世代變更重播 LINE 摘要、群組及本人通知，核對沒有發往新收件人。對照管理、相容入口及排程的拒絕與回滾結果。人工核對未保留型別資訊的回呼與技術查詢條件，辨別是否另訂資格、排序或重送政策。
- 每個具名 Action 的動態分支證據須依當前測試來源及執行結果認定；清冊數量不等於測試覆蓋。
