# Playwright 驗收

從專案根目錄依變更選擇套件。命令由 [package.json](../../package.json) 定義。

| 套件                                                                | 命令                                         | 驗收範圍                                                                           |
| ------------------------------------------------------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------- |
| [主瀏覽器](../../playwright.config.ts)                              | `pnpm test:e2e`                              | 隔離 Emulator、LIFF Mock 與 Vite 開發伺服器上的 MINI App 旅程。                    |
| [建置產物冒煙測試](../../tests/browser/preview.config.ts)           | `pnpm build` 後執行 `pnpm check:build-smoke` | 使用 Vite preview 檢查既有產物的 SPA 深層連結、HTML 與 API 回應。                  |
| [Firebase 瀏覽器整合](../../tests/firebase/playwright.config.ts)    | `pnpm verify:firebase`                       | 同一隔離 Emulator 先驗 Firebase 身分交換，再驗瀏覽器登入、重讀、Rules 與即時撤權。 |
| [Rich Menu 渲染](../../tests/rich-menu-render/playwright.config.ts) | `pnpm verify:rich-menu`                      | 模擬發布的 Node 測試及瀏覽器渲染；瀏覽器以本機 Vite 開啟編輯器。                   |

## 分片與重跑

`pnpm verify:browser` 依 Playwright 的檔案級分片同時執行兩組。每組在各自的工作目錄依鎖檔安裝依賴，以一個 worker 使用獨立種子、Emulator、連接埠與 Vite 快取。若根目錄安裝時使用自訂 store，執行分片時可用 `pnpm_config_store_dir` 指向同一位置，重用已下載的套件。各片安裝目錄與 trace 隨該輪驗收目錄保存。測試產物寫在 `.data/verification/browser-*/shard-*/` 下，耗時顯示在終端輸出。可用 `pnpm verify:browser 1` 或 `pnpm verify:browser 2` 重新驗證一整片。使用 `VERIFY_BROWSER_SHARDS=2 pnpm verify` 可讓完整驗收的主瀏覽器階段使用分片。[分片編排](../../scripts/verify/browser.ts)

### 重跑單一流程

```bash
pnpm firebase:exec 'pnpm exec playwright test tests/browser/repository-issues.spec.ts --trace=on'
```

可加 `-g '測試名稱片段'` 選取案例。預設使用 Chromium。設定會根據主機選用已安裝的 Chromium，也可用 `CHROMIUM_PATH` 指向執行檔。每份主瀏覽器測試專案限用一個 worker，避免同時修改共用種子帳戶。需要並行時使用隔離分片。 [瀏覽器測試規則](../../tests/browser/AGENTS.md)

## 本機連接埠

直接執行主瀏覽器套件時，工作區使用 `LINE_TEST_PORT`。獨立的建置冒煙測試使用下一個埠。Firebase 專用套件的預設埠為 5181，可用 `FIREBASE_TEST_PORT` 避開占用。Rich Menu 套件的埠號見其設定。

需要隔離 Emulator 時，從根目錄的 [firebase.json](../../firebase.json) 衍生一份固定名稱的 `.firebase-playwright.local.json`。保留 Rules 和索引路徑，將 Emulator 及 hub、logging 改為空閒的本機埠。該檔已列入 [.gitignore](../../.gitignore)，驗收結束後清理。

```bash
FIREBASE_EMULATOR_CONFIG=.firebase-playwright.local.json LINE_TEST_PORT=44871 \
  pnpm test:e2e
```

## 判讀結果

- 先確認套件有進入測試。Web Server 啟動失敗、連接埠占用與缺少建置產物要和案例的斷言失敗分開記錄。
- 保留失敗案例的路徑、斷言與 `error-context.md`。有 `trace.zip` 時，用 `pnpm exec playwright show-trace <trace.zip>` 回看操作、網路和 DOM。
- 比對 UI 時，記錄測試的視窗寬度、驗證的頁面與狀態。手機寬度下檢查整頁水平溢出、選取狀態與焦點。測試通過只代表案例所斷言的行為成立。
- Firebase Emulator 和 LINE Mock 提供本機證據。正式 Firestore 索引、App Check、實際 LINE 客戶端與外部提供者回應仍需在對應環境驗證。 [Firebase 驗收](firebase.md)
