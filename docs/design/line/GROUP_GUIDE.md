# 群組互動

<a id="bind"></a>

## 第一次綁定

1. 在目的群組開頭用 LINE 原生標註選取機器人一次，後面只輸入 `綁定`。本文用 `@Bot 綁定` 表示。手打名稱、標註他人、加上資源 ID 或改用 `綁定專案` 都無法取得證明。
2. 未註冊者先到私訊完成註冊，再回群組發起。已註冊者用同一帳號開啟回覆中的 MINI App 連結，選個人或組織範圍與目標專案、儲存庫。若先建立資源，仍要另行確認綁定。
3. 在十分鐘內確認。證明限本人、原群組、綁定用途且只能使用一次。逾期、已使用或機器人離群後都要重新發起。

未綁定時其他輸入一律靜默，包括 `@Bot 指令`、`註冊`、`查詢群組 ID` 和舊的資源綁定指令。最後一個有效綁定解除後回到此狀態。停用的綁定可由管理者在設定重新啟用。

[事件入口](../../../src/contexts/communication/adapters/inbound/line/line-group-events.adapter.ts) · [綁定 Oracle](../../oracles/channel/group-binding.md) · [入口與靜默 Oracle](../../oracles/integration/line-command-help.md)

## 綁定後

先送 `@Bot 指令`。下列指令都要先原生標註機器人。可見清單依操作者、有效資源和已啟用能力產生，沒有可用能力時不回覆。多目標時依提示選擇，執行前仍會核對權限。

- **管理與工作**。管理者可用 `查詢綁定`、`解除綁定`。專案管理者可處理專案工作。儲存庫依讀取、寫入、維護、管理存取權分別開放 `查詢進度`、`填報進度` 與 `交付`、`質檢`、`驗收`。封存後僅讀。
- **出勤**。`簽到`、`簽退`、`移動`、`取消移動` 開啟 App，`出勤` 和 `請假` 也在 App 處理。多個儲存庫時可用 `@Bot 簽到 <儲存庫 ID>`。有打卡能力且符合資格的組織儲存庫可用 `休息` 直接開始或結束休息，重送前先查狀態。
- **記錄與問答**。政策及管理權允許時可用 `開始記錄`、`停止記錄`。政策擁有者可要求 `群組摘要`。擁有者或獲准成員可用 `問答：上次會議的決議是什麼？` 或標註後直接提問。群組可收到處理回執，內容私訊交付。一般訊息是否收錄另依 [訊息政策](group/message-policy.md) 判斷。

舊事件不能套用後來新增的授權。延遲回覆前還要核對綁定及政策版本。[能力判定](../../../src/contexts/communication/application/channel-resolve-group-actions.query.ts) · [回覆處理](../../../src/bootstrap/operations/line-messaging/line-messaging-line-group-interaction.server.ts) · [事件 Oracle](../../oracles/integration/line-events.md) · [出勤 Oracle](../../oracles/integration/line-operations.md) · [記錄 Oracle](../../oracles/channel/group-recording.md)
