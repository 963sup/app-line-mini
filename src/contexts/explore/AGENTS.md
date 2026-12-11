# Explore 開發指引

- **MUST** 來源查詢帶實際觀看者，測試跨 Owner 同名結果、指定 Scope 與撤權後重新搜尋。
- **MUST** 維持搜尋與瀏覽各自上限；新增索引前先舉證同步查詢限制及來源失效處理。
- **MUST** 搜尋標題比對與排序由 discovery 模組持有；瀏覽由 Repository 當前公開設定決定摘要資格，按來源游標接續。[模型](model.md) · [Port](ports.md)
- **MUST** 全域清單逐頁驗證實際觀看者與來源讀權；搜尋命中、摘要、建議、總數及 facets 使用相同揭露邊界，依[全域資源計畫](../../../docs/design/global-resource-views.md#投影與可靠投遞)驗收撤權與不完整選集。
- **MUST** 指定 Owner 的全域清單直接查該 Owner 的來源；跨 Owner 的 Membership 與直接授權探索用於未指定範圍的查詢。[操作與驗收](ports.md)
