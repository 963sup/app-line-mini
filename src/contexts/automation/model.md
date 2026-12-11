# Automation 領域模型

## follow-up

Follow-up Run 是一次成功的業務執行。其識別以原 Owner、來源 Repository 與意圖 ID 決定，並記錄來源 Issue、目的 Repository、標題、發起者及目的 Issue ID。發起時來源 Issue 須已關閉，目的庫須未封存。兩筆不同意圖仍可各自建立後續工作。

已有 Run 的重送驗證操作者、兩端與原意圖，回傳既有目的 ID。首次提交在同一交易執行 Repository 的建 Issue 操作並儲存 Run。交易失敗時兩端皆不生效。讀取已成功的 Run 不要求 Issue 維持關閉。

庫內 Actions Run、Issue 關閉、目的 Issue 與其號碼均屬 Repository。LINE 或摘要 worker 的租約屬技術 Adapter。具版次流程、跨帳戶委派、訂閱及非同步對帳按獨立切片核定。

[實作](domain/follow-up/follow-up.ts) · [集合清冊](firestore-collections.json) · [Port](ports.md)

目的庫的可寫資格由 Repository 快照提供。目的 Issue 由來源建立契約提交，Run 固定兩側歸屬世代與本次結果。

## 摘要觸發

每日摘要由既有訂閱喚起。Automation 依曆日判定行程與到期或逾期待辦及提醒，Schedule 和 Project 供應狀態，現行派送路徑繼續負責送達。[程式入口](domain/reminder-trigger/digest-items.ts)
