# Page 開發導覽

Page 組成具名完整畫面，接收 Route 提供的定位、導航回呼及必要插槽。來源操作由 Feature 提供，跨域呈現由 Widget 提供，多步驟工作由 Workflow 提供。

## 目錄樹

```text
pages/
├── account/
├── explore/
├── notification/
├── points/
├── profile/
├── project/
├── repository/
├── tools/
└── workspace/
```

| 目錄                                               | 畫面範圍                      |
| -------------------------------------------------- | ----------------------------- |
| [account](account/)、[profile](profile/)           | 帳戶、治理、個人資料          |
| [repository](repository/)、[project](project/)     | 儲存庫與專案畫面              |
| [explore](explore/)、[notification](notification/) | 搜尋探索與通知                |
| [workspace](workspace/)                            | 首頁、Dashboard、Feed、Browse |
| [tools](tools/)                                    | 正式工具及本機 Playground     |

公開入口為具名 `*-page.tsx` 或現行 `*-overview.tsx`。Page 可保存僅屬該畫面的顯示狀態；URL 與 Loader 由 [頁面 Routes](../../routes/_mini-app/README.md) 管理。共用互動放回 [Feature](../features/README.md)，不在 Page 新增資料讀寫路徑。

[App 職責矩陣](../README.md#職責矩陣) · `AGENTS.md` · [Playground 設計](../../../docs/design/playground.md)
