# Widget 開發導覽

Widget 組合不同來源的公開呈現能力、插槽與事件接線，不擁有業務資料或跨域寫入順序。

## 目錄樹

```text
widgets/
├── contract-trace/
├── issue-mentions/
├── organization/
├── project-repositories/
└── collaboration/
```

| 目錄                                          | 現行組合              |
| --------------------------------------------- | --------------------- |
| [contract-trace](contract-trace/)             | 合約標的與 Issue 追溯 |
| [issue-mentions](issue-mentions/)             | Issue 提及的資源選取  |
| [organization](organization/)                 | 組織洞察及存取顯示    |
| [project-repositories](project-repositories/) | 專案與儲存庫關聯      |
| [collaboration](collaboration/)                       | 協作概況              |

每個 Widget 以具名 `index.ts` 再匯出本能力。單域表單與 Query 屬 [Feature](../features/README.md)；需要決定多步驟異動、局部成功或重送時使用 [Workflow](../workflows/README.md)。Widget 由 Page、Layout 或其他允許的公開組合入口消費，依賴方向以 [App 矩陣](../README.md) 為準。

`AGENTS.md` · [架構檢查](../../../docs/development/ast.md)
