# Browser Verification

[現行架構 · 變更與驗收](../../docs/development/architecture.md#變更與驗收)

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A{驗收目標} -->|瀏覽器| B[UI、表單、導覽、響應式、裝置能力與可觀察資料呈現]
    A -->|關鍵跨系統旅程| C[E2E]
    A -->|正式 HTTP 或 RPC 入口契約| D[Integration]
```

[E2E](../e2e/README.md) · [Integration](../integration/README.md)

| 案例                                                                                                         | 驗收責任                                         |
| ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| [chat-import](chat-import.spec.ts)、[geolocation](geolocation.spec.ts)                                       | 解析呈現、捲動、篩選、裝置能力；使用隔離 Actor   |
| [issue-views](issue-views.spec.ts)、[issue-relations](issue-relations.spec.ts)、[projects](projects.spec.ts) | 清單、視圖、正式 UI 接線與查詢行為               |
| [external-tools](external-tools.spec.ts)、[repository-address](repository-address.spec.ts)                   | 外部回應、表單、地圖及互動                       |
| [profile](profile.spec.ts)、[repositories](repositories.spec.ts)、[team-switcher](team-switcher.spec.ts)     | 資源介面及治理呈現                               |
| [mini-app-navigation](mini-app-navigation.spec.ts)                                                           | 導覽、版型、即時更新及現存複合流程               |
| [finance-points](finance-points.spec.ts)、[points](points.spec.ts)                                           | 預算與獎勵的共同交易、點數發放、扣除、沖銷與重讀 |
| [i18n](i18n.spec.ts)                                                                                         | 重新載入後保留語言與資源路徑                     |
| [loading-boundaries](loading-boundaries.spec.ts)                                                             | 入口導覽與頁籤按需載入                           |
| [provider-boundaries](provider-boundaries.spec.ts)                                                           | Maps 與 LIFF 初始化、Maps 重試與等待上限         |
| [repository-file-versions](repository-file-versions.spec.ts)                                                 | 舊網址轉向與儲存庫檔案版次                       |
| [rich-menu](rich-menu.spec.ts)                                                                               | 編輯、還原及匯出                                 |
| [build-smoke](build-smoke.spec.ts)、[preview.config.ts](preview.config.ts)                                   | 獨立正式建置預覽                                 |

[ui-consistency](ui-consistency.spec.ts) 比較正式頁面的 Fork 版型、控制項、清單空狀態、響應式標題及主題 token；不以樣式斷言替代業務驗收。

現存複合案例仍保留所有原始斷言；先確認來源 Domain／Application／Integration 的等價證據，再減少瀏覽器內的業務組合。不為分類或加速而削弱授權與持久化驗收。

局部執行：`pnpm firebase:exec 'pnpm exec playwright test tests/browser/issue-views.spec.ts'`。完整主套件仍用 `pnpm test:playwright`；配置與隔離見 [Playwright 指南](../../docs/development/verification/playwright.md) 及 `AGENTS.md`。
