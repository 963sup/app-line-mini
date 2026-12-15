# Repository 開發導覽

儲存庫歸屬、庫內工作、協作、活動及來源事件。

**責任邊界：** Content 持有檔案版次，Project 持有收錄，Repository 持有協作收件匣。

## 程式安置

| 位置                                                        | 責任                           |
| ----------------------------------------------------------- | ------------------------------ |
| [domain/actions](domain/actions/)                           | 庫內執行紀錄                   |
| [domain/activity](domain/activity/)                         | 簽到簽退及活動                 |
| [domain/contribution](domain/contribution/)                 | 貢獻統計口徑                   |
| [domain/discussion](domain/discussion/)                     | 討論與答案                     |
| [domain/issue-relation-graph](domain/issue-relation-graph/) | 子問題與依賴關係               |
| [domain/issue](domain/issue/)                               | Issue 狀態、留言與證據關係     |
| [domain/label](domain/label/)                               | 標籤                           |
| [domain/location](domain/location/)                         | 座標、球面距離及預報縣市       |
| [domain/milestone](domain/milestone/)                       | 里程碑                         |
| [domain/pulse](domain/pulse/)                               | 活動概況                       |
| [domain/repository](domain/repository/)                     | 容器、完整建立計畫與版本狀態   |
| [domain/wiki](domain/wiki/)                                 | Wiki 與版次                    |
| [application/commands](application/commands/)               | 具名寫入用例                   |
| [application/ports](application/ports/)                     | 來源出站依賴                   |
| [application/queries](application/queries/)                 | 查詢及投影用例                 |
| [tests](tests/)                                             | 本域規則及適用的契約、用例驗收 |

## 公開入口

[消費者與用途](../README.md#公開入口) · [index.ts](contracts/index.ts) · [client.ts](contracts/client.ts) · [application.ts](contracts/application.ts) · [persistence.ts](contracts/persistence.ts) · [operations](contracts/operations/)

## 開發路徑與驗收

[章程](CONTEXT.md) · [通用語言](language.md) · [模型](model.md) · [操作與驗收](ports.md) · [代表案例或實作](../../../tests/e2e/repository-issues.spec.ts) · [作用域規則](AGENTS.md)
