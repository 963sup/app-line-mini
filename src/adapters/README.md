# Adapters

## 依誰發起操作分流

目前先建立責任邊界。現行入口見 [Routes](../routes/README.md)，平台與儲存實作見 [Infrastructure](../infrastructure/README.md)。下圖表示目標呼叫方向。

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Channel["LINE 或 Telegram"] --> In["in · 驗證與轉換"]
    In --> Intent["Inbound Port · 具名意圖"]
    Intent --> UseCase["來源用例"]
    UseCase --> Need["Outbound Port · 所需能力"]
    Need --> Store["out/persistence · 資料映射"]
    Need --> Provider["out/integrations · 協定轉換"]
    Need --> Delivery["out/messaging · 可靠派送"]
```

[Bootstrap](../bootstrap/README.md) 注入依賴。以群組綁定為例，入站提供已驗證的事件與身分，Account 維護綁定事實，資源來源判定授權。出站依契約保存結果與派送。

逐一遷移具名操作。先核對來源契約、正式消費者和失敗案例，再同步改接、移除舊實作並更新依賴檢查。平台 SDK 與原生交易權限不隨目錄自動轉移。
