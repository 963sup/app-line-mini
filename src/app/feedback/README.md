# Feedback：共用操作回饋

[現行架構 · 職責與驗收矩陣](../../../docs/development/architecture.md#職責與驗收矩陣)

本目錄承擔呈現層共用的操作回饋、錯誤呈現、通知提示及其呈現規則，不持有業務狀態。適用規則見 [AGENTS.md](AGENTS.md)，上層分工見 [App 職責矩陣](../README.md#職責矩陣)。

## 責任邊界

| 責任 | 所有者 |
| --- | --- |
| 業務錯誤語意、成功條件與合法狀態 | 來源 Context 與具名 Operation |
| 操作結果、來源快取及領域互動生命週期 | 來源 Feature |
| 多步驟操作、局部成功、重試與恢復 | 來源 Workflow 或 Feature，依實際作用域 |
| 共用回饋文字、錯誤呈現及通知提示規則 | feedback |
| 通用 UI 互動原語 | [shadcn](../../shadcn/README.md) |
| 路由錯誤邊界及導航 | Routes |

## 現有具名入口

- [failure-text.ts](failure-text.ts)：`failureText(failure: unknown): string` 提供錯誤文字格式化。Response 使用 HTTP status 與 statusText；Error 與其他值採字串表示，含字串 status 的物件採其 status。此函式不是業務錯誤分類器，也不是敏感資訊清理器；呼叫端仍須確保輸入與呈現內容可公開。
- 目前沒有獨立通知提示服務或全域回饋狀態容器；共用提示按實際消費者及既有 UI 原語組合，不預建框架。

## 使用與驗收

來源 Operation 決定結果；Feature 或 Workflow 依該結果管理互動、快取及恢復，feedback 只負責共用呈現。Page、Layout、Widget 經具名入口組合，不在呈現回饋時另判業務成功。驗收依實際消費者涵蓋成功、拒絕及結果未確認；特權診斷、憑證與不可公開內容不得出現在回饋中。
