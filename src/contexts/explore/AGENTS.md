# Explore 開發指引

- 來源查詢須帶實際觀看者；測試跨 Owner 同名結果、指定 Scope 與撤權後重新搜尋。
- 維持搜尋與瀏覽各自的上限。新增索引前，先舉證同步查詢的限制及來源失效處理。
- 標題比對與排序歸 discovery 模組。分別保留搜尋與瀏覽的候選範圍、上限和來源資格查核。 [模型](model.md) · [Port](ports.md)

- 全域清單逐頁驗證實際觀看者與來源讀權。搜尋命中、摘要、建議、總數及 facets 使用相同的揭露邊界，依[全域資源計畫](../../../docs/design/global-resource-views.md#投影與可靠投遞)驗收撤權與不完整選集。
- 指定 Owner 的全域清單直接查該 Owner 的來源；跨 Owner 的 Membership 與直接授權探索用於未指定範圍的查詢。[操作與驗收](ports.md)
