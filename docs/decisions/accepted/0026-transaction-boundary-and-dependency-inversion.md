# 0026 交易邊界與持久化依賴反轉

**已採納設計 · 2026-12-12。** 使用者確認以 DDD／Hexagonal Architecture 統一 Core、Contexts、Bootstrap、Infrastructure、Integrations 及 Persistence 的治理規則。業務不變量及資料所有權先於技術選型；同一一致性邊界只有一個交易執行者。

Core 保有技術中立的 Unit of Work 契約與不透明 TransactionScope；來源 Context 持有具名用例、業務規則與 Outbound Port；Bootstrap 選擇及注入 Adapter、組裝同一交易作用域；Infrastructure 實作來源持久化，Integrations 封裝供應商原生交易、隔離、重試及作用域生命週期。不以抽象化降低原子性、隔離、授權或冪等性。跨域共同提交依來源公開契約使用同一作用域，不另開巢狀交易。

現行 Firestore 及其原生交易維持權威；Points 的 Append-only Ledger、Materialized Balance、Cursor Pagination、Atomic Transaction 屬來源策略，而非全庫通用模型。以企業＋使用者帳戶為最小一致性邊界；先量測競爭與索引成本，不預建分片、分散式鎖或 Redis 權威帳本。

**生效與驗收。** 自本決策起，新建及重構交易入口須依共用契約接線，既有原生交易接線逐步收斂，不擴張例外。既有 TransactionScope 先重用；共用 Unit of Work 執行契約、Points 首切片、相應 Architecture Tests 及回滾／重送／並行驗收須依實際交付認定，不因規範採納即視為實作完成。

規範：[原始碼](../../../src/AGENTS.md) · [Core](../../../src/core/AGENTS.md) · [Contexts](../../../src/contexts/AGENTS.md) · [Bootstrap](../../../src/bootstrap/AGENTS.md) · [Infrastructure](../../../src/infrastructure/AGENTS.md) · [Integrations](../../../src/infrastructure/integrations/AGENTS.md) · [Persistence](../../../src/infrastructure/persistence/AGENTS.md)。
