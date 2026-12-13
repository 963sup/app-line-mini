# Schedule


Tools 日曆同時提供具名 Project 日期／週期、Repository Milestone／Actions 的來源入口與獨立 Schedule 事項。來源投影不持久化為 CalendarEntry；獨立行程及日期提醒仍維持原生命週期與確認引用。來源期限訂閱及送達由 Notification 與 Automation 管理。
現行子域「行程承諾與時間協調」，首批承擔正式單次行程的建立、改期與取消。來源 Repository 的個人本人或組織直接 Owner 安排、改期和取消。查閱者需有當前完整來源讀權。

User 直接擁有的行程由本人建立、修改、取消及查閱。清單依開始時間排列，保留已取消的行程。

Milestone、Issue 或合約期限、Project 視圖與 Conversation 日期投影保留原語意。週期、排他預約、時區換算與 Notification 提醒待另案。議程從明確提供的個人庫及組織庫行程引用讀取當前有效版本；每筆沿用來源完整讀權及歸屬世代。

[模型](model.md) · [Port](ports.md) · [集合清冊](firestore-collections.json) · [職責移交](../responsibility-transfer.md)

## 擴展與生效條件

正式 Repository 行程仍按現行來源契約安排。跨午夜、整日、時區、週期、參與者及排他資源的政策須按具名需求核定；重疊預查不等於排他保證。獨立時間意圖由 Schedule 持有，來源期限保持原所有者；Notification 管投遞及已讀，Automation 管具名自動化意圖。跨域提醒觸發須有穩定識別、當前資格及取消／重送語意，未核定前不得啟用。
