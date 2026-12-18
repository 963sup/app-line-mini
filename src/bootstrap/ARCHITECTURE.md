# 依賴組裝 · 目標架構

集中選擇具體實作，讓呼叫端取得已完成依賴注入的具名操作。

## 目標目錄

```text
src/bootstrap/
├── dependencies/  按 Context 組裝 Port 實作與技術資源
├── operations/  按能力公開配置完成的用例入口
├── events/  事件處理器與投遞機制接線
└── workers/  背景工作入口與執行資源接線
```

## 依賴邊界

可匯入 Context 公開用例、Port、兩個方向的 Adapters、Infrastructure 伺服器入口、Core 與具名設定。業務步驟留在用例內。

## 歸屬範例

組裝寫入操作時注入 Unit of Work 與儲存 Port。用例傳遞不透明交易範圍，原生交易由 Infrastructure 管理。

## OpenAI

工項與模板用例注入 documentRecognition，單行工序注入 createStructuredResponse 與來源候選契約。LINE 對話分別注入文字、向量、文件和音訊能力。
