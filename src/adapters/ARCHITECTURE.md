# 轉接器 · 目標架構

依操作發起方向分組。入站把外部訊息轉成具名意圖，出站把消費端 Port 轉成技術呼叫。

## 目標目錄

```text
src/adapters/
├── in/  入站
│   ├── http/  請求身分與協定轉換
│   ├── line/  登入、Webhook 與事件轉換
│   └── telegram/  更新訊息與命令轉換
└── out/  出站
    ├── persistence/  領域資料與儲存表示的映射
    ├── messaging/  投遞內容與回執映射
    │   ├── line/  LINE 通知
    │   └── telegram/  Telegram 通知
    ├── recognition/  任務指令、輸入限制與候選格式
    │   ├── issue-template-recognition/  工序模板
    │   ├── work-items/  文件工項
    │   └── work-steps/  單行工序候選
    └── integrations/  外部服務結果與消費端錯誤映射
```

## 依賴邊界

同方向模組可組合，兩個方向不互相匯入。依賴 Core 與允許的公開契約。由 Bootstrap 注入技術函式，隔離 SDK 與 Infrastructure。

## 歸屬範例

LINE 入站使用注入的驗簽函式驗證事件，再轉成使用者意圖。帳號是否可綁定由 IAM 判斷。

## OpenAI

recognition/ 使用注入的文件或結構化回應函式。文件任務共用 Recognize 型別，單行工序使用來源提供的嚴格格式驗證。
