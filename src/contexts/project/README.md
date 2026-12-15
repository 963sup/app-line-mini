# Project 開發導覽

獨立專案容器、工作項目收錄、草稿、欄位、視圖、庫導覽關係及待辦。

**責任邊界：** Repository 持有來源 Issue 及建立資格；導覽 Link 與 Item 收錄獨立。

## 程式安置

| 位置                                              | 責任                 |
| ------------------------------------------------- | -------------------- |
| [domain/project-field](domain/project-field/)     | 欄位定義及值語意     |
| [domain/project-item](domain/project-item/)       | 收錄、草稿與項目狀態 |
| [domain/project-view](domain/project-view/)       | 視圖                 |
| [domain/project](domain/project/)                 | 專案容器             |
| [domain/repository-link](domain/repository-link/) | 庫導覽關係           |
| [domain/task](domain/task/)                       | 個人待辦             |

## 公開入口

[client.ts](contracts/client.ts) · [application.ts](contracts/application.ts) · [persistence.ts](contracts/persistence.ts) · [operations](contracts/operations/)

## 開發路徑與驗收

[操作與驗收](ports.md) · [專案操作](../../../tests/browser/projects.spec.ts)。
