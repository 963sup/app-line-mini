# bootstrap

- **MAY** 重用無狀態 SDK Client。
- **MUST** Principal、交易 Scope 與處理狀態限當次請求或回呼；強一致的跨域工作共用一次原生交易，經各所有者 Port 執行，訂閱者於提交後接手可靠投遞。[交易與接線](README.md) · [Firestore 存取約束](../infrastructure/persistence/AGENTS.md)
- **MUST** 依既有請求契約使用必填或選填的 Core 主體比對；來源權限及拒絕口徑由具名用例判定。

## 操作與依賴組裝

- **MUST** 以來源具名 Operation 組裝用例、Port、可信 Principal、交易及事件訂閱；同一意圖的不同入口沿用同一來源用例及適用提交邊界。
- **MUST** 在相同技術語意與生命週期下共用依賴提供者及無狀態 Adapter；跨域強一致工作組合各資料所有者的 Port，將可分步或延後的效果交給具名流程或事件。
- **MUST NOT** 在組裝層定義業務政策、狀態轉移、任何 Firestore 集合或文件讀寫、跨域通用業務分派，或為共用依賴而混用不同請求的身分與交易。
- **MUST** 依 [接線與一致性](README.md) 核對正式入口、來源資格、交易及事件結果。
- **MUST** 跨域注入以實際所需的具名來源能力為限，明確保留來源授權、交易範圍、事件及失敗語意；不得以靜態無環取代執行期驗收。

## 交易組裝與依賴反轉

- **MUST** Bootstrap 只負責選擇具體 Adapter、注入可信 Principal、來源公開能力與技術中立的 Unit of Work，依具名用例的不變量組裝共同 Transaction Scope。可在依賴提供者選擇 SDK Client 或 Adapter 工廠，但不得將具體 Client 或原生 Transaction 傳入 Context。
- **MUST** 新增或重構交易入口時，由 Infrastructure／Integrations 的共用交易執行者建立、提交及終止交易；Bootstrap 不自行呼叫原生 `runTransaction`、開啟巢狀交易、實作回滾或重試策略。缺少共用入口時先補足 Core 契約與具體 Adapter，再接線。
- **MUST** 強一致跨域工作只開啟一次交易，各來源依賴接受同一不透明 TransactionScope，授權重驗與必要寫入同批提交；不可跨執行嘗試保存作用域、混用不同 DB Client 或在回呼中執行不可安全重送的外部副作用。
- **MUST NOT** 透過通用 DI Container、Service Locator、CRUD Repository 或額外交易框架掩蓋來源權責；依既有具名依賴提供者組裝。既有原生交易接線按實際改動逐步遷移，不新增或擴張例外；遷移須驗證原有授權、拒絕、回滾及重送。
