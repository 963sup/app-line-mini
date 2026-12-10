# Schedule

**設計候選 · 支援子域「行程承諾與時間協調」。** 讓有資格的安排者明確承諾何時發生一件事，並讓查閱者能分辨改期、取消與時段重疊。目標持有正式行程、時段、狀態與時間協調規則。安排者建立和改期，參與者查閱，具名上游提供日期意圖或期限。

## 現行能力與證據

Interaction 已確認行程是來源敏感投影。近期議程提供未來 90 天的日期查閱，時間軸顯示同一批條目。Repository Milestone 用 `dueOn` 表示工作期限。摘要的 UTC 切窗與下一次派送屬 Interaction 的投遞排程。上述均可保留為行事曆的讀取來源。[現行投影](../interaction/domain/confirmed-item/confirmed-tools.ts) · [月曆旅程](../../../tests/browser/line-group-notifications.spec.ts) · [Milestone 查詢驗收](../repository/tests/application/milestone/read-milestones.test.ts) · [摘要設定](../interaction/domain/daily-digest/digest-subscription.ts)

## 邊界與交付

Repository 擁有業務歸屬、Issue/Milestone 與期限，Project 擁有項目及視圖，Contract 擁有履約期限。可在同一 UI 閱讀各日期的具名查詢。Conversation 提供可選的引用而不安排時段。Notification 決定寄送資格，Automation 維護已核准的業務動作及結果。這些角色的執行時間不成為正式行程。[Context Map](../domain-map.md#候選協作)

**啟動條件。** 有安排者需要正式改期／取消、穩定參照或時段協調，且產品核定 Repository 範圍、可見性與時區。第一個切片為手動建立一筆有時段或指定整日的非週期正式行程，支持改期、取消及有界議程。此後若有採用聊天建議的需求，以新命令明示採用並核對當前證據，來源撤回處理依 [模型](model.md)。

**獨立驗收。** 改期後多個讀取畫面回同一識別及新日期，取消停止顯示為有效行程。跨午夜、整日日期、時區跳動及版本衝突均有案例。重疊提示限有權查閱的行程；多人排他預約、週期系列、忙閒隱私與外部日曆雙向同步暫緩。週期例外與衝突是否需要硬拒絕，待具體資源需求決定。

**拆分決定。** 獨立安排權成立才建立行程模組。日期清單可沿用現有來源投影；排他預約及週期系列另待需求。[0002](../../../docs/decisions/README.md#decision-0002)

**能力與事實邊界。** 候選 Schedule 擁有正式安排承諾的身分、改期及取消。Milestone 期限與 Interaction 日期投影各由原來源維護。 [領域模組](../domain-map.md#domain-module-邊界審查) · [本域模型](model.md)
