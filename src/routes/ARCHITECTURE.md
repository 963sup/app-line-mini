# 傳輸入口 · 目標架構

保留框架根路由與 HTTP、RPC 傳輸入口。頁面路由由 App 的頁面與版型擁有。

## 目標目錄

```text
src/routes/
├── api/  外部 HTTP 與 Webhook
│   ├── line/  LINE 回呼
│   ├── telegram/  Telegram 回呼
│   └── repositories/  以儲存庫資源定址的 API
└── functions/  內部具名 RPC，按來源能力分組
    ├── iam/  身分操作
    ├── project/  專案操作
    ├── repository/  儲存庫操作
    └── resource/  資源操作
```

## 依賴邊界

傳輸入口使用入站轉接器與 Bootstrap 具名入口。只在共用根路由組裝 App 外框。API 依資源或協定擴充，RPC 依實際用例擴充。

## 歸屬範例

RPC 從伺服器工作階段取得主體。客戶端傳入的預期身分僅供比對。結果由入口轉換為可公開的回應。
