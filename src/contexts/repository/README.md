# Repository 開發導覽

儲存庫歸屬、庫內工作、協作、活動及來源事件。

**責任邊界：** Content 持有檔案版次，Project 持有收錄，Repository 持有協作收件匣。

## 程式安置

| 位置                                                        | 責任                         |
| ----------------------------------------------------------- | ---------------------------- |
| [domain/actions](domain/actions/)                           | 庫內執行紀錄                 |
| [domain/activity](domain/activity/)                         | 簽到簽退及活動               |
| [domain/contribution](domain/contribution/)                 | 貢獻統計口徑                 |
| [domain/discussion](domain/discussion/)                     | 討論與答案                   |
| [domain/issue-relation-graph](domain/issue-relation-graph/) | 子問題與依賴關係             |
| [domain/issue](domain/issue/)                               | Issue 狀態、留言與證據關係   |
| [domain/label](domain/label/)                               | 標籤                         |
| [domain/location](domain/location/)                         | 座標、球面距離及預報縣市     |
| [domain/milestone](domain/milestone/)                       | 里程碑                       |
| [domain/pulse](domain/pulse/)                               | 活動概況                     |
| [domain/repository](domain/repository/)                     | 容器、完整建立計畫與版本狀態 |
| [domain/wiki](domain/wiki/)                                 | Wiki 與版次                  |

## 公開入口

[index.ts](contracts/index.ts) · [client.ts](contracts/client.ts) · [application.ts](contracts/application.ts) · [persistence.ts](contracts/persistence.ts) · [operations](contracts/operations/)

## 開發路徑與驗收

[操作與驗收](ports.md) · [Issue 與留言管理](../../../tests/e2e/repository-issues.spec.ts)。
