# Analytics 開發導覽

組織可見 Repository 與 Project 數量的度量口徑。

**責任邊界：** 來源資源、授權及歷史事實仍由 Repository、Project 等來源持有。未核定的歷史投影不算已交付。

## 目錄樹

```text
analytics/
├── contracts/
├── domain/
└── tests/
```

## 程式安置

| 位置                                                              | 責任         |
| ----------------------------------------------------------------- | ------------ |
| [domain/organization-visibility](domain/organization-visibility/) | 可見資源計算 |

| [tests](tests/) | 本域規則及適用的契約、用例驗收 |

## 公開入口

| 位置                                       | 消費用途       |
| ------------------------------------------ | -------------- |
| [contracts/client.ts](contracts/client.ts) | 客戶端公開契約 |

## 開發路徑與驗收

從 [章程](CONTEXT.md) 確認能力是否生效，依 [通用語言](language.md)、[模型](model.md) 和 [操作與驗收](ports.md) 定位唯一所有者、具名用例與 Port；跨域依 [Domain Map](../domain-map.md) 及 [Context 公開入口規則](../README.md#公開入口)。技術接線依 [Bootstrap](../../bootstrap/README.md) 與 [Infrastructure](../../infrastructure/README.md)；未交付能力不因目錄存在而視為已實作。

驗收入口：[本域操作與驗收](ports.md) · [代表案例或實作](domain/organization-visibility/visible-resources.ts) · [Operation 清冊](../../../docs/development/operations.md)。實際工作依 [作用域規則](AGENTS.md) 選擇最小充分的架構、契約與行為檢查。
