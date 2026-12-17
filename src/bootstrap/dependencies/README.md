# Dependency Composition

## 路徑責任總覽

注入所需能力，不引入通用 Service Locator 或跨請求交易狀態。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["具名依賴提供者"]
    Root --> N1["account／content／finance"]
    Root --> N2["iam／points／project"]
    Root --> N3["repository · 來源 Adapter"]
    Root --> N4["Infrastructure · 技術實作"]
    Root --> N5["Context Port · 消費者契約"]
```

[現行架構 · 共同交易](../../../docs/development/architecture.md#共同交易)

來源 Port → 依賴提供者；資料所有者 Adapter → 依賴提供者；共享交易範圍 → 依賴提供者；依賴提供者 → Bootstrap 具名 Operation。

| 位置                                                                      | 責任                           |
| ------------------------------------------------------------------------- | ------------------------------ |
| [account](account/)、[iam](iam/)                                          | 帳戶及資格相關依賴             |
| [Resource.Financial](resource/financial.server.ts)                                    | 預算與點數發放的交易依賴       |
| [repository](repository/)、[project](project/)                            | 資源、治理、來源讀寫及跨域協作 |
| [content](content/)、[repository](repository/) | 來源資料及事件消費依賴         |

具名 provider 可在當次交易組合多個所有者的 Port，具體持久化由 [Infrastructure Persistence](../../infrastructure/persistence/README.md) 承接。原有 firestore/ 路徑保留薄型 provider 接線，不持有 Firestore 集合或文件讀寫。集合所有權依來源清冊與架構驗證器。

生命週期：無狀態 SDK 可重用；Principal、交易 Scope 及請求狀態限當次執行。可重試交易回呼內不執行不可回滾的外部效果。

[Bootstrap](../README.md) · `AGENTS.md` · [Firebase 交易](../../infrastructure/integrations/firebase/README.md)
