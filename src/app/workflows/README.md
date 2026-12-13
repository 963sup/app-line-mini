# Workflow 開發導覽

Workflow 協調可分步的業務旅程，消費來源 Feature 的具名操作及公開狀態。它持有步驟、局部成功、恢復與跨域快取協調，而非伺服器的業務不變量。

## 目錄樹

```text
workflows/
├── contract-registration/
├── contract-trace/
├── playground/
├── project/
├── repository/
├── repository-changes/
├── tools/
└── account-selection/
```

| 目錄                                            | 現行責任                 |
| ----------------------------------------------- | ------------------------ |
| [contract-registration](contract-registration/) | 辨識、核對及合約登錄旅程 |
| [contract-trace](contract-trace/)               | 工序模板與追溯步驟       |
| [playground](playground/)                       | 操作資源作用域協調       |
| [repository-changes](repository-changes/)       | 儲存庫變更後的快取協調   |
| [tools](tools/)                                 | 工具工作區及儲存庫作用域 |
| [account-selection](account-selection/)                         | 帳戶選擇及資源查詢刷新     |

公開入口為各旅程的 `index.ts`，具名函式、Hook 或元件可提供步驟與結果回呼。先判斷能否接受部分成功；若必須共同提交，使用來源服務端用例與交易。可分步工作則在中斷後重讀已提交結果，再恢復未完成步驟。

[Feature](../features/README.md) · [App 職責矩陣](../README.md#職責矩陣) · `AGENTS.md`
