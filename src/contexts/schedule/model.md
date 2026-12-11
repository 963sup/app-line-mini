# Schedule 領域模型

## appointment

Appointment 是由來源作用域與 ID 定位的聚合根。User 行程由 User 與 ID 定位，Repository 行程由 Owner、Repository 與 ID 定位。時段以 UTC 毫秒的起訖時點表示，起點早於迄點。此值可跨日並與顯示時區獨立。

排程後可按同版次改期或取消，取消是終態。來源未封存且具安排權才提交。安排與取消記錄使用同一根及交易。

Milestone、Issue 或合約期限、Project 視圖與 Conversation 日期投影保留原語意。週期、排他預約、時區換算與 Notification 提醒待另案。議程從明確提供的個人庫及組織庫行程引用讀取當前有效版本；每筆沿用來源完整讀權及歸屬世代。

[實作](domain/appointment/appointment.ts) · [集合清冊](firestore-collections.json) · [Port](ports.md)

行程在原 Repository 歸屬世代內有效。移出後轉回原 Owner 時，上一世代的行程仍不可重開。

## 日期安排

日期型行程與提醒以曆日表達。行程缺日期時仍可保留，Schedule 維護日期修改、完成與取消。日期修改比對畫面讀取的日期，完成或取消的提醒拒絕後續改期。Automation 依原摘要時區判定待送項目，Notification 沿用既有派送路徑。[程式入口](application/commands/calendar-entry/manage-calendar-entry.ts)

直接操作沿用 calendar-entry 曆日模型及取消、完成規則。通知仍依具名訂閱及派送資格運作，直接建立的提醒可在 Tools 管理。
