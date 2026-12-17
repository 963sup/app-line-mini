# events

## 路徑責任總覽

來源事件在提交後投遞；訂閱各自去重、重驗及提交，失敗不撤銷來源事實。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Repository 事件接線"]
    Root --> N1["repositoryEventSubscribers · 具名訂閱"]
    Root --> N2["checkout · Finance"]
    Root --> N3["assignment／mention／collaboration · Repository"]
    Root --> N4["achievement · Account"]
    Root --> N5["closure／snapshot／line · 後續工作"]
    Root --> N6["repositoryEventBus · 派送組裝"]
```

實作：[repository-event-bus.server.ts](repository-event-bus.server.ts)。
