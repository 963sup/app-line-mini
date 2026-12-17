# LIFF Mock

本地瀏覽器透過官方 `@line/liff-mock` 驗證 LIFF SDK 的應用接線。從[鎖檔](../../../../pnpm-lock.yaml)核對外掛與其 `@line/liff` peer。

## 操作規格

<a id="diagram-01"></a>

```mermaid
sequenceDiagram
    participant Tab as 測試分頁
    participant Storage as sessionStorage
    participant Init as initMock
    participant SDK as LIFF SDK
    Tab->>Storage: 保存選定的 subject
    Tab->>Init: 重新載入分頁
    Init->>SDK: 註冊 LiffMockPlugin，初始化 mock 模式
    Init->>Storage: 讀取範圍與 subject
    alt 找到對應測試身分
        Init->>SDK: login 後用 $mock.set 設定測試身分
    else 未選擇或找不到身分
        Init->>SDK: 設定 isLoggedIn 為 false
    end
```

- 依 [本機開發步驟](README.md#本機開發) 啟動服務，再從測試登入選單選身分。瀏覽器 SDK 狀態由 Mock 模擬，伺服器的 LINE HTTP 請求由本機模擬器處理，Auth 與業務資料使用 Firebase Emulator。
- 工作階段回歸使用 `pnpm firebase:exec "pnpm exec playwright test tests/e2e/session.spec.ts"`。主套件在隔離 Emulator 以 `test:serve` 啟動種子、LINE 模擬器與 Vite 開發伺服器。建置預覽及連接埠設定見 [Playwright 驗收](../../verification/playwright.md#本機連接埠)。
- 正式輸出的 Mock 排除由 [Vite 建置](../../stack/vite.md#建置與驗收)檢查，LIFF 瀏覽器實際導流與 Channel 設定由 [LINE 真機驗收](README.md#真機開發)確認。

[Mock 初始化](../../../../mocks/line/mini-app/init-mock.ts) · [LIFF 入口](../../../../src/infrastructure/integrations/line/mini-app/initialize.ts) · [Playwright 設定](../../../../playwright.config.ts) · [工作階段測試](../../../../tests/e2e/session.spec.ts) · [LINE LIFF Mock 說明](https://developers.line.biz/en/docs/liff/liff-plugin/#liff-mock)
