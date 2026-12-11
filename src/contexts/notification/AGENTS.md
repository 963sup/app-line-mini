# Notification 開發指引

- **MUST** 變更收件匣時以同一來源的不同收件者及撤權後的明細、計數驗收。
- **MUST** 變更事件消費或群組派送時，驗舊事件、重新訂閱、離群與派送前失權。
- **MUST** 恢復通知串使用 inbox 的旗標轉移規則，Repository Watch 與來源 Issue 事件沿用各自契約。[模型](model.md) · [Port](ports.md)
- **MUST** Watch 與通知串維持個人狀態，來源指派與資源讀權沿用 [Resource Relationship](../domain-map.md#resource-relationship)。
- **MUST NOT** 將投遞記錄作為讀取資格。
