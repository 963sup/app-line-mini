# bootstrap

- 可重用無狀態 SDK Client；Principal、交易 Scope 與處理狀態限當次請求或回呼。強一致的跨域工作共用一次原生交易，透過各所有者的 Port 執行；訂閱者於提交後接手可靠投遞。[交易與接線](README.md) · [Firestore 存取約束](../infrastructure/persistence/AGENTS.md)
- 依既有請求契約使用必填或選填的 Core 主體比對；來源權限及拒絕口徑由具名用例判定。
