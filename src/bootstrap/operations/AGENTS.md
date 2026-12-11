# Operation Composition

- **MUST** 依 [Operation Composition 導覽](README.md) 以來源 Context、具名能力及現行契約安置服務端組裝；同一意圖的正式入口共用來源用例及適用交易範圍。
- **MUST** 經具名依賴提供者及來源 Port 取得技術能力；可信 Principal 與請求主體比對沿用既有入口契約。
- **MUST NOT** 在 Operation Composition 直接讀寫集合或文件、定義業務狀態轉移、另建跨域通用管理器，或將 HTTP/RPC 格式當作業務模型。
- **MUST** 變更接線時核對 [Operation 清冊](../../../docs/development/operations.md) 及正式入口的授權、輸出與拒絕結果。
