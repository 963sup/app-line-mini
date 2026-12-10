# 原始碼決策

- 涉及業務行為時，由實際使用者旅程找出擁有事實的 Context，查其 `CONTEXT.md`、相關 `language.md` 與受影響呼叫端。業務規則或交付狀態變更時更新來源章程及入口／驗收證據。
- 依不變量決定責任。來源 Domain 判定合法轉移，Application 協調用例與 Port，Infrastructure 實作 I/O，Bootstrap 組裝交易及依賴，Routes 接入傳輸，App 組合互動。需延後的效果才使用事件。具體安置查[原始碼導覽](README.md)及[現行矩陣](../docs/development/architecture.md)。
- 先沿用具名入口及鎖定版本的原生能力。共用構件需要真實消費者；相同查詢範圍維持單一資料路徑。非同步寫入、訂閱及外部效果須考慮身分切換、取消、重送與結果未確認。
- 保留錯誤的原始診斷，只在授權、安全、協定、清理或可恢復處理的邊界攔截。跨程序只傳可公開資訊。
- 依根層規則及變更影響選擇具名檢查或精準案例；不得因跨層而自動執行全部測試。依賴或契約查 `pnpm check:architecture`，型別查 `pnpm typecheck`；瀏覽器可達性改動驗證正式 Build 與 Bundle。架構驗證器涵蓋的命名、匯入與公開面規則見[檢查說明](../docs/development/ast.md)。
- **MUST** 新增業務能力、決定或變更 Context 邊界、跨域協作前，先查 [Domain Map](contexts/domain-map.md)，依[領域文件索引](contexts/README.md#領域文件閱讀索引)定位現行所有者。戰略邊界變更時同步維護地圖；按需讀章程、詞彙、模型及 Port。地圖不取代具名契約、來源規則或匯入白名單。

## Code Documentation

- MUST document public contracts, domain invariants, non-obvious decisions, assumptions, constraints, side effects, transaction boundaries, and concurrency semantics.
- MUST use concise English comments and native JSDoc conventions where applicable.
- MUST explain intent, rationale, and semantics not evident from the code.
- MUST maintain and complete relevant documentation alongside code changes.
- MUST NOT introduce redundant, misleading, or obsolete comments.
- MUST verify documentation accuracy, completeness, and consistency as part of task acceptance.
