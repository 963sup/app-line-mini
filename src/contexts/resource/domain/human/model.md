# Human · 人力領域模型

人力資源是特定作業可配置的人員能力與時段。人員使用既有 Account 身分；名冊歸 [Account](../../../iam/CONTEXT.md)，當前操作資格由 [IAM](../../../iam/CONTEXT.md)判定。

| 領域概念 | 業務事實 |
| --- | --- |
| 人力需求 | 作業需要的角色或能力、時段與人數。需求由 Repository 作業提出。 |
| 人員能力 Competency | 技能、專長與證照用於匹配需求，與操作授權分開判定。 |
| 可用性 Availability 與產能 Capacity | 時段、休假與既有負載影響可投入人時。最大負載、剩餘產能及衝突處理待定。 |
| 人力配置 Allocation | 具名人員對特定作業與時段的配置承諾。配置及可用時段的權威來源待排班用例確認。 |
| 作業參與 | 人員本人對作業發起簽到或簽退，接受後由 [Repository Activity](../../../repository/domain/activity/README.md#spec)記錄。 |

候選排程（Scheduling）依需求匹配能力、核對可用時段，再指派、改派或解除配置。這些步驟不構成現行簽到前提。配置與實際參與各自有識別與證據。工時計算與核定（Timekeeping）、負載與利用率分析（Utilization）、跨作業時段衝突及請假對配置的影響待政策裁決。

## 參與配對

Repository 先確認當前 Owner 與讀權。Human 限個人庫本人或組織庫現行成員參與。Human 依組織成員與 Owner 資格判定可查閱的範圍。

每位全域 User 跨 Owner、Repository 最多一筆可配對簽到。相對於本次作業，[配對政策](participation.ts)只需要以下狀態。

| 交易中解析的狀態 | 簽到 | 簽退 |
| --- | --- | --- |
| 無有效配對 | 接受 | 衝突 |
| 本作業有有效配對 | 衝突 | 僅可結束當次配對 |
| 其他作業有有效配對 | 衝突 | 衝突 |

指定場次必須相符。請求早於簽到即拒絕，簽退時間取伺服器時間與簽到時間的較大值。
Human 根據 Activity 提供的授權結果、歸屬世代及場次檢查指標。來源失效可替換，指標損壞或簽到時間非有效非負 Date 毫秒整數則拒絕；快捷查詢、作用域查詢及寫入共用此判定。配對結果不推定在場、可排班或已核定工時。

[圍籬](check-geofence.ts)依距離與精度判定定位證據。[重送](check-in-receipt.ts)比對意圖指紋與世代，舊收據沿用動作和指定場次。Repository 負責查權、取得證據及原子提交[活動事實](../../../repository/domain/activity/README.md#spec)。

## 參與及請假

[Participation](participation.ts) 保留實際觀測、獨立的移動與休息區間、補卡提案。[Leave](leave.ts) 處理請假。移動與休息由區間轉移產生 open 或 closed，補卡與請假由來源建立 pending。損壞的起始或申請時間不得轉成已結束或已決定。兩種申請共用[審核條件](../../README.md#spec-第一版操作政策)，終態不可重複決定。

| 待審操作 | 成立後 |
| --- | --- |
| 管理者核准其他人的申請 | approved |
| 管理者拒絕其他人的申請 | rejected |
| 本人撤回 | cancelled |
