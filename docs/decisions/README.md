# 決策紀錄

本目錄記錄待裁決的問題與已作成決定的理由。業務規格以來源 Context 章程為準，實施順序見 [Domain Map](../../src/contexts/domain-map.md#建議實施順序與未決事項)。

## 查找與更新

先在下表查同一問題是否已有編號，再開啟對應紀錄。狀態以檔案所在目錄為準。

| 目錄                       | 使用時機                                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------ |
| [pending/](pending/)       | 提案尚待裁決。寫下問題、現行做法、需要權責人判定的取捨，以及定案所需的證據。                     |
| [accepted/](accepted/)     | 已有明確採納結論。記錄誰在何時決定、理由、適用範圍與生效條件；交付進度由來源章程與驗收證據維護。 |
| [rejected/](rejected/)     | 提案已被明確否決。記錄決定者、日期及否決理由。仍在等待需求或證據的提案留在 pending/。            |
| [superseded/](superseded/) | 既有決定已被另一項採納決定取代。保留原結論及理由，雙方以編號互相引用。                           |

採納或否決以有權決定者的明確裁決為據。工具查證、測試通過或開發完成均只作為證據；尚無裁決的紀錄保留在 pending/。

新增時檢查四個目錄，取全域最大編號加一，採 `NNNN-kebab-case.md`。編號與檔名在狀態轉換時沿用。一個編號在四個目錄中只有一份紀錄。轉換時移動原檔、更新本索引的目標連結，並核對受影響的章程、設計與驗收。外部文件以本索引的固定錨點（例如 `README.md#decision-0001`）引用。併行新增遇到同號時，保留已合併編號，為新紀錄取下一號並修正引用。

## 編號索引

| 編號                                                                          | 範圍               | 決策問題                                     |
| ----------------------------------------------------------------------------- | ------------------ | -------------------------------------------- |
| <a id="decision-0001"></a>[0001](pending/0001-conversation-ownership.md)      | Conversation       | 群聊審核何時由 Conversation 接手？           |
| <a id="decision-0002"></a>[0002](pending/0002-schedule-authority.md)          | Schedule           | 誰可代表 Repository 安排行程？               |
| <a id="decision-0003"></a>[0003](pending/0003-finance-approval.md)            | Finance            | 誰承擔費用、核准核銷並認定結算？             |
| <a id="decision-0004"></a>[0004](pending/0004-knowledge-publication.md)       | Knowledge          | 哪類主張需要驗證，誰可發布與撤回？           |
| <a id="decision-0005"></a>[0005](pending/0005-content-retention.md)           | Content            | 哪種原檔需要獨立保存？                       |
| <a id="decision-0006"></a>[0006](pending/0006-automation-delegation.md)       | Automation         | 哪個目的命令可以接受跨庫委派？               |
| <a id="decision-0007"></a>[0007](pending/0007-analytics-weekly-closures.md)   | Analytics          | 每週被收錄 Issue 關閉數如何計算？            |
| <a id="decision-0008"></a>[0008](pending/0008-account-identity.md)            | Account／IAM       | 新增登入渠道與帳戶類型時如何確認身分與歸屬？ |
| <a id="decision-0009"></a>[0009](pending/0009-contract-acceptance.md)         | Contract           | 誰能認定履約完成或終止？                     |
| <a id="decision-0010"></a>[0010](pending/0010-project-planning-rights.md)     | Project／IAM       | 專案角色可改哪些規劃資料與來源狀態？         |
| <a id="decision-0011"></a>[0011](pending/0011-repository-workflow.md)         | Repository Actions | 哪個 Workflow 可開放手動執行？               |
| <a id="decision-0012"></a>[0012](pending/0012-explore-discovery.md)           | Explore            | 哪些探索入口需要新的資料來源或索引？         |
| <a id="decision-0013"></a>[0013](pending/0013-notification-project-events.md) | Notification       | 哪些 Project 事件值得通知哪些人？            |

## 已查證的技術依據

- **到期與清除。** Firestore TTL 在到期後非同步刪除。讀取端仍須依當前授權、期限及來源有效性判斷能否揭露。保存目的與年限見 [0005](#decision-0005)。[Firestore TTL](https://firebase.google.com/docs/firestore/ttl)
- **並行提交。** Firestore 可能重新執行交易函式；版本、資格及去重結果須與狀態一起確認。需要對外派送時，在交易中登記工作，提交後執行外部 I/O。[Firestore 交易](https://firebase.google.com/docs/firestore/manage-data/transactions) · [現行交談交易](../design/line-conversation-architecture.md)
- **推播重試。** LINE 支援重試鍵的端點在 24 小時內可用同鍵重試。已接受的同鍵請求會回傳對應的 409；此結果只證明平台接受。[0006](#decision-0006) 的跨庫命令仍須有自己的結果查核。[LINE 重試協定](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/)
