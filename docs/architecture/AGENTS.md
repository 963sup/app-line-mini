# DDD × Hexagonal Architecture 實作規則

## 實作

- **MUST** 依共通語言與業務權威劃分 Bounded Context，記錄上下游契約與一致性邊界。重大選型以 ADR 區分目標、遷移與已驗證狀態。
- **MUST** 採用領域共通語言。只實作需求涉及的行為與必要細節。避免空目錄、預留類別、每個名詞各建一個檔案。
- **MUST** Driving Adapter 驗證來源、解析協定、映射身分與意圖。Inbound Port 只定義具名用例的輸入、輸出及錯誤。入口不得直接操作資料庫。
- **MUST** Application 協調用例、授權及交易。Domain 負責業務規則與不變條件，保持獨立於框架、SDK、資料庫和傳輸模型。
- **MUST** 由使用契約的核心層定義 Outbound Port。Driven Adapter 實作契約。若 RepositoryInterface 已代表 Repository，僅建立一份介面。
- **MUST** 由 Composition Root 組裝依賴。避免循環引用及跨 Context 直接操作對方的聚合或資料表。
- **MUST** 未選用時不自行引入 CQRS、Saga、Event Sourcing、Outbox 或 DI Container。若需求需要新增架構選項，列出缺口與影響。

## 開始前

- **MUST** 讀取同目錄的 ARCHITECTURE.md、COMPONENTS.md 和 architecture.yaml，辨識本次變更涉及的 Bounded Context。
- **MUST** 只以 architecture.yaml 決定 Order 範例的選用範圍。正式系統依 docs/development/architecture.md 與來源契約判定。目錄與示意圖中的候選元件不會自動啟用。
- **MUST** 按層檢查元件識別碼、重複項目與必要契約。遇到未知名稱或互相矛盾的設定，指出欄位及最小修正建議，不要猜測業務決策。
- **MUST** 若使用者明確修改選項，同步更新設定與相依的文件。未選用既有元件不代表獲准刪除既有程式碼。

## 驗證與交付

- **MUST** 針對變更執行專案現有的格式、建置及測試流程。涵蓋領域不變條件、用例失敗路徑及受影響的 Adapter 契約。
- **MUST** 檢查核心沒有新增對基礎設施的直接依賴。回報選用元件、變更、測試結果及未驗證項目。

## V3 驗收

- **MUST** 先閱讀 TRACEABILITY.md，區分程式可檢查的約束與須由業務確認的假設。
- **MUST** 執行 python verify.py。若擴充選項，同步修改 COMPONENTS.md 與 architecture.schema.json，增加正反測試。
- **MUST** example/ 為 Order 基準範例。套用其他專案時保留其測試基準，另建實際專案的匯入限制與契約測試。禁止以範例通過推論正式系統通過。
- **MUST** 若已有 AGENTS.md，合併相關規則並保留既有專案指示。不要將參考文件自動覆蓋專案設定。
