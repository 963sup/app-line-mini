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
| <a id="decision-0001"></a>[0001](superseded/0001-conversation-ownership.md)      | Conversation       | 群聊核准對哪個版本有效，何時移交寫入責任？           |
| <a id="decision-0002"></a>[0002](pending/0002-schedule-authority.md)          | Schedule           | 誰可代表 Repository 安排行程？               |
| <a id="decision-0003"></a>[0003](pending/0003-finance-approval.md)            | Finance            | 誰承擔費用、核准核銷並認定結算？             |
| <a id="decision-0004"></a>[0004](pending/0004-knowledge-publication.md)       | Knowledge          | 哪類主張需要驗證，誰可發布與撤回？           |
| <a id="decision-0005"></a>[0005](pending/0005-content-retention.md)           | Content            | 何種內容用途需要獨立保管與重用？                       |
| <a id="decision-0006"></a>[0006](pending/0006-automation-delegation.md)       | Automation         | 哪個目的命令可以接受跨庫委派？               |
| <a id="decision-0007"></a>[0007](pending/0007-analytics-weekly-closures.md)   | Analytics          | 哪些來源事實可支撐每週關閉數？            |
| <a id="decision-0008"></a>[0008](accepted/0008-account-identity.md)            | Account／IAM       | 現行 LINE 身分如何解析到平台帳戶？ |
| <a id="decision-0009"></a>[0009](pending/0009-contract-acceptance.md)         | Contract           | 誰能認定履約完成或終止？                     |
| <a id="decision-0010"></a>[0010](pending/0010-project-planning-rights.md)     | Project／IAM       | 專案角色可改哪些規劃資料與來源狀態？         |
| <a id="decision-0011"></a>[0011](accepted/0011-repository-workflow.md)         | Repository Actions | Repository Actions 最小可執行 Workflow               |
| <a id="decision-0012"></a>[0012](pending/0012-explore-discovery.md)           | Explore            | 哪些探索入口需要新的資料來源或索引？         |
| <a id="decision-0013"></a>[0013](pending/0013-notification-project-events.md) | Notification       | 哪些 Project 事件值得通知哪些人？            |
| <a id="decision-0014"></a>[0014](accepted/0014-foundational-entities.md) | Account／Repository | 五個基礎實體如何定位？ |
| <a id="decision-0015"></a>[0015](accepted/0015-business-capability-scope.md) | 跨域／IAM | 功能作用範圍與領域所有權如何分離？ |
| <a id="decision-0016"></a>[0016](accepted/0016-reminder-schedule-notification.md) | Schedule／Notification | 提醒的時間意圖與投遞由誰管理？ |
| <a id="decision-0017"></a>[0017](accepted/0017-todo-source-ownership.md) | Project／Repository | 待辦如何避免重複工作事實？ |
| <a id="decision-0018"></a>[0018](accepted/0018-finance-expense-scope.md) | Finance | 報帳與帳務如何跨治理範圍？ |
| <a id="decision-0019"></a>[0019](accepted/0019-announcement-publication.md) | Content／Notification | 公告的發布與通知如何分工？ |
| <a id="decision-0020"></a>[0020](accepted/0020-schedule-source-and-calendar.md) | Schedule | 正式排程與來源期限如何共存？ |
| <a id="decision-0021"></a>[0021](accepted/0021-cross-context-capability-governance.md) | IAM／Analytics／Automation | 跨域功能如何統一治理、通知與報表？ |
| <a id="decision-0022"></a>[0022](accepted/0022-context-activation.md) | 七個啟用 Context | 首批能力如何生效，現行群聊如何單一移交？ |
| <a id="decision-0023"></a>[0023](accepted/0023-content-file-ownership.md) | Content／Repository | 庫內檔案與固定版次由誰持有？ |
| <a id="decision-0024"></a>[0024](superseded/0024-points-ownership-and-ledger.md) | Points | 組織積分所有權、交易及授權如何治理？ |
| <a id="decision-0025"></a>[0025](accepted/0025-enterprise-points-issuance.md) | Points | 企業統一發行、組織委派與個人帳本如何治理？ |
| <a id="decision-0026"></a>[0026](accepted/0026-transaction-boundary-and-dependency-inversion.md) | Core／Bootstrap／Infrastructure | 交易邊界與持久化依賴反轉如何治理？ |
| <a id="decision-0027"></a>[0027](accepted/0027-axiomatic-architecture-governance.md) | 全庫 | 如何由公理推導規則並約束架構持續演進？ |

## 已查證的技術依據

- **到期與清除。** Firestore TTL 在到期後非同步刪除。讀取端仍須依當前授權、期限及來源有效性判斷能否揭露。保存目的與年限見 [0005](#decision-0005)。[Firestore TTL](https://firebase.google.com/docs/firestore/ttl)
- **並行提交。** Firestore 可能重新執行交易函式；版本、資格及去重結果須與狀態一起確認。需要對外派送時，在交易中登記工作，提交後執行外部 I/O。[Firestore 交易](https://firebase.google.com/docs/firestore/manage-data/transactions) · [現行交談交易](../design/line-conversation-architecture.md)
- **推播重試。** LINE 支援重試鍵的端點在 24 小時內可用同鍵重試。已接受的同鍵請求會回傳對應的 409；此結果只證明平台接受。[0006](#decision-0006) 的跨庫命令仍須有自己的結果查核。[LINE 重試協定](https://developers.line.biz/en/docs/messaging-api/retrying-api-request/)
