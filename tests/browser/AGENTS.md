# 瀏覽器流程驗收

- **Responsibility**　驗證使用者可觀察的瀏覽器旅程。
- **Ownership**　頁面操作、導航、錯誤狀態及預覽冒煙測試。
- **Boundary**　使用者互動驗收經正式頁面，資料與授權驗收經後端。
- **Dependencies**　Playwright、瀏覽器 support、Emulator 與本機種子。
- **Public API**　根 Playwright 設定及 `preview.config.ts`。
- **Placement**　一般流程 `.spec.ts` 放本層，Firebase／Rich Menu 專項由各自設定接入。
- **Naming**　以使用者旅程與狀態命名案例。
- **Runtime**　Chromium，本機服務及預覽產物依套件設定。
- **Verification**　`pnpm verify:browser`，局部測試依[Playwright 指南](../../docs/development/playwright.md#重跑單一流程)。

- **MUST** 經正式頁面驗證使用者操作的結果。測試可分享網址或返回行為時，實際重整、直連或返回，再檢查畫面與網址。
- **SHOULD** 使用可存取名稱、角色與可觀察狀態定位元素。沿用專案 Playwright 設定的啟動流程；主瀏覽器套件使用 Emulator 與種子帳戶。建置產物冒煙測試使用獨立的預覽設定，執行前須準備目前建置。[Playwright 設定](../../playwright.config.ts) · [登入工具](../support/browser-firebase.ts)
- **SHOULD NOT** 以固定等待時間或增加重試次數代替對就緒狀態的判斷；共用帳戶的案例應先確認資料隔離再增加 workers。
- **MAY** 為純呈現情境攔截讀取回應，例如用大量資料驗證捲動。涉及授權或持久化的驗收應走實際後端入口。[長清單案例](repository-issues.spec.ts)
