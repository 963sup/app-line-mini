# Notification 開發導覽

個人收件匣、Thread 狀態、Watch、訂閱及群組派送資格。

**責任邊界：** 來源事件屬 Repository，群組綁定屬 Interaction，候選屬 Conversation；技術投遞不授予讀權。

## 目錄樹

```text
notification/
├── application/
├── contracts/
├── domain/
└── tests/
```

## 程式安置

| 位置                                                      | 責任                           |
| --------------------------------------------------------- | ------------------------------ |
| [domain/delivery](domain/delivery/)                       | 群組派送資格                   |
| [domain/inbox](domain/inbox/)                             | 通知串、旗標與狀態             |
| [domain/subscription](domain/subscription/) | 庫級 Watch 政策與生效窗口 |
| [application/commands](application/commands/)             | 具名寫入用例                   |
| [application/event-handlers](application/event-handlers/) | 來源事件消費用例               |
| [application/ports](application/ports/)                   | 來源出站依賴                   |
| [application/queries](application/queries/)               | 查詢及投影用例                 |
| [tests](tests/)                                           | 本域規則及適用的契約、用例驗收 |

## 公開入口

| 位置                                                 | 消費用途                |
| ---------------------------------------------------- | ----------------------- |
| [contracts/index.ts](contracts/index.ts)             | 其他 Context 的公開契約 |
| [contracts/client.ts](contracts/client.ts)           | 客戶端公開契約          |
| [contracts/application.ts](contracts/application.ts) | Bootstrap 組裝入口      |
| [contracts/persistence.ts](contracts/persistence.ts) | 持久化 Port 與資料協定  |
| [contracts/operations](contracts/operations/)        | 具名入站操作契約        |

## 開發路徑與驗收

從 [章程](CONTEXT.md) 確認能力是否生效，依 [通用語言](language.md)、[模型](model.md) 和 [操作與驗收](ports.md) 定位唯一所有者、具名用例與 Port；跨域依 [Domain Map](../domain-map.md) 及 [Context 公開入口規則](../README.md#公開入口)。技術接線依 [Bootstrap](../../bootstrap/README.md) 與 [Infrastructure](../../infrastructure/README.md)；未交付能力不因目錄存在而視為已實作。

驗收入口：[本域操作與驗收](ports.md) · [代表案例或實作](../../../tests/integration/notification-inbox.test.ts) · [Operation 清冊](../../../docs/development/operations.md)。實際工作依 [作用域規則](AGENTS.md) 選擇最小充分的架構、契約與行為檢查。
