# Project 開發導覽

獨立專案容器、工作項目收錄、草稿、欄位、視圖、庫導覽關係及待辦。

**責任邊界：** Repository 持有來源 Issue 及建立資格；導覽 Link 與 Item 收錄獨立。

## 程式安置

| 位置                                              | 責任                           |
| ------------------------------------------------- | ------------------------------ |
| [domain/project-field](domain/project-field/)     | 欄位定義及值語意               |
| [domain/project-item](domain/project-item/)       | 收錄、草稿與項目狀態           |
| [domain/project-view](domain/project-view/)       | 視圖                           |
| [domain/project](domain/project/)                 | 專案容器                       |
| [domain/repository-link](domain/repository-link/) | 庫導覽關係                     |
| [domain/task](domain/task/)                       | 個人待辦                       |
| [application/commands](application/commands/)     | 具名寫入用例                   |
| [application/ports](application/ports/)           | 來源出站依賴                   |
| [application/queries](application/queries/)       | 查詢及投影用例                 |
| [tests](tests/)                                   | 本域規則及適用的契約、用例驗收 |

## 公開入口

[消費者與用途](../README.md#公開入口) · [client.ts](contracts/client.ts) · [application.ts](contracts/application.ts) · [persistence.ts](contracts/persistence.ts) · [operations](contracts/operations/)

## 開發路徑與驗收

[章程](CONTEXT.md) · [通用語言](language.md) · [模型](model.md) · [操作與驗收](ports.md) · [代表案例或實作](../../../tests/browser/projects.spec.ts) · [作用域規則](AGENTS.md)
