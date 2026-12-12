# Messaging Infrastructure

本層承擔可靠交付、租約、去重、確認及重送等技術機制；業務事件及成功判定由來源 Context 持有。

## 目錄樹

```text
messaging/
├── command-bus/
├── event-bus/
└── message-bus/
```

| 位置                                                                           | 現行責任                   |
| ------------------------------------------------------------------------------ | -------------------------- |
| [command-bus/lease-heartbeat.server.ts](command-bus/lease-heartbeat.server.ts) | 工作租約續期               |
| [event-bus/repository](event-bus/repository/)                                  | Repository 事件投遞        |
| [message-bus](message-bus/)                                                    | 預留目錄，非已交付通用 Bus |

訂閱組裝歸 [Bootstrap events](../../bootstrap/events/)，具名 worker 入口由 Bootstrap 接線；外部 LINE 傳輸歸 [LINE 整合](../integrations/line/README.md)。需共同提交的業務事實與待送紀錄使用同一交易，外部 I/O 在提交後執行。平台接受、業務完成及結果未確認分別對帳。

[作用域規則](AGENTS.md) · [可靠投遞設計](../../../docs/design/global-resource-views.md) · [事件重送驗收](../../../tests/integration/retry-repository-events.test.ts) · [Worker 驗收](../../../tests/integration/worker.test.ts)
