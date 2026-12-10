# LIFF Mock

本地瀏覽器透過官方 `@line/liff-mock` 驗證 LIFF SDK 的應用接線。從[鎖檔](../../pnpm-lock.yaml)核對外掛與其 `@line/liff` peer。開發入口先註冊 `LiffMockPlugin`，以 `mock: true` 初始化，再透過 `$mock.set` 套用所選的測試身分。

## 操作規格

- 依 [本機開發步驟](line.md#本機開發) 啟動服務，再從測試登入選單選身分。該分頁的 `sessionStorage` 保存測試 subject。瀏覽器 SDK 狀態由 Mock 模擬，伺服器的 LINE HTTP 請求由本機模擬器處理，Auth 與業務資料使用 Firebase Emulator。
- 先確認所需服務埠的占用者。工作區或預覽埠衝突時，可用 `LINE_TEST_PORT` 指定兩個相鄰空埠的起始值；Emulator 埠另依 Firebase 設定。遇到其他任務的程序且無法隔離時，保留程序並回報占用埠。SPA 產物缺少或已過期時先執行 `pnpm build`，然後執行 `pnpm firebase:exec "pnpm exec playwright test tests/browser/session.spec.ts"`。使用鎖定的 `@playwright/test`，根目錄設定會啟動工作區與建置預覽。核對登入、重新載入與登出後的實際狀態。
- 正式輸出的 Mock 排除由 [Vite 建置](vite.md#建置與驗收)檢查，LIFF 瀏覽器實際導流與 Channel 設定由 [LINE 真機驗收](line.md#真機開發)確認。

[Mock 初始化](../../mocks/line/mini-app/init-mock.ts) · [LIFF 入口](../../src/infrastructure/integrations/line/liff/initialize.ts) · [Playwright 設定](../../playwright.config.ts) · [工作階段測試](../../tests/browser/session.spec.ts) · [LINE LIFF Mock 說明](https://developers.line.biz/en/docs/liff/liff-plugin/#liff-mock)
