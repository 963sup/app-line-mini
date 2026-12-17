# Project 開發導覽

## 路徑責任總覽

[授權與版本](application/services/project/project-access.ts)由用例解析。草稿轉正須核對 Project 與 Repository 兩端並共同提交。

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Project · 規劃與收錄"]
    Root --> N1["project · 專案容器"]
    Root --> N2["repository-link · 導覽連結"]
    Root --> N3["project-item · 收錄與草稿"]
    Root --> N4["project-field · 欄位"]
    Root --> N5["project-view · 視圖"]
    Root --> N6["task · 個人清單"]
```

[現行架構 · 領域模組的開發基線](../../../docs/development/architecture.md#領域模組的開發基線)

Repository 持有來源 Issue 及建立資格 → Project 收錄；Project → Project 收錄；Project → 專案與個人待辦；Project → 導覽 Link 獨立於 Item 收錄。

## 程式安置

- 專案狀態由 `project` 管理。只變更庫導覽時查 `repository-link`，收錄 Issue 或轉換草稿時查 `project-item`。
- 欄位定義與值的語意由 `project-field` 管理，呈現方式由 `project-view` 管理。
- 個人待辦由 `task` 管理，與專案收錄分開。

## 公開入口

[公開契約](contracts/) · [操作與驗收](ports.md) · [專案操作](../../../tests/browser/projects.spec.ts)。

## 依驗收目標選模組

- [project](domain/project/README.md) — 檢查同名專案的所有者範圍。
- [project-field](domain/project-field/README.md) — 核對欄位值與欄位定義的專案範圍。
- [project-item](domain/project-item/README.md) — 草稿轉成 Issue 後核對收錄身分與來源引用。
- [project-view](domain/project-view/README.md) — 篩選後比對原始收錄集合。
- [repository-link](domain/repository-link/README.md) — 移轉後重驗同一 Owner 條件。
- [task](domain/task/README.md) — 核對個人任務的完成、重開與移交限制。

<a id="architecture"></a>

## 架構與責任

### 責任邊界

[章程](CONTEXT.md) · [領域地圖](../domain-map.md)

### 領域模組

- [專案容器](domain/project/README.md)
- [工作收錄與草稿](domain/project-item/README.md)
- [已儲存視圖](domain/project-view/README.md)
- [專案欄位](domain/project-field/README.md)
- [儲存庫連結](domain/repository-link/README.md)
- [獨立工作清單](domain/task/README.md)

## 驗收規格

<a id="spec-驗收案例"></a>

### 驗收案例

專案收錄 （引用）→ 儲存庫工項；專案收錄 （移除收錄）→ 專案不再列出；儲存庫工項 → 工項與原狀態仍保留。

[交付階段](CONTEXT.md) · [操作與資格](ports.md) · [判定依據](model.md) · [共用流程](../README.md#變更與驗收流程) · [責任邊界](#architecture)

### 對照案例

P1 與 P2 收錄同一 Issue → 解除 P1 收錄；解除 P1 收錄 → P2 與來源 Issue 保留；解除 P1 收錄 → P1 不再列出；P1 不再列出 （重送原轉正命令）→ 不得重新收錄。

[章程](CONTEXT.md) · [manage-issue-items.ts](application/commands/project-item/manage-issue-items.ts) · [相關測試](tests/integration/project-field/manage-fields.test.ts)

## 施工順序

移除收錄後核對來源 Issue 保留原狀。

## 待核對

- [ ] 移除收錄後核對來源 Issue 保留原狀，附操作與測試路徑。
