# Operation Composition

本層將正式入口的具名意圖接到來源用例、可信 Principal、出站 Port、依賴提供者及交易範圍。它不是 Domain Model，也不擁有傳輸格式。

## 目錄樹

```text
operations/
├── access/
├── account/
├── activity/
├── automation/
├── content/
├── contract/
├── conversation/
├── explore/
├── finance/
├── iam/
├── interaction/
├── issue/
├── knowledge/
├── line-identity/
├── line-messaging/
├── notification/
├── points/
├── project/
├── repository/
├── repository-events/
├── rich-menu/
├── schedule/
└── tools/
```

| 位置                                                               | 責任                                       |
| ------------------------------------------------------------------ | ------------------------------------------ |
| `<context>/<capability>/*.server.ts`                               | 來源具名操作組裝                           |
| [line-identity](line-identity/)、[line-messaging](line-messaging/) | LINE 身分、Webhook、交付及具名 worker 接線 |
| [repository-events](repository-events/)                            | Repository 事件重送入口                    |
| [tools](tools/)                                                    | 既有工具相容接線，來源業務仍歸各域         |

現有具名入口含歷史平面目錄及相容路徑；新增接線依來源 Context 與能力安置，不以改名破壞公開契約。依賴提供者由 [dependencies](../dependencies/README.md) 維護；事件訂閱由 [events](../events/) 接線。HTTP/RPC 路徑查 [Operation 清冊](../../../docs/development/operations.md)，輸入與輸出由來源 [Context 契約](../../contexts/README.md#公開入口) 管理。

開發例：Repository 建立與讀取接線見 [repository/repository](repository/repository/)，正式行程接線見 [schedule](schedule/)；使用既有來源用例而非直接操作集合。

[Bootstrap 分工](../README.md) · `AGENTS.md` · [架構驗收](../../../docs/development/ast.md)
