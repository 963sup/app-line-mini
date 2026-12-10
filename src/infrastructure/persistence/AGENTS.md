# persistence

- **Responsibility**　實作業務 Port 的持久化。
- **Ownership**　按 Context 分組的 Firestore Adapter。
- **Boundary**　以來源 Context 的 Port、資料協定及集合清冊讀寫，跨域交易組裝歸 Bootstrap Dependencies。
- **Dependencies**　使用來源 persistence 契約和 Firebase 基礎設施。
- **Public API**　具名 Port 實作。
- **Placement**　交易內保存模型與讀取投影。
- **Naming**　按資源或 Port 命名。
- **Runtime**　Firestore Admin 與 Storage 寫入在伺服器，純資料映射須維持可共享。
- **Verification**　`pnpm check:architecture` 與受影響 Emulator 整合測試，核對版本、集合所有權、重送及回滾。

## 資料存取與交易

- **MUST** 依資料所有者的查詢語意，以 Firestore 原生 where、orderBy、limit、cursor、索引及必要批次讀取縮小讀取範圍；可能無界成長的集合明確界定頁量、處理批量或資料上限，避免全庫掃描與 N+1。若授權或業務規則無法完全下推，須保持正確可見性、排序及分頁，不得為減少讀取而漏查授權。
- **MUST** 以不變量決定 Transaction、Batch 或單筆寫入；有讀後寫競態的前置條件與相關寫入在適用原子邊界核對。交易回呼依 [Firebase 一致性規則](../integrations/firebase/AGENTS.md#存取與一致性) 可重跑，不包含不可回滾外部效果。
- **MUST** 將儲存文件轉成來源 Port 需要的表示，區分缺失欄位、null、版本與不存在的文件；避免僅以型別斷言把外部資料視為已驗證，依資料來源與實際信任邊界決定必要驗證。
- **SHOULD** 優先使用原生查詢、聚合或批次能力；在實際讀寫成本、延遲或存取需求支持時才增加投影、冗餘欄位或快取，並明確其更新所有者及一致性。
