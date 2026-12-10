# Schedule 操作、Port 與驗收

**候選契約。** 現行 [Conversation 日期投影](../interaction/domain/confirmed-item/confirmed-tools.ts)及 [Repository Milestone](../repository/domain/milestone/milestone.ts)獨立維護。時間端使用明確時區，依 [Technology Model](../../../docs/development/foundational-models.md#3-technology-model現有技術棧) 選現有 Intl、date-fns 與 UI。

| 能力 → 用例 → 模型                     | Actor、Resource、Action、Authorization   | Policy、State、Event                                                     | Inbound → Outbound／Adapter → Verification                                                   |
| -------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| 安排 → 建立正式行程 → Schedule Event   | 具 Repository 安排權的登入者操作選定範圍 | 正規化時段，建立有效行程。意圖去重                                       | TanStack 表單與具名命令／Valibot → IAM 與來源範圍查核、Firestore 交易 → 整日、時差歧義與重送 |
| 行程維護 → 改期／取消 → Event Revision | 具維護資格的操作者指定當代行程           | 版本相符才改期，取消屬終局。重送回原結果。下游有實際依賴時才發布行程異動 | 具名命令 → 版本交易 → 兩人同改、取消後改期、重送不重複                                       |
| 時間協調 → 查詢議程與可讀重疊 → 時段   | 讀者按真實資源及行程可見性讀限界時間窗   | 時間區間依 [模型](model.md) 計算。重疊不透露無權行程，查詢無事件         | 具名查詢 → 有界時間讀取 → 跨午夜、時區及未授權的重疊均正確                                   |

第一版不訂閱或發布新事件。未來採用聊天意圖時，目的命令同步查證來源版本，提交只修改 Schedule。若有 Reminder 訂閱，版本事件在提交後交付，Notification／其來源重新核對訂閱與收件資格。已取消或更晚版事件需能使舊提醒停止。

**並行反例（待驗）。** 對同一行程版本同時改期及取消，重讀應只有一個合法後繼狀態。另以兩個獨立行程安排相同時間，確認首切片可提示有權看見的重疊。

**模組接線。** 候選行程命令需要當前作用域的安排資格與版本寫入能力。提醒工作如日後採納，只接收已提交版次並另做交付資格查核。
