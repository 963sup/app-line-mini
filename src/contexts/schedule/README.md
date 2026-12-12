# Schedule 開發導覽

正式單次行程及曆日行程、提醒。

**責任邊界：** 其他 Context 的期限、聊天確認及派送時間不是正式行程；排他與週期依章程的生效範圍。

## 目錄樹

```text
schedule/
├── application/
├── contracts/
└── domain/
```

## 程式安置

| 位置                                            | 責任               |
| ----------------------------------------------- | ------------------ |
| [domain/appointment](domain/appointment/)       | UTC 起訖的正式行程 |
| [domain/calendar-entry](domain/calendar-entry/) | 曆日行程與提醒     |
| [application/commands](application/commands/)   | 具名寫入用例       |
| [application/ports](application/ports/)         | 來源出站依賴       |
| [application/queries](application/queries/)     | 查詢及投影用例     |

## 公開入口

| 位置                                                 | 消費用途               |
| ---------------------------------------------------- | ---------------------- |
| [contracts/client.ts](contracts/client.ts)           | 客戶端公開契約         |
| [contracts/application.ts](contracts/application.ts) | Bootstrap 組裝入口     |
| [contracts/persistence.ts](contracts/persistence.ts) | 持久化 Port 與資料協定 |
| [contracts/operations](contracts/operations/)        | 具名入站操作契約       |

## 開發路徑與驗收

從 [章程](CONTEXT.md) 確認能力是否生效，依 [通用語言](language.md)、[模型](model.md) 和 [操作與驗收](ports.md) 定位唯一所有者、具名用例與 Port；跨域依 [Domain Map](../domain-map.md) 及 [Context 公開入口規則](../README.md#公開入口)。技術接線依 [Bootstrap](../../bootstrap/README.md) 與 [Infrastructure](../../infrastructure/README.md)；未交付能力不因目錄存在而視為已實作。

驗收入口：[本域操作與驗收](ports.md) · [代表案例或實作](../../../tests/browser/playground-direct-operations.spec.ts) · [Operation 清冊](../../../docs/development/operations.md)。實際工作依 [作用域規則](AGENTS.md) 選擇最小充分的架構、契約與行為檢查。
