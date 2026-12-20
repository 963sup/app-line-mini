# 傳輸入口 · 目標架構

保留框架根路由與 HTTP、RPC 傳輸入口。頁面路由由 App 的頁面與版型擁有。

## 目標目錄

框架掃描 `src/interfaces/routes/api/`，並從 `src/interfaces/webhooks/{line,telegram}/route.ts` 明確掛載兩個回呼 URL。業務入口由所屬 Context 管理。

- `adapters/inbound/http/` 處理 HTTP 請求。
- `adapters/inbound/functions/` 依能力組織具名 RPC。
- `adapters/inbound/line/` 與 `adapters/inbound/telegram/` 處理通道協定。

## 依賴邊界

傳輸入口使用入站轉接器與 Bootstrap 具名入口。只在共用根路由組裝 App 外框。API 依資源或協定擴充，RPC 依實際用例擴充。

## 歸屬範例

RPC 從伺服器工作階段取得主體。客戶端傳入的預期身分僅供比對。結果由入口轉換為可公開的回應。
