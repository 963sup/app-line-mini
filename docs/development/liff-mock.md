# LIFF Mock

本地瀏覽器透過官方 `@line/liff-mock` 驗證 LIFF SDK 的應用接線。從[鎖檔](../../pnpm-lock.yaml)核對外掛與其 `@line/liff` peer。開發入口先註冊 `LiffMockPlugin`，以 `mock: true` 初始化，再透過 `$mock.set` 套用所選的測試身分。

## 操作規格

- 依 [本機開發步驟](line.md#本機開發) 啟動服務，再從測試登入選單選身分。該分頁的 `sessionStorage` 保存測試 subject。瀏覽器 SDK 狀態由 Mock 模擬，伺服器的 LINE HTTP 請求由本機模擬器處理，Auth 與業務資料使用 Firebase Emulator。
- 工作階段回歸使用 `pnpm firebase:exec "pnpm exec playwright test tests/browser/session.spec.ts"`。主套件在隔離 Emulator 以 `test:workspace` 啟動種子、LINE 模擬器與 Vite 開發伺服器。建置預覽及連接埠設定見 [Playwright 驗收](playwright.md#本機連接埠)。
- 正式輸出的 Mock 排除由 [Vite 建置](vite.md#建置與驗收)檢查，LIFF 瀏覽器實際導流與 Channel 設定由 [LINE 真機驗收](line.md#真機開發)確認。

[Mock 初始化](../../mocks/line/mini-app/init-mock.ts) · [LIFF 入口](../../src/infrastructure/integrations/line/liff/initialize.ts) · [Playwright 設定](../../playwright.config.ts) · [工作階段測試](../../tests/browser/session.spec.ts) · [LINE LIFF Mock 說明](https://developers.line.biz/en/docs/liff/liff-plugin/#liff-mock)
