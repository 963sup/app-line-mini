# End-to-End Verification

[現行架構 · 變更與驗收](../../docs/development/architecture.md#變更與驗收)

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A{跨系統關鍵旅程需要完整接線？} -->|是| B[端到端驗收]
    A -->|否| C[選擇成本較低且證據充分的測試]
    C --> D[證明來源規則、交易與契約]
```

| 案例                                                                                                   | 驗收旅程                                                 |
| ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- |
| [session](session.spec.ts)、[actor-isolation](actor-isolation.spec.ts)                                 | LINE 身分、Firebase、Session、Actor 與資源隔離           |
| [named-access](named-access.spec.ts)、[repository-access](repository-access.spec.ts)                   | 邀請、授權、來源讀權、撤權                               |
| [repository-issues](repository-issues.spec.ts)、[project-collaboration](project-collaboration.spec.ts) | Issue／Project 收錄、規劃、來源及持久化                  |
| [repository-versions](repository-versions.spec.ts)                                                     | 分支、提交、合併、Fork、Actions、Insights 與固定版本連結 |
| [activity](activity.spec.ts)                                                                           | 裝置定位、活動與治理                                     |
| [line-group-notifications](line-group-notifications.spec.ts)                                           | LINE Webhook、群組、人工確認、通知與目的域操作           |

目前保留現存複合旅程；移除或下沉單一斷言前，先核對相同安全、業務、傳輸與 UI 證據。不以分片取代狀態隔離。

局部執行：`pnpm test:e2e`。完整主套件仍用 `pnpm test:playwright`；共享種子案例維持單 Worker。[Playwright 指南](../../docs/development/verification/playwright.md) · `AGENTS.md`。
Issue／Project 關鍵旅程保留建立、收錄、解除、留言及狀態重讀；標籤／里程碑介面由 [Browser](../browser/issue-relations.spec.ts) 驗收，跨所有者版本及授權由 [Integration](../integration/issue-project-contracts.spec.ts) 驗收。
