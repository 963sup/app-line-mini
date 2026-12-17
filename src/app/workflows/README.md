# Workflow 開發導覽

## 路徑責任總覽

處理局部成功、未確認與重讀；必須共同成功的效果仍由伺服器交易決定。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Workflows"]
    Root --> N1["account-selection · 帳戶旅程"]
    Root --> N2["finance／project／repository · 跨步驟操作"]
    Root --> N3["repository-changes · 變更協調"]
    Root --> N4["conversation · 已確認工作與來源協調"]
    Root --> N5["來源 Features · 具名操作"]
```

[現行架構 · 職責與驗收矩陣](../../../docs/development/architecture.md#職責與驗收矩陣)

來源 Feature 的具名操作及公開狀態 → Workflow 分步旅程；Workflow 分步旅程 → 步驟、局部成功及恢復；Workflow 分步旅程 → 跨域快取協調；伺服器 → 維護業務不變量。

| 目錄                                            | 現行責任                           |
| ----------------------------------------------- | ---------------------------------- |
| [finance](finance/)                             | 財務範圍、操作選擇與入帳後快取更新 |
| [project](project/)                             | 專案操作範圍、項目與檢視操作       |
| [repository](repository/)                       | 儲存庫選擇與操作範圍               |
| [repository-changes](repository-changes/)       | 儲存庫變更後的快取協調             |
| [conversation](conversation/) | 已確認工作與來源操作協調 |
| [account-selection](account-selection/)         | 帳戶選擇及資源查詢刷新             |

正式審批頁選定組織後直接開啟待審清單。切換案件、操作或範圍時清除原草稿，核准與發點仍由伺服器共同提交。[雙人驗收](../../../tests/e2e/activity.spec.ts) · [操作切換驗收](../../../tests/browser/finance-points.spec.ts)

公開入口為各旅程的 `index.ts`，具名函式、Hook 或元件可提供步驟與結果回呼。先判斷能否接受部分成功；若必須共同提交，使用來源服務端用例與交易。可分步工作則在中斷後重讀已提交結果，再恢復未完成步驟。

[Feature](../features/README.md) · [App 職責矩陣](../README.md#職責矩陣) · `AGENTS.md`
