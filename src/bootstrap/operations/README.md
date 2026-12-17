# Operation Composition

## 路徑責任總覽

依 Operation ID 綁定來源用例、授權、Port 與交易；不直接操作集合。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["具名 Operation 組裝"]
    Root --> N1["account／iam／line-identity · 身分與資格"]
    Root --> N2["content／finance／points／project／resource · 來源用例"]
    Root --> N3["repository／issue／repository-events · 庫及協作"]
    Root --> N4["line-messaging／rich-menu／telegram · 具名平台接線"]
```

[現行架構 · Context 公開契約與依賴反轉](../../../docs/development/architecture.md#context-公開契約與依賴反轉)

正式入口具名意圖 → 操作組裝；可信 Principal → 操作組裝；依賴提供者、出站 Port 及交易範圍 → 操作組裝；操作組裝 → 來源用例。

組裝層不持有領域模型或傳輸格式。

| 位置                                                               | 責任                                       |
| ------------------------------------------------------------------ | ------------------------------------------ |
| `<context>/index.server.ts`                                        | HTTP 與 RPC 靜態匯入的具名操作和型別       |
| `<context>/<capability>/*.server.ts`                               | 來源具名操作組裝                           |
| [line-identity](line-identity/)、[line-messaging](line-messaging/) | LINE 身分、Webhook、交付及具名 worker 接線 |
| [repository-events](repository-events/)                            | Repository 事件重送入口                    |

新增操作時，從所屬目錄的 `index.server.ts` 具名再匯出該操作。HTTP 和 RPC 共用同一個匯出。內部組裝直接引用實作，延遲載入的 Session、Token 與選單渲染保留各自的動態匯入。

現有具名入口含歷史平面目錄及相容路徑；新增接線依來源 Context 與能力安置，不以改名破壞公開契約。依賴提供者由 [dependencies](../dependencies/README.md) 維護；事件訂閱由 [events](../events/) 接線。HTTP/RPC 路徑查 [Operation 清冊](../../../docs/development/operations.md)，輸入與輸出由來源 [Context 契約](../../contexts/README.md#公開入口) 管理。

開發例：Repository 建立與讀取接線見 [repository/repository](repository/repository/)；使用既有來源用例而非直接操作集合。

[Bootstrap 分工](../README.md) · `AGENTS.md` · [架構驗收](../../../docs/development/verification/ast.md)
