# 設計索引

[現行架構基準](../development/architecture.md#現行架構基準) · [整體依賴圖](../development/architecture.md#整體依賴圖) · [跨邊界依賴矩陣](../development/architecture.md#跨邊界依賴矩陣)

先從 [Domain Map](../../src/contexts/domain-map.md) 確認誰持有業務事實，再核對架構允許的依賴。設計文件說明選擇理由與啟用條件，交付狀態回查[來源章程](../../src/contexts/README.md)與[驗收證據](../development/architecture.md#變更與驗收)。

## 主題導覽

- 平台願景：將 GitHub 的協作與治理語意用於無程式碼企業營運，統合人、財、物、資訊與無形資源；版本化表示不取代來源領域交易或授權。命名沿用有業務意義的詞，移除軟體開發限定，僅依具體營運需求擴充。現行權責見 [Domain Map](../../src/contexts/domain-map.md)。[候選領域模型](platform/domain-model.md) · [平台審核提案](platform/review.md)
- [跨域協作](collaboration/) · [Repository 視圖](repository/reactive-views/) · [Insights 規格](repository/insights/ui-spec.md)
- [LINE Rich Menu 統一契約（候選）](line/rich-menu.md) · [LINE 群組](line/group/) · [對話交易](line/conversation/architecture.md)
- [C4 架構圖](diagrams/c4/)

| 要判斷的問題                          | 設計依據                                                                                                                                                                                   | 架構對照                                                              |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| 文件如何形成工作並對齊進度？          | [工作規劃、公理與驗收](collaboration/work-planning.md)                                                                                                                                     | [領域邊界](../../src/contexts/domain-map.md)                          |
| 跨資源讀取如何保留來源權限？          | [全域資源](collaboration/global-resource-views.md)、[通知串](collaboration/notification-threads.md)                                                                                        | [跨域協作](../development/architecture.md#context-內部構件與跨域協作) |
| Repository 視圖何時共用、重讀或失效？ | [結果契約](repository/reactive-views/README.md)、[實作路徑](repository/reactive-views/paths.md)、[驗收法則](repository/reactive-views/laws.md)、[Insights](repository/insights/ui-spec.md) | [讀取、快取與重讀](../development/architecture.md#讀取快取與重讀)     |
| LINE 群組能操作哪些資源？             | [責任邊界](line/group/boundaries.md)、[群組交互](line/group/interaction.md)                                                                                                                | [LINE 整合](../development/architecture.md#line-整合與執行環境約束)   |
| 訊息何時可收集、提交及重送？          | [訊息治理](line/group/message-policy.md)、[對話交易](line/conversation/architecture.md)                                                                                                    | [Webhook 接收](../development/architecture.md#line-webhook-接收)      |

## 圖解導覽

從問題進入來源規格；指定程式路徑只維護其 README 的一張總覽圖，詳細驗收以來源文字及測試為準。

| 要釐清的問題                             | 從這些來源開始                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 在 A 工地尚未簽退，抵達 B 時會發生什麼？ | [跨庫案例](../../src/contexts/repository/domain/activity/README.md#spec-活動事實與配對--spec) · [重送對帳](../../src/contexts/repository/domain/activity/README.md#spec-對照案例) · [拒絕原因](../../src/contexts/repository/domain/activity/README.md) · [圍籬邊界](../../src/contexts/repository/domain/geofence/README.md#spec-圍欄政策候選--spec)                  |
| 移動與休息目前能做什麼？                 | [現行場次與候選轉移](../../src/contexts/repository/domain/activity/README.md#spec-現行場次生命週期) · [操作意圖](../../src/contexts/repository/domain/action/README.md#spec-現行寫入時序) · [工作流程](../../src/contexts/repository/domain/actions/README.md#spec-工作流程與打卡分流--spec)                                                                           |
| 簽退後的點數怎麼處理？                   | [試算](../../src/contexts/resource/domain/financial/disbursement/README.md#spec) · [核決與執行](../../src/contexts/resource/domain/financial/disbursement/README.md#spec-對照案例) · [預算](../../src/contexts/resource/domain/financial/budget/README.md#spec-對照案例) · [沖銷](../../src/contexts/resource/domain/financial/points/account/README.md#spec-對照案例) |
| 綁定群組後有哪些操作權？                 | [角色與操作](line/group/interaction.md) · [事件時間](../../src/contexts/iam/domain/group-binding/README.md#spec-對照案例) · [授權重驗](../../src/contexts/iam/domain/relationship/access/README.md#spec-對照案例)                                                                                                                                         |
| 如何從對話追溯工作？                     | [收回與晚到事件](line/group/message-policy.md#生命週期) · [證據與候選](../../src/contexts/repository/domain/conversation/README.md#spec-對照案例) · [工項排程與看板](collaboration/work-planning.md) · [收錄轉正](../../src/contexts/project/domain/project-item/README.md#spec-對照案例)                                                                                 |
| 如何從平台追到交易？                     | [系統](../../README.md) · [入口](../../src/README.md) · [組裝](../../src/bootstrap/README.md#spec-設計決策) · [查詢](repository/insights/ui-spec.md) · [隔離部署](../../src/environments/README.md)                                                                                                                                                                    |

領域模組現況及候選範圍依[唯一 Domain Module Map](../../src/contexts/domain-map.md#domain-module-map)；架構驗收直接核對實際目錄，不再維護手工模組數量圖。

### 依業務與模組找圖

[Context 入口與四個限界上下文](../../src/contexts/README.md#diagram-overview) · [Domain Module Map](../../src/contexts/domain-map.md#domain-module-map) · [全庫圖表清冊](diagrams/catalog.md)。各來源 README 的總覽連到其章程、模型、Ports 與驗收，不再依圖型複製另一套導航。

### 依來源找圖

[圖表清冊](diagrams/catalog.md)可按來源文件定位必要的架構圖與設計圖。

## 候選設計與外部參考

- [多通道工作入口與 Rich Menu（候選）](platform/multi-channel-work-entry/README.md)：註冊生命週期、外部協作、工作上下文、LINE 私聊／群組及 Telegram 的分階段設計與驗收。

- [領域模型](platform/domain-model.md)分列現行規則、GitHub 參考與候選概念。新增責任前核對[領域模組](../development/architecture.md#領域模組)。
- [平台審核](platform/review.md)保留尚未啟用的流程與政策選項。
- [對話能力採用邊界](line/conversation/architecture.md#能力採用邊界)保留未啟用能力、成本與驗收條件；收集範圍仍依群組訊息治理政策。
