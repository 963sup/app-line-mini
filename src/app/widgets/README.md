# Widget 開發導覽

## 路徑責任總覽

跨域顯示、插槽與事件接線；無直接 RPC 或業務交易。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Widgets"]
    Root --> N1["collaboration／issue-mentions · 協作呈現"]
    Root --> N2["organization／project-repositories／public-repositories · 資源組合"]
    Root --> N3["resource-list／resource-row／resource-search · 清單與搜尋"]
    Root --> N4["來源 Feature · 行為及資料"]
```

[現行架構 · 職責與驗收矩陣](../../../docs/development/architecture.md#職責與驗收矩陣)

各來源公開呈現能力 → Widget 組合；插槽 → Widget 組合；事件接線 → Widget 組合；業務資料與跨域寫入順序 → 不由 Widget 持有。

| 目錄                                          | 現行組合                                                                       |
| --------------------------------------------- | ------------------------------------------------------------------------------ |
| [resource-search](resource-search/)           | 組合 [Account 搜尋表單、偏好與查詢](../features/account/search/)及跨來源結果列 |
| [resource-row](resource-row/)                 | 顯示搜尋與資源清單共用的結果列及連結插槽                                       |
| [resource-list](resource-list/)               | 依目前檢視組合跨來源清單和指派摘要                                             |
| [public-repositories](public-repositories/)   | 組合公開儲存庫目錄與資源列                                                     |
| [issue-mentions](issue-mentions/)             | Issue 提及的資源選取                                                           |
| [organization](organization/)                 | 組織洞察及存取顯示                                                             |
| [project-repositories](project-repositories/) | 專案與儲存庫關聯                                                               |
| [collaboration](collaboration/)               | 個人及組織可見資源現況指標                                                     |

每個 Widget 以具名 `index.ts` 再匯出本能力。單域表單與 Query 屬 [Feature](../features/README.md)；需要決定多步驟異動、局部成功或重送時使用 [Workflow](../workflows/README.md)。Widget 由 Page、Layout 或其他允許的公開組合入口消費，依賴方向以 [App 矩陣](../README.md) 為準。

`AGENTS.md` · [架構檢查](../../../docs/development/verification/ast.md)
