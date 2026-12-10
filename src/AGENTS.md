# src

- **Responsibility**　定義原始碼歸屬、入口與執行邊界。
- **Ownership**　各層分工依[架構矩陣](../docs/development/architecture.md#靜態依賴)（我們正在前往 [V2 目標架構](../docs/development/architecture-change-v2.md)），業務事實依來源 Context。
- **Boundary**　Domain 與 Application 經 Port 使用 I/O。跨層只走公開介面，禁止循環依賴及反向匯入呼叫端。
- **Dependencies**　依架構矩陣核對每筆 import、re-export 與動態 import，型別匯入亦須遵守所有權。
- **Public API**　Context 契約、Feature／Widget／Workflow 入口、Bootstrap 操作及具名技術介面各有指定消費者。
- **Placement**　`router.tsx`、`start.ts` 為框架根入口，`routeTree.gen.ts` 由框架生成。其餘按所有權放入對應層。
- **Naming**　目錄及檔案採具體責任的 kebab-case，型別及元件採 PascalCase，函式採 camelCase。框架路由命名依 Routes 規則。
- **Runtime**　共享模組須能由伺服器與瀏覽器載入。`.server.ts` 放特權能力，`.browser.ts` 表達瀏覽器用途，實際保護以 Start 設定與建置為證。
- **Verification**　依根層與 pnpm 指南選測；分層／匯入變更加 check:architecture，Runtime 邊界變更需 Build／Bundle 證據。

[架構規範](../docs/development/architecture.md)（我們正在前往 [V2 目標架構](../docs/development/architecture-change-v2.md)）

- **MUST** 安置、公開面或依賴有變更時查[原始碼導覽](README.md)與目標層相關章節；新增業務能力、變更所有權或跨域協作先查 [Domain Map](contexts/domain-map.md)，業務變更讀來源章程及詞彙。依根層有效指令鏈與現行架構判定。

## 執行與變更決策

依根層三個基礎模型及[推導指南](../docs/development/foundational-models.md)，以 Business → Architecture → Technology → Verification 形成開發閉環。

- **MUST** Business：從實際需求、可信操作者、資源歸屬與操作意圖推導適用的七項語意、合法結果及完成條件；業務規則由來源 Context 維護，不以 UI 或技術限制取代。
- **MUST** Architecture：依不變量、變更原因、所有權及一致性選擇責任層、用例、公開契約與必要交易；先查既有能力、實際呼叫端及現行依賴矩陣，不為模式完整新增構件或 Core 抽象。
- **MUST** Technology：優先組合既有原生 API、型別與具名入口，依 Runtime 選工具、技能與 Adapter；修正根因，不以複製邏輯、繞道匯入、平行機制或擴大作用域掩蓋問題。
- **MUST** Verification：依變更影響核對正式入口、業務結果及必要架構／Runtime 證據；沿用根層最小充分驗收，不增加機械式七項表單、重複文件或無關測試。
- **MUST** 涉及非同步、共享狀態或外部副作用時，辨識生命週期、並行、取消、失敗及結果未確認的情境；只為實際風險設定界限與恢復策略。取消等待不代表已提交的異動回滾。
- **SHOULD** 以可觀察的延遲、讀寫量、請求數、記憶體或使用者等待時間判定效能瓶頸；先移除不必要的工作，再評估快取、並行或新依賴，不為假設性瓶頸增加抽象。
