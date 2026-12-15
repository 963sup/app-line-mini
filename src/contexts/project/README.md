# Project 開發導覽

[現行架構 · 領域模組的開發基線](../../../docs/development/architecture.md#領域模組的開發基線)

Project 管理專案、收錄與個人待辦。Repository 持有來源 Issue 及建立資格；導覽 Link 與 Item 收錄獨立。

## 程式安置

- 專案狀態由 `project` 管理。只變更庫導覽時查 `repository-link`，收錄 Issue 或轉換草稿時查 `project-item`。
- 欄位定義與值的語意由 `project-field` 管理，呈現方式由 `project-view` 管理。
- 個人待辦由 `task` 管理，與專案收錄分開。

## 公開入口

[公開契約](contracts/) · [操作與驗收](ports.md) · [專案操作](../../../tests/browser/projects.spec.ts)。
