# shadcn

共用 UI 採用 Base Nova。登錄檔樣式、路徑別名和 CSS 變數設定以 [components.json](../../components.json) 為準。從鎖檔分別核對 `shadcn` CLI 與元件實際匯入的套件（如 `@base-ui/react` 或 `@shadcn/react`）。Registry 原始碼下載後留在專案中，使用端以本地元件公開介面為準。

## 使用端組裝要求

- **MUST** 新增或調整通用互動時先查本地 registry，實際以適用官方元件的具名匯入、JSX、props、slots、events、class 組裝；新增或替換 registry 構件時使用 shadcn MCP 查證 Base Nova、來源及相依。MCP 不可用時記錄原因並以官方 CLI view／dry-run 替代。
- **MUST NOT** 只仿造外觀或形式匯入、以自製同等互動原語取代適用元件、混用 Radix 版，或修改官方 registry 原始碼。業務行為留在 App；全域 token 在 app/styles。
- **MAY** 以原生 HTML 表達語意、容器與 registry 未涵蓋的合理需求；不為達成元件使用率而強迫無關組合。
- **MUST** 驗收實際匯入與 JSX 組合、受影響的可存取名稱、焦點、鍵盤及響應式行為；不以單純 import 次數判定。

## 操作規格

- 先查現有元件與本地展示，再用 shadcn MCP 或 CLI 的 `view` 查 registry。專案以 `pnpm exec shadcn mcp` 啟動 MCP，查詢時保留目前設定的 registry 與樣式。
- 需要引入元件時，先以 `pnpm exec shadcn add <元件> --dry-run` 看檔案和依賴變動，確認範圍後再以相同 CLI 加入。依共用 UI 規則保留既有元件，從使用端透過公開介面組合狀態與業務互動。
- 核對新增路徑、套件鎖檔及樣式來源。從實際畫面驗收鍵盤操作、焦點、可存取名稱、響應式樣式與適用狀態。

[共用 UI 規則](../../src/shadcn/AGENTS.md) · [本地元件導覽](../../src/shadcn/README.md) · [MCP 設定](../../.codex/config.toml) · [shadcn CLI](https://ui.shadcn.com/docs/cli) · [shadcn MCP](https://ui.shadcn.com/docs/mcp) · [版本鎖定](../../pnpm-lock.yaml)
