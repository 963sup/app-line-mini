# Persistence Adapters

[現行架構 · Infrastructure 技術實作](../../../docs/development/architecture.md#infrastructure-技術實作)

依資料所有者安置持久化技術實作。各 Context 的 Port、集合清冊及業務不變量決定可操作的資料範圍；技術交易由 Firebase 承接，跨域協作由 Bootstrap 組裝。

| 位置                                                                                   | 責任                                           |
| -------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `<context>/firestore/`                                                                 | 來源 Context 的 Firestore Adapter              |
| [firestore/owner-generation-page.server.ts](firestore/owner-generation-page.server.ts) | 具名共用分頁機制                               |
| [IAM](iam/)                                                                            | 帳戶、名冊、邀請與群組配對                     |
| [Project](project/)                                                                    | 專案、任務與儲存庫關聯                         |
| [Resource](resource/)                                                                  | 人力配對、財務與積分、實體資源、檔案與知識條目 |
| [Repository](repository/README.md)                                                     | 儲存庫、公告、對話快照與確認日期               |

從 [Context 索引](../../contexts/README.md) 定位來源 `firestore-collections.json` 和 `contracts/persistence.ts`（存在時），再由 [Bootstrap 依賴提供者](../../bootstrap/dependencies/README.md) 查交易與消費者。資料讀寫實作歸本目錄；Bootstrap 的 provider 僅注入具名來源能力、用例與交易範圍。所有 Firestore 集合及文件讀寫遵循來源清冊與架構檢查。

Account 與 Relationship 併入 IAM，Content 併入 Repository。此移交只改變來源清冊與 Adapter 路徑，既有集合、文件鍵與歸屬世代均維持原值。Relationship 保持純模型。

技術共用只承擔相同的交易、分頁或資料轉換語意，不共用業務授權及狀態轉移。

`AGENTS.md` · [Firebase 跨域原子性](../integrations/firebase/README.md) · [整合驗收](../../../tests/integration/README.md)

## 交易技術底座

UnitOfWork：（interface）、+run(work) Promise；UnitOfWork ← firestoreUnitOfWork；firestoreUnitOfWork ⇢ runFirestoreTransaction；readFirestoreSnapshot ⇢ runFirestoreTransaction : readOnly；runFirestoreTransaction ⇢ TransactionScope : 每次嘗試新建。

[Project](project/firestore/project.server.ts) 的 change 直接傳遞本次 scope，所有者版本核對、來源讀取與草稿轉換沿用同一交易。見[生命週期驗收](../../contexts/project/tests/integration/project/project-lifecycle.test.ts)及[草稿轉換](../../contexts/project/tests/integration/project-item/convert-draft-issue.test.ts)。

[Firestore executor](../integrations/firebase-admin/firestore/unit-of-work.server.ts) 保留 readOnly、readTime 與 maxAttempts。來源用例決定一致性範圍。

已有交易？ （無）→ 依來源選擇唯讀快照或 Unit of Work；已有交易？ （提供有效 Scope）→ 核對同一資料庫後加入；已有交易？ （僅 Transaction）→ withFirestoreTransactionScope 找到根 Scope？；withFirestoreTransactionScope 找到根 Scope？ （是）→ 核對同一資料庫後加入；withFirestoreTransactionScope 找到根 Scope？ （否）→ 在當次回呼暫時綁定，退出即失效。

[Scope registry](../integrations/firebase-admin/firestore/transaction-scope.server.ts) 管理生命週期。不得在回呼外保留 Scope。

原生回呼可直接使用 transaction 與 scope。[原生執行驗收](../../../tests/integration/firebase-transaction-boundary.test.ts)涵蓋並行、回滾、SDK 重試、巢狀範圍、資料庫隔離與固定 readTime。[Repository 收件匣](../../../tests/integration/notification-inbox.test.ts)歷史分頁與當前授權使用獨立快照。

[stableTupleKey](firestore/stable-tuple-key.server.ts) 對有序 JSON tuple 的 UTF-8 編碼計算 SHA-256。各來源保留原有的命名空間、順序和正規化。原文與二進位內容雜湊另由來源定義。[舊鍵編碼驗收](../../../tests/contract/persistence-mechanisms.test.ts) · [資料回讀驗收](../../../tests/integration/global-resource-pages.test.ts)

[庫內紀錄](firestore/repository-record.server.ts)核對 ownerId、repositoryId、ownerGeneration 與 id。群組工具另核對內層 ID 和[確認來源](../../contexts/repository/model.md#交談證據與後續效果)。只有缺件才回傳 undefined。已有紀錄但定位不符時回傳 null，避免採納流程覆寫其他來源。個人報帳分別核對使用者、草稿或申報的種類、內層 ID 及其文件鍵。

依文件 ID 從游標後讀最多 26 筆 → 有第 26 筆？；有第 26 筆？ （有）→ 取前 25 筆，游標用第 25 筆 ID；有第 26 筆？ （無）→ 取全部，游標為 null；取前 25 筆，游標用第 25 筆 ID & 取全部，游標為 null → 再過濾投影，空頁仍依實體游標續讀。

[documentIdPage](firestore/document-id-page.server.ts) 適用於已授權的庫內當代資料與個人待辦。通知時間複合游標與 Points 帳戶版本游標由來源各自定義。
