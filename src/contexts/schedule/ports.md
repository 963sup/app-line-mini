# Schedule 操作與 Port

正式單次行程的建立、改期與取消由 read、schedule、reschedule、cancel 接入。來源 Repository 的個人本人或組織直接 Owner 安排、改期和取消。查閱者需有當前完整來源讀權。

個人行程沿用相同操作，省略 `repositoryId` 並以本人為 `ownerId`。`list` 從驗證後的 Principal 取得 User，依 User 識別限定 `scheduleAppointments` 查詢。

按範圍讀與寫行程的交易 Store。Bootstrap 注入 Repository 與 IAM 資格。HTTP `agenda` 每次接受至多 30 個明確引用。Schedule 去重後在同一唯讀交易逐筆解析，略過已取消、無讀權或歸屬世代失效的項目，依起點排列。[議程用例](application/queries/appointment/read-agenda.ts)

工作區表單送出預期的 Session 主體。HTTP 入口以驗證後的主體比對，避免舊畫面在帳戶切換後以另一個 Session 操作。既有無此欄位的請求沿用原授權路徑。

[HTTP](../../routes/api/schedule/appointments/route.ts) · [輸入輸出及 Operation ID](contracts/operations/appointment/appointment.contract.ts) · [Bootstrap](../../bootstrap/operations/schedule/appointment.server.ts) · [用例](application/commands/appointment/manage-appointment.ts) · [出站 Port](application/ports/out/appointment/appointment-store.ts) · [Firestore Adapter](../../infrastructure/persistence/schedule/firestore/appointment.server.ts) · [隔離交易驗證](../../../tests/integration/context-activation.test.ts)

直接 Tools 清單由 Schedule 評估來源管理資格及封存寫入提示，依要求的種類讀取曆日行程或提醒，取消後保留記錄。直接異動先檢查所指定的記錄種類，再判斷封存寫入資格。建立提醒需要曆日。[來源用例](application/commands/calendar-entry/manage-calendar-entry.ts) · [清單與拒絕驗收](../../../tests/integration/context-activation.test.ts)
