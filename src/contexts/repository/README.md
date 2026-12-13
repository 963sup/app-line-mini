# Repository 開發導覽

儲存庫歸屬、庫內工作、協作、活動及來源事件。

**責任邊界：** Content 持有檔案版次，Project 持有收錄，Contract 持有履約結果，Notification 持有收件匣。

## 目錄樹

```text
repository/
├── application/
├── contracts/
├── domain/
└── tests/
```

## 程式安置

| 位置                                                        | 責任                           |
| ----------------------------------------------------------- | ------------------------------ |
| [domain/actions](domain/actions/)                           | 庫內執行紀錄                   |
| [domain/activity](domain/activity/)                         | 簽到簽退及活動                     |
| [domain/contribution](domain/contribution/)                 | 貢獻統計口徑                   |
| [domain/discussion](domain/discussion/)                     | 討論與答案                     |
| [domain/issue-relation-graph](domain/issue-relation-graph/) | 子問題與依賴關係               |
| [domain/issue](domain/issue/)                               | Issue 狀態、留言與證據關係     |
| [domain/label](domain/label/)                               | 標籤                           |
| [domain/milestone](domain/milestone/)                       | 里程碑                         |
| [domain/pulse](domain/pulse/)                               | 活動概況                       |
| [domain/repository](domain/repository/)                     | 容器與歸屬                     |
| [domain/wiki](domain/wiki/)                                 | Wiki 與版次                    |
| [application/commands](application/commands/)               | 具名寫入用例                   |
| [application/ports](application/ports/)                     | 來源出站依賴                   |
| [application/queries](application/queries/)                 | 查詢及投影用例                 |
| [tests](tests/)                                             | 本域規則及適用的契約、用例驗收 |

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

驗收入口：[本域操作與驗收](ports.md) · [代表案例或實作](../../../tests/e2e/repository-issues.spec.ts) · [Operation 清冊](../../../docs/development/operations.md)。實際工作依 [作用域規則](AGENTS.md) 選擇最小充分的架構、契約與行為檢查。
