# Vite

Vite 負責開發伺服器、HMR 和建置。從鎖檔核對 Vite、Rolldown 及 React、Tailwind CSS、TanStack Start 外掛的實際版本，再查各工具所負責的階段。路由檔案由 Router 外掛轉成路由樹，Vite 與 Rolldown 負責輸出應用程式。

## 開發

- 本機用 `pnpm dev:vite`，真機用 `pnpm dev:vite --real`。環境設定見 [LINE 開發](../integrations/line/README.md)。用 `TANSTACK_DEVTOOLS=1 pnpm dev:vite` 啟用 TanStack Devtools。
- 真機開發的 HTTPS 入口從已安裝的 Vite 讀取預設檔案拒絕清單，再將本機測試資料與 Firebase 暫存匯出加入 `server.fs.deny`。
- 路由或環境問題先核對啟動命令選出的 mode，再查 `vite.config.ts` 的環境來源與外掛條件。路由生成問題回查 `src/app/pages/`、`src/app/layouts/`（頁面與父版型）、`src/routes/api/`（HTTP）與 `vite.config.ts` 的 Virtual File Routes 掛載設定，由框架更新 `src/routeTree.gen.ts`。

## 建置與驗收

定位本機 SPA 體積超限時，先區分單一 chunk 與入口載入的整組相依。

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Build["pnpm build 成功"] --> Budget["pnpm check:bundle"]
    Budget -->|單一 chunk 超限| Chunk["查原始位元組與輸出 manifest"]
    Budget -->|入口 gzip 超限| Entry["確認裝置、登入與展開狀態"]
    Entry --> Imports["核對 manifest、靜態相依與 loading-membership.json"]
    Chunk --> Code["回查路由分割與動態匯入"]
    Imports --> Code
    Code -->|調整後重建| Build
```

- Preview 預設綁定 IPv4 loopback（127.0.0.1），使 TanStack Start prerender 與 Vite preview 不受 localhost IPv4／IPv6 解析順序差異影響；不對外開放服務，也不改變真機開發設定。
- 在本機 SPA 條件下執行 `pnpm build` 產出應用，`pnpm exec vite preview` 驗證靜態資產與深層頁面導流。要驗正式伺服器建置則依下方 [Nitro 與 Vercel](#nitro-與-vercel) 操作。
- 入口或依賴變更後，建置成功再執行 `pnpm check:bundle`。建置外掛檢查 Mock、開發面板及指定伺服器套件的輸出邊界，包括 Firebase Admin、Google 聯合身分、Vercel OIDC 與 Rich Menu 原生渲染器。Bundle 腳本驗收個別 chunk 原始位元組與 SPA shell、訪客首頁、登入後首頁各自的靜態 JavaScript gzip 預算，並檢查身分 SDK 入口的延遲載入。另以建置產物的 `.vite/loading-membership.json` 驗證實際模組歸屬，避免套件被重新分組後繞過入口限制。已登入首頁自動載入的依賴閉包依行動版、桌面側欄與專案展開狀態分別驗收。限額、排除模組和入口由測試程式維護。[Bundle 驗收入口](../../../tests/integration/client-bundle.ts)
- 依 [App 載入邊界](../../../src/app/README.md#載入邊界) 分開計算靜態入口與使用者實際啟動的模組。帳戶目錄與權限監聽隨工作階段啟動；帳戶切換器計入桌面側欄，在行動版開啟抽屜時才載入。Browse、Explore、Search 及兩種 Profile 的訪客直連計入 Firebase Auth 啟動，排除 LIFF SDK 與登入後頁面。gzip 閉包估算不涵蓋 CSS、網路快取或裝置執行時間。新增自動載入入口時同步更新驗收範圍。
- 行動版 Profile 在抽屜關閉時只計入選取的分頁及自動啟動能力。本人仍保留成就的即時集合；其他帳戶 Profile 不載入本人編輯畫面或 TanStack DB。Repository Rows 使用 StarToggle，可共用星標模組。
- 採用 Rolldown 原生自動分割，不強制將 TanStack DB 套件合併成單一分組，避免 Firestore 共用 chunk 因建置相依而提前引入 DB；登入行動版首頁的存取監聽不應引入 TanStack DB，專案內容須於展開或對應詳情路由啟動。驗收時確認首屏與後續頁面各自在需要時載入資料與功能。

[Vite 設定](../../../vite.config.ts) · [App 指引](../../../src/app/README.md) · [Vite 8.4.1](https://github.com/vitejs/vite/tree/v8.4.1) · [Rolldown 1.3.4 分割說明](https://github.com/rolldown/rolldown/blob/v1.3.4/docs/in-depth/manual-code-splitting.md)

## Nitro 與 Vercel

Nitro 3 RC 由 `nitro/vite` 接入，`VERCEL=1` 建置啟用 vercel preset、字型依賴追蹤並停用 Start SPA 模式。從根目錄依 `vercel.json` 重現 `VERCEL=1 pnpm build`，核對 `.vercel/output` 路由與依賴及打包日誌。正式變更另於獲授權的目標部署核對深層頁面、Server Functions、HTTP 路由、排程執行紀錄與需要的原生依賴及字型；本機建置不證明正式服務結果。排程路徑及 UTC 時間由 `vercel.json` 維護，處理邏輯在對應 Server Route。

[部署設定](../../../vercel.json) · [套件鎖檔](../../../pnpm-lock.yaml) · [Nitro RC 發布提交](https://github.com/nitrojs/nitro/tree/c7cf4fe9cc3b0f5a05ca4e48d0ad6d533b03e939) · [Vercel 專案設定](https://vercel.com/docs/project-configuration)
