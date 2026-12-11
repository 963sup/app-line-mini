# Notification 開發指引

- 變更收件匣需以同一來源的不同收件者及撤權後的明細、計數驗收。
- 變更事件消費或群組派送時，驗舊事件、重新訂閱、離群與派送前失權。
- 恢復通知串時使用 inbox 的旗標轉移規則，Repository Watch 與來源 Issue 事件則沿用各自的契約。 [模型](model.md) · [Port](ports.md)
- Watch 與通知串屬個人狀態，來源指派與資源讀權沿用 [Resource Relationship](../domain-map.md#resource-relationship)；投遞記錄不得作為讀取資格。
