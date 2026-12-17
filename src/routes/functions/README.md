# RPC Server Functions

## 路徑責任總覽

與 HTTP 共用來源意圖與契約，資源授權及交易留來源。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["具名 RPC"]
    Root --> N1["Server Function · 傳輸驗證"]
    Root --> N2["公開 Operation Contract · Schema"]
    Root --> N3["Bootstrap · 身分與具名用例"]
    Root --> N4["來源結果 · 輸出映射"]
```

[現行架構 · 服務端 Query 與 Command](../../../docs/development/architecture.md#服務端-query-與-command)

應用內具名 RPC 入口 createServerFn → 輸入驗證及身分一致性；輸入驗證及身分一致性 → 經 Bootstrap 執行來源用例；經 Bootstrap 執行來源用例 → 映射回應。

| 位置                                                      | 責任                               |
| --------------------------------------------------------- | ---------------------------------- |
| `<context>/<capability>/*.functions.ts`                   | 來源具名 RPC                       |
| [access](access/) | 現行歷史或相容入口，依清冊定位來源 |
| [rich-menu](rich-menu/)                                   | 平台圖文選單接線                   |

新操作以 [Operation Scaffold](../../../scripts/operation/README.md) 定位來源 Contract、RPC 及測試；保留現有具名 ID 與相容入口。相同業務意圖的 HTTP／RPC 使用相同來源用例；實際 Principal 由伺服器取得，expectedSubject 僅檢查一致性。

[來源公開契約](../../contexts/README.md#公開入口) · [Bootstrap Operation](../../bootstrap/operations/README.md) · [Operation 清冊](../../../docs/development/operations.md) · `AGENTS.md`
