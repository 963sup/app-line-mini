# 原始碼決策

- **MUST** 涉及業務行為時，由實際使用者旅程定位事實所有者 Context，查其 `CONTEXT.md`、相關 `language.md` 與受影響呼叫端；業務規則或交付狀態變更時更新來源章程及入口／驗收證據。
- **MUST** 依不變量分配責任：Domain 判定合法轉移，Application 協調用例與 Port，Infrastructure 實作 I/O，Bootstrap 組裝交易及依賴，Routes 接入傳輸，App 組合互動；具體安置依[原始碼導覽](README.md)及[現行矩陣](../docs/development/architecture.md)。
- **MUST NOT** 將不需延後的效果改為事件。
- **SHOULD** 優先沿用具名入口及鎖定版本的原生能力。
- **MUST** 共用構件具備真實消費者，相同查詢範圍維持單一資料路徑；非同步寫入、訂閱及外部效果考慮身分切換、取消、重送與結果未確認。
- **MUST** 保留錯誤原始診斷，跨程序只傳可公開資訊。
- **MUST NOT** 在授權、安全、協定、清理或可恢復處理邊界以外攔截錯誤。
- **MUST** 依根層規則及變更影響選擇具名檢查或精準案例；依賴或契約變更查 `pnpm check:architecture`，型別查 `pnpm typecheck`，瀏覽器可達性變更驗證正式 Build 與 Bundle。[檢查說明](../docs/development/ast.md)
- **MUST NOT** 因跨層而自動執行全部測試。
- **MUST** 新增業務能力、決定或變更 Context 邊界、跨域協作前，先查 [Domain Map](contexts/domain-map.md)，依[領域文件索引](contexts/README.md#領域文件閱讀索引)定位現行所有者；戰略邊界變更時同步維護地圖，按需讀章程、詞彙、模型及 Port。
- **MUST NOT** 以地圖取代具名契約、來源規則或匯入白名單。

## 依賴反轉與交易治理

- **MUST** 先界定來源業務不變量、資料所有權、合法讀寫及必須共同提交的狀態，再選擇 Port 與技術機制。Domain／Application／公開業務契約不得依賴具體 DB、ORM 或平台 SDK；Core 不依賴 Context 或外層實作。Bootstrap 組裝依賴，Infrastructure 實現 Port，Integrations 封裝供應商協定。
- **MUST** 以單一一致性邊界決定交易執行者；涉及強一致的跨 Context 操作，經各來源 Port 共用同一不透明 Transaction Scope。授權、競爭條件與必要寫入不得拆成互不原子的交易。
- **MUST** 新增交易入口或重構既有交易入口時，沿用 Core 的技術中立交易協定及 Infrastructure 的共用執行機制；若目前缺少共用執行契約，先補足並以真實消費者驗收。不得為每個 Context 另建交易框架。
- **MUST NOT** 將替換技術、共用機制或追求吞吐量作為放寬業務不變量、授權、原子性、隔離或冪等性的理由；不為假設的規模預先引入分片、分散式鎖或多份權威資料。
- **MUST** 變更邊界時同步維護適用架構檢查及具名驗收；既有直接原生交易入口採漸進式收斂，不新增同類違規、不擴張例外、不為一次性全庫重構破壞已成立契約。[架構裁決 0026](../docs/decisions/README.md#decision-0026) · [Core](core/AGENTS.md) · [Bootstrap](bootstrap/AGENTS.md) · [Infrastructure](infrastructure/AGENTS.md)
