# Vite

Vite 負責開發伺服器、HMR 和建置。從鎖檔核對 Vite、Rolldown 及 React、Tailwind CSS、TanStack Start 外掛的實際版本，再查各工具所負責的階段。路由檔案由 Router 外掛轉成路由樹，Vite 與 Rolldown 負責輸出應用程式。

## 開發

- 本機用 `pnpm dev:vite`，真機用 `pnpm dev:vite --real`。環境設定見 [LINE 開發](line.md)。用 `TANSTACK_DEVTOOLS=1 pnpm dev:vite` 啟用 TanStack Devtools。
- 真機開發的 HTTPS 入口從已安裝的 Vite 讀取預設檔案拒絕清單，再將本機測試資料與 Firebase 暫存匯出加入 `server.fs.deny`。
- 路由或環境問題先核對啟動命令選出的 mode，再查 `vite.config.ts` 的環境來源與外掛條件。路由生成問題回查 `src/app/routes/`（頁面）、`src/routes/api/`（HTTP）與 `vite.config.ts` 的 Virtual File Routes 掛載設定，由框架更新 `src/routeTree.gen.ts`。

## 建置與驗收

- Preview 預設綁定 IPv4 loopback（127.0.0.1），使 TanStack Start prerender 與 Vite preview 不受 localhost IPv4／IPv6 解析順序差異影響；不對外開放服務，也不改變真機開發設定。
- 在本機 SPA 條件下執行 `pnpm build` 產出應用，`pnpm exec vite preview` 驗證靜態資產與深層頁面導流。要驗正式伺服器建置則依 [Nitro](nitro.md) 操作。
- 入口或依賴變更後，建置成功再執行 `pnpm check:bundle`。建置外掛檢查 Mock、開發面板及指定伺服器套件的輸出邊界，包括 Firebase Admin、Google 聯合身分、Vercel OIDC 與 Rich Menu 原生渲染器。Bundle 腳本驗收個別 chunk 原始位元組與 SPA shell、訪客首頁、登入後首頁各自的靜態 JavaScript gzip 預算，並檢查身分 SDK 入口的延遲載入。另以建置產物的 `.vite/loading-membership.json` 驗證實際模組歸屬，避免套件被重新分組後繞過入口限制。已登入桌面首頁自動載入的依賴閉包（Auth、存取監聽、側欄與時間軸）亦有獨立總量預算。限額、排除模組和入口由測試程式維護。[Bundle 驗收入口](../../tests/integration/client-bundle.ts)
- 載入治理依 [App 載入邊界](../../src/app/README.md#載入邊界)：Runtime → Session → Route → Interaction。當前 gzip 上限分別為 SPA shell 145,000、訪客首頁靜態 165,000、登入首頁靜態 285,000、登入桌面首頁自動載入依賴閉包 550,000 bytes。閉包估算不是實測網路傳輸量，也不涵蓋每種登入流程、資料傳輸、CSS 或裝置執行時間。新增自動載入入口時同步更新驗收範圍，不以改名或移動 chunk 規避預算。
- 體積超限時，依報錯入口和輸出 manifest 找出新帶入的靜態相依；再從原始碼核對路由分割和動態載入。現有 TanStack DB 分組由 client 環境的 Rolldown `output.codeSplitting.groups` 設定。驗收時確認首屏與後續頁面各自在需要時載入資料與功能。

[Vite 設定](../../vite.config.ts) · [App 指引](../../src/app/README.md) · [Vite 8.4.1](https://github.com/vitejs/vite/tree/v8.4.1) · [Rolldown 1.3.4 分割說明](https://github.com/rolldown/rolldown/blob/v1.3.4/docs/in-depth/manual-code-splitting.md)
