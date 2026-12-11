# Browser Verification

以正式頁面與瀏覽器行為驗證使用者旅程，包含導航、身分隔離、來源授權及持久化結果。純呈現與真實後端案例依 [AGENTS.md](AGENTS.md) 分開處理。

| 代表案例 | 驗收目的 |
| --- | --- |
| [playground.spec.ts](playground.spec.ts)、[playground-direct-operations.spec.ts](playground-direct-operations.spec.ts) | Playground 資源、情境與直接操作 |
| [operation-contracts.spec.ts](operation-contracts.spec.ts) | HTTP/RPC 入口的可觀察結果 |
| [actor-isolation.spec.ts](actor-isolation.spec.ts)、[session.spec.ts](session.spec.ts)、[team-switcher.spec.ts](team-switcher.spec.ts) | 身分、Session 及作用域 |
| [repository-issues.spec.ts](repository-issues.spec.ts)、[projects.spec.ts](projects.spec.ts)、[repository-access.spec.ts](repository-access.spec.ts) | 來源工作、跨域收錄及授權 |
| [build-smoke.spec.ts](build-smoke.spec.ts)、[preview.config.ts](preview.config.ts) | 正式建置預覽 |

從根目錄依 [Playwright 指南](../../docs/development/playwright.md) 使用隔離環境及定向案例；完整 E2E 入口為 `pnpm test:e2e`。以正式 UI 的狀態等待就緒，拒絕情境須檢查可見及持久結果，避免僅以成功提示推定提交完成。

[測試分類](../README.md) · [測試支援](../support/)
