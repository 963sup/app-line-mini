# Persistence Adapters

依資料所有者安置持久化技術實作。各 Context 的 Port、集合清冊及業務不變量決定可操作的資料範圍；技術交易由 Firebase 承接，跨域協作由 Bootstrap 組裝。

## 目錄樹

```text
persistence/
├── account/
├── automation/
├── content/
├── contract/
├── conversation/
├── finance/
├── firestore/
├── iam/
├── interaction/
├── knowledge/
├── notification/
├── points/
├── project/
├── repository/
└── schedule/
```

| 位置                                                                                   | 責任                              |
| -------------------------------------------------------------------------------------- | --------------------------------- |
| `<context>/firestore/`                                                                 | 來源 Context 的 Firestore Adapter |
| [firestore/owner-generation-page.server.ts](firestore/owner-generation-page.server.ts) | 具名共用分頁機制                  |
| [interaction](interaction/)                                                            | 群組綁定持久化                    |
| [repository](repository/)                                                              | Repository 來源持久化             |

從 [Context 索引](../../contexts/README.md) 定位來源 `firestore-collections.json` 和 `contracts/persistence.ts`（存在時），再由 [Bootstrap 依賴提供者](../../bootstrap/dependencies/README.md) 查交易與消費者。資料讀寫實作歸本目錄；Bootstrap 的 provider 僅注入具名來源能力、用例與交易範圍。所有 Firestore 集合及文件讀寫遵循來源清冊與架構檢查。

技術共用只承擔相同的交易、分頁或資料轉換語意，不共用業務授權及狀態轉移。

`AGENTS.md` · [Firebase 跨域原子性](../integrations/firebase/README.md) · [整合驗收](../../../tests/integration/README.md)

## 交易技術底座

[Firestore executor](../integrations/firebase/admin/firestore/unit-of-work.server.ts) 為 Persistence 唯一原生開啟入口，與 Core UnitOfWork／readFirestoreSnapshot 共用 SDK 執行及 [Scope registry](../integrations/firebase/admin/firestore/transaction-scope.server.ts)。保留既有 native readOnly、readTime、maxAttempts 等選項；來源用例決定一致性範圍，Adapter 負責 SDK 讀寫。已傳入原生交易或有效 Scope 的合作方直接加入，不額外開啟交易。每次 SDK callback attempt 建立唯一根 Scope，巢狀來源合作共用，回呼結束失效；SDK 可能重用 native Transaction 實例，不能用其身分作 attempt 身分。舊 Bootstrap 及其他 Infrastructure 入口仍沿用受控短生命週期 binding，待各責任層遷移。

本輪已收斂 Persistence 31 個 Adapter 的 89 處原生開啟，所有原有查詢、寫入與原生選項保留；Architecture scanner 前後辨識的其餘 854 個 Firestore 操作及資源路徑相同。 [原生執行驗收](../../../tests/integration/firebase-transaction-boundary.test.ts) 核對並行、rollback、實際 SDK replay、巢狀 scope、資料庫隔離及固定 readTime。Notification 的歷史分頁與當前來源授權仍是獨立快照。

已將 34 個 Adapter 的 41 處相同 SHA-256 JSON tuple encoding 收斂至 [stableTupleKey](firestore/stable-tuple-key.server.ts)，不改任一來源的 tuple 組成、順序、正規化或資料庫鍵值。其餘 raw text／binary hash 不強制統一。[舊鍵編碼驗收](../../../tests/contract/persistence-mechanisms.test.ts) · [資料回讀驗收](../../../tests/integration/global-resource-pages.test.ts)。[documentIdPage](firestore/document-id-page.server.ts) 共用原有 25 筆加一 lookahead 掃描，既有 owner-generation 查詢及個人 Project Task 共享此機制，先產生物理續接鍵再做領域過濾；保留授權、排序和來源查詢。通知的時間複合游標、Points 帳戶版本游標及其他來源專屬分頁保留原語意。不同來源業務版本、鍵命名空間、資料格式與授權政策不得強制合併。Bootstrap 原生交易遷移基線仍由現有 Architecture 驗收獨立管理。
