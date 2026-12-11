# bootstrap

- **MAY** 重用無狀態 SDK Client。
- **MUST** Principal、交易 Scope 與處理狀態限當次請求或回呼；強一致的跨域工作共用一次原生交易，經各所有者 Port 執行，訂閱者於提交後接手可靠投遞。[交易與接線](README.md) · [Firestore 存取約束](../infrastructure/persistence/AGENTS.md)
- **MUST** 依既有請求契約使用必填或選填的 Core 主體比對；來源權限及拒絕口徑由具名用例判定。

## 操作與依賴組裝

- **MUST** 以來源具名 Operation 組裝用例、Port、可信 Principal、交易及事件訂閱；同一意圖的不同入口沿用同一來源用例及適用提交邊界。
- **MUST** 在相同技術語意與生命週期下共用依賴提供者及無狀態 Adapter；跨域強一致工作組合各資料所有者的 Port，將可分步或延後的效果交給具名流程或事件。
- **MUST NOT** 在組裝層定義業務政策、狀態轉移、私有集合讀寫、跨域通用業務分派，或為共用依賴而混用不同請求的身分與交易。
- **MUST** 依 [接線與一致性](README.md) 核對正式入口、來源資格、交易及事件結果。
