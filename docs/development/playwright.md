# Playwright 驗收

在專案根目錄執行。主瀏覽器套件使用本機開發伺服器。建置產物的冒煙測試使用獨立的預覽伺服器。[建置與驗收指令](../../package.json)

```bash
pnpm build
pnpm check:build-smoke
pnpm verify:browser
pnpm firebase:exec 'pnpm exec playwright test --config tests/firebase/playwright.config.ts'
pnpm exec playwright test --config tests/rich-menu-render/playwright.config.ts
```

| 套件                                                                | 驗收範圍                                                 |
| ------------------------------------------------------------------- | -------------------------------------------------------- |
| [瀏覽器流程](../../playwright.config.ts)                            | MINI App 的登入、導覽、儲存庫、專案、通知與工具流程。    |
| [建置產物冒煙測試](../../tests/browser/preview.config.ts)           | 檢查既有建置的 SPA 深層連結、HTML 與 API 回應。          |
| [Firebase 瀏覽器整合](../../tests/firebase/playwright.config.ts)    | 工作區登入與重讀、Firestore 和 Storage Rules、即時撤權。 |
| [Rich Menu 渲染](../../tests/rich-menu-render/playwright.config.ts) | Rich Menu 正式設定與產出的一致性。                       |

## 分片與重跑

`pnpm verify:browser` 依 Playwright 的檔案級分片同時執行兩組。每組維持一個 worker，使用獨立的工作目錄、種子資料、Emulator、連接埠與 Vite 快取。分片結果、耗時與失敗 trace 存在 `.data/verification/browser-*/shard-*/`。可用 `pnpm verify:browser 1` 或 `pnpm verify:browser 2` 重新驗證一整片。日常主瀏覽器入口為 `pnpm test:e2e`；全量驗收預設以一個 worker 執行主瀏覽器套件。使用 `VERIFY_BROWSER_SHARDS=2 pnpm verify` 可改用兩個隔離分片。

### 重跑單一流程

```bash
pnpm firebase:exec 'pnpm exec playwright test tests/browser/repository-issues.spec.ts --trace=on'
```

可加 `-g '測試名稱片段'` 選取案例。預設使用 Chromium。設定會根據主機選用已安裝的 Chromium，也可用 `CHROMIUM_PATH` 指向執行檔。主瀏覽器套件預設使用單一 worker，因為案例會讀取及修改共用種子帳戶。 [瀏覽器測試規則](../../tests/browser/AGENTS.md)

## 本機連接埠

直接執行主瀏覽器套件時，工作區使用 `LINE_TEST_PORT`。獨立的建置冒煙測試使用下一個埠。Firebase 專用套件的預設埠為 5181，可用 `FIREBASE_TEST_PORT` 避開占用。Rich Menu 套件的埠號見其設定。

需要隔離 Emulator 時，從根目錄的 [firebase.json](../../firebase.json) 衍生一份固定名稱的 `.firebase-playwright.local.json`。保留 Rules 和索引路徑，將 Emulator 及 hub、logging 改為空閒的本機埠。該檔已列入 [.gitignore](../../.gitignore)，驗收結束後清理。

```bash
FIREBASE_EMULATOR_CONFIG=.firebase-playwright.local.json LINE_TEST_PORT=44871 \
  pnpm firebase:exec 'pnpm exec playwright test'
```

## 判讀結果

- 先確認套件有進入測試。Web Server 啟動失敗、連接埠占用與缺少建置產物要和案例的斷言失敗分開記錄。
- 保留失敗案例的路徑、斷言與 `error-context.md`。有 `trace.zip` 時，用 `pnpm exec playwright show-trace <trace.zip>` 回看操作、網路和 DOM。
- 比對 UI 時，記錄測試的視窗寬度、驗證的頁面與狀態。手機寬度下檢查整頁水平溢出、選取狀態與焦點。測試通過只代表案例所斷言的行為成立。
- Firebase Emulator 和 LINE Mock 提供本機證據。正式 Firestore 索引、App Check、實際 LINE 客戶端與外部提供者回應仍需在對應環境驗證。 [Firebase 驗收](firebase.md)
