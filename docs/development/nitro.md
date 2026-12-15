# Nitro

Nitro 負責把伺服器建置成 Vercel 可部署的產物。專案鎖定 Nitro 3 的 RC，由 `nitro/vite` 接入 Vite。設定在 `VERCEL=1` 的 build 階段啟用 `vercel` preset 與字型依賴追蹤，同時停用 Start 的 SPA 模式。查 preset、追蹤選項與輸出形式時，依該 RC 的套件或發布提交。

## 部署驗收

- Vercel 使用 `vercel.json` 的安裝和建置命令。若需本地重現 preset，可從專案根目錄執行 `VERCEL=1 pnpm build`；以建置日誌和 `.vercel/output` 核對打包及路由。要驗 SPA shell 或客戶端預算時，依 [Vite](vite.md#建置與驗收)使用本機 SPA 建置。
- `vercel.json` 維護排程路徑及 UTC 時間，處理邏輯在對應 Server Route。改動正式入口後，在目標部署核對深層頁面、Server Functions、外部 HTTP 路由及適用的排程執行記錄。需要字型或原生依賴時，從伺服器產物和實際回應驗證。

[Vite 的 Nitro 設定](../../vite.config.ts) · [Vercel 設定](../../vercel.json) · [套件版本](../../pnpm-lock.yaml) · [Nitro RC 發布提交](https://github.com/nitrojs/nitro/tree/c7cf4fe9cc3b0f5a05ca4e48d0ad6d533b03e939) · [Vercel 專案設定](https://vercel.com/docs/project-configuration)
