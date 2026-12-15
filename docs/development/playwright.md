# Playwright 驗收

從專案根目錄依變更選擇套件。命令由 [package.json](../../package.json) 定義。

| 套件                                                                | 命令                                         | 驗收範圍                                                                             |
| ------------------------------------------------------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------ |
| [主瀏覽器](../../playwright.config.ts)                              | `pnpm test:playwright`                       | 隔離 Emulator、LIFF Mock 與 Vite 開發伺服器上的 browser、e2e 與正式 HTTP／RPC spec。 |
| [建置產物冒煙測試](../../tests/browser/preview.config.ts)           | `pnpm build` 後執行 `pnpm check:build-smoke` | 使用 Vite preview 檢查既有產物的 SPA 深層連結、HTML 與 API 回應。                    |
| [Firebase 瀏覽器整合](../../tests/firebase/playwright.config.ts)    | `pnpm verify:firebase`                       | 同一隔離 Emulator 先驗 Firebase 身分交換，再驗瀏覽器登入、重讀、Rules 與即時撤權。   |
| [Rich Menu 渲染](../../tests/rich-menu-render/playwright.config.ts) | `pnpm verify:rich-menu`                      | 模擬發布的 Node 測試及瀏覽器渲染；瀏覽器以本機 Vite 開啟編輯器。                     |

日常修改單一旅程或瀏覽器行為時，先[重跑該流程](#重跑單一流程)。修改共用登入或導覽時，以 `pnpm test:playwright` 驗證主套件。跨層交付的完整驗收時機依 [pnpm 指南](pnpm.md#驗收入口)。

## 測試責任與選測

- [Browser](../../tests/browser/README.md)：表單、導覽、版型、瀏覽器能力及畫面更新。
- [E2E](../../tests/e2e/README.md)：跨系統關鍵旅程、授權及持久結果。
- [Integration](../../tests/integration/README.md)：正式 HTTP／RPC、交易與跨域契約；不需要 UI 時使用 API request。Node 測試仍由既有清冊分組。

`pnpm test:playwright` 完整執行三類主套件；不重複執行其他專項。依責任分別使用 `pnpm test:browser`、`pnpm test:e2e`、`pnpm test:api`。各命令均啟動隔離 Emulator；需要附加路徑、名稱、重複或 trace 參數時直接使用既有 `pnpm firebase:exec 'pnpm exec playwright test ...'`。不要把所有測試改成 E2E；UI 以正式 API 或隔離 fixture 準備非待測前置狀態。

## 隔離與重跑

主套件本機完整執行預設單一 worker，因為仍包含固定種子、Demo 資源與 LINE 渠道全域狀態。CI 以 `pnpm test:playwright:isolated` 與 shared 的原生 `--test-list-invert`、`--test-list` 分為三個獨立 Runner；底層沿用原生 Playwright `--grep @isolated` 與 `--grep-invert @isolated`，shared 分片使用 `pnpm firebase:exec` 包住既有選測參數。只有經並行取證的隔離案例使用 2 workers 與 `--fully-parallel`，其餘維持 1 worker。兩組互斥且合併等於主套件；shared 的兩個檔案級分片互斥且合併等於 shared，回歸 Gate 要求三個 matrix Job 均通過。採用 `scopedTest` 的案例，經本地模擬身分、正式 Firebase 登入及獨立 BrowserContext 隔離 Actor；其他案例仍用既有種子。手動建立 BrowserContext 時，使用具名 `scopeBrowserContext(context, origin, scope)` 明確注入相同測試的作用域，再建立頁面；不可假設新 Context 繼承 fixture。採用 scopedTest 不等同於獲得並行資格：若重複並行未通過，保留隔離資料但移除 `@isolated`，以序列組驗收；不可把載入逾時或未執行的案例當成通過。

依 [shared 2/2 清單](../../.github/playwright-shared-2.txt) 分配耗時，路徑相對於 `tests/`。兩片先排除 `@isolated`，1/2 執行清單外的全部案例，2/2 執行清單內的案例。新增檔案預設落在 1/2。調整時用相同參數加 `--list` 比對案例識別，確認兩片無交集且聯集等於 shared，再看成功回歸的實際時間。

非登入待測案例可用 `openScopedPage` 只預選隔離的 LIFF Mock subject，直接導航到目標頁；應用仍完成正式 LINE／Firebase 憑證交換與 Session，fixture 再核對 Actor。登入／登出、重試與身分切換旅程保留實際 UI。資料前置優先使用正式 API，避免將其他功能的 CRUD 全部重走一遍。

先以以下指令驗證隔離切片的獨立重跑與並行（不取代完整回歸）：

```bash
pnpm firebase:exec 'pnpm exec playwright test --grep @isolated --workers=2 --repeat-each=2 --fully-parallel'
```

只在同一作用域內驗證自己的私有資源；全域查詢、固定 Demo、渠道級副作用仍須維持序列或獨立環境。並行度由實測與隔離證據決定。每個 CI matrix Job 各用獨立 Runner 與 Emulator，本機預設一次只啟動一個具名套件。`../../tests/AGENTS.md` · `../../tests/e2e/AGENTS.md`

- **執行**：日常按責任選測，需整組時使用 `pnpm test:playwright:shared` 或 `pnpm test:playwright:isolated`。完整主套件用 `pnpm test:playwright`；CI Matrix 已執行 isolated 及全部 shared 分片時不另跑完整主套件。
- **查產物**：使用 Playwright 預設輸出及 `PLAYWRIGHT_JSON_OUTPUT_FILE` 報表；CI Job Summary 列出各檔案累計測試時間與最慢案例。
- **比較耗時**：固定提交、案例與設定，核對跳過原因，並將安裝、Emulator 啟動及清理計入總時間。

### 重跑單一流程

```bash
pnpm firebase:exec 'pnpm exec playwright test tests/e2e/repository-issues.spec.ts --trace=on'
```

可加 `-g '測試名稱片段'` 選取案例。預設使用 Chromium。設定會根據主機選用已安裝的 Chromium，也可用 `CHROMIUM_PATH` 指向執行檔。

## 本機連接埠

直接執行主瀏覽器套件時，工作區使用 `LINE_TEST_PORT`。獨立的建置冒煙測試使用下一個埠。Firebase 專用套件的預設埠為 5181，可用 `FIREBASE_TEST_PORT` 避開占用。Rich Menu 套件的埠號見其設定。

需要隔離 Emulator 時，從根目錄的 [firebase.json](../../firebase.json) 衍生一份固定名稱的 `.firebase-playwright.local.json`。保留 Rules 和索引路徑，將 Emulator 及 hub、logging 改為空閒的本機埠。該檔已列入 [.gitignore](../../.gitignore)，驗收結束後清理。

```bash
FIREBASE_EMULATOR_CONFIG=.firebase-playwright.local.json LINE_TEST_PORT=44871 \
  pnpm test:playwright
```

## 判讀結果

- 記錄最外層命令的退出碼，以及通過、失敗與跳過的案例數。真實模型案例須明確啟用 `LIVE_CONVERSATION_AI=1`；地圖選址案例須提供 `VITE_GOOGLE_MAPS_BROWSER_KEY`，並以模擬地圖腳本驗證頁面流程。跳過的能力列為待驗收。[群聊測試](../../tests/e2e/line-group-notifications.spec.ts) · [選址測試](../../tests/browser/repository-address.spec.ts)
- 先確認套件有進入測試。Web Server 啟動失敗、連接埠占用與缺少建置產物要和案例的斷言失敗分開記錄。
- 保留失敗案例的路徑、斷言與 `error-context.md`。有 `trace.zip` 時，用 `pnpm exec playwright show-trace <trace.zip>` 回看操作、網路和 DOM。
- 比對 UI 時，記錄測試的視窗寬度、驗證的頁面與狀態。手機寬度下檢查整頁水平溢出、選取狀態與焦點。測試通過只代表案例所斷言的行為成立。
- Firebase Emulator 和 LINE Mock 提供本機證據。正式 Firestore 索引、App Check、實際 LINE 客戶端與外部提供者回應仍需在對應環境驗證。 [Firebase 驗收](firebase.md)
