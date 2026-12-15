# 設計索引

[現行架構基準](../development/architecture.md#現行架構基準) · [整體依賴圖](../development/architecture.md#整體依賴圖) · [跨邊界依賴矩陣](../development/architecture.md#跨邊界依賴矩陣)

先從 [Domain Map](../../src/contexts/domain-map.md) 確認誰持有業務事實，再核對架構允許的依賴。設計文件說明選擇理由與啟用條件，交付狀態回查[來源章程](../../src/contexts/README.md)與[驗收證據](../development/architecture.md#變更與驗收)。

| 要判斷的問題 | 設計依據 | 架構對照 |
| --- | --- | --- |
| 跨資源讀取如何保留來源權限？ | [全域資源](global-resource-views.md)、[通知串](notification-threads.md) | [跨域協作](../development/architecture.md#context-內部構件與跨域協作) |
| Repository 視圖何時共用、重讀或失效？ | [結果契約](repository-reactive-views.md)、[實作路徑](repository-reactive-views-paths.md)、[驗收法則](repository-reactive-views-laws.md)、[Insights](repository-insights-architecture.md) | [讀取、快取與重讀](../development/architecture.md#讀取快取與重讀) |
| LINE 群組能操作哪些資源？ | [責任邊界](line-group-boundaries.md)、[群組交互](line-group-interaction.md) | [LINE 整合](../development/architecture.md#line-整合與執行環境約束) |
| 訊息何時可收集、提交及重送？ | [訊息治理](line-group-message-policy.md)、[對話交易](line-conversation-architecture.md) | [Webhook 接收](../development/architecture.md#line-webhook-接收) |

## 候選設計與外部參考

- [領域模型](domain-model.md)分列現行規則、GitHub 參考與候選概念。新增責任前核對[領域模組](../development/architecture.md#領域模組)。
- [平台審核](platform-review.md)保留尚未啟用的流程與政策選項。
- [GroupScribe 能力對照](groupscribe-capability-extraction.md)列出可借鑑的能力及啟用成本。收集範圍仍依群組訊息治理政策。
