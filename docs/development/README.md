<a id="開發指南索引"></a>

# Development guide

[Four-context decision](../architecture/adr/0001-context-boundaries.md) · [Responsibilities and verification](architecture.md#權責與驗收) · [Migration gaps](refactoring.md#尚未完成)

<a id="任務路由矩陣"></a>

## Task routing matrix

Follow applicable instructions and the matching skill or [playbook](playbooks.md). For tracked-file changes, follow [worktree isolation](workflow/worktree.md) before editing and [GitHub delivery](workflow/github.md) when delivering. For external API questions, use [Context7 and official documentation](tooling/mcp.md#外部文件技能與來源封裝) with installed-version checks. For architecture discovery, use [Graphify](tooling/graphify.md#查詢規則) only with verified freshness and scope; use native semantic tooling directly for known symbols. Use the decision strategies and tools below by need. Open only relevant [specialized guides](#專項指南).

<a id="diagram-01"></a>

```mermaid
flowchart TD
    Start{"What information do you have?"}
    Start -->|Operation ID| ID["Look up the full ID and trace the transport entry point to the source use case"]
    Start -->|Resource or business rule| Owner["Read the source charter and check the module map if ownership is unclear"]
    Start -->|Import| Dep["Find the importer and check import permissions and call order separately"]
    Start -->|Failure| Error["Reproduce the failing test and trace the call chain to the first divergence"]
    ID --> Scope["Confirm the source, consumers, and expected outcome"]
    Owner --> Scope
    Dep --> Scope
    Error --> Scope
    Scope --> Test["Choose checks based on the scope of impact"]
    Test -->|Conflicting evidence| Scope
```

[Full ID lookup](workflow/codex.md#按需讀取文件) · [Source use cases](../../src/contexts/README.md#從需求找到修改點) · [Domain documentation index](../../src/contexts/README.md#領域文件閱讀索引) · [Module map](../../src/contexts/domain-map.md#domain-module-map)

[Dependency graph](architecture.md#整體依賴圖) · [Boundary matrix](architecture.md#跨邊界依賴矩陣) · [Execution flow](architecture/execution-flows.md) · [Expected behavior](verification/use-case-semantics.md#證明責任) · [Verification entry points](workflow/pnpm.md#驗收入口)

For changes across Contexts, check contracts and transactions on both sides. If the ID is unknown or multiple entry points exist, start from the source use case and trace its wiring and consumers.

<a id="專項指南"></a>

## Specialized guides

For LINE interaction design, commands, UI flows, Rich Menu, Flex Message, notifications, or launch links, start with the [interaction matrix and guides](../design/line/README.md), then read [LINE SPEC](integrations/line/spec.md) and [POLICIES](integrations/line/policies.md). For new or changed commands or multi-step interactions, use [WORKFLOW](integrations/line/workflow.md). For behavioral changes, use [ORACLES](integrations/line/oracles.md); for completion, use the applicable [CHECKLIST](integrations/line/checklist.md).

For capability-specific LINE work, use the [LINE capability index](integrations/line/README.md#task-references).

For LINE group settings, participation and digests, match the [entry point](operations.md) to its [source decision](../architecture/adr/0002-line-operation-authority.md) and [Oracle case](../oracles/integration/line-operations.md#invariants). Track [device and deployment checks](integrations/line/README.md#verification-gaps) separately.

| Need                                                    | Open directly                                                                                                                                                                                                                                             |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Align product capabilities, scope, and domain semantics | [Product alignment](foundations/product-alignment.md)                                                                                                                                                                                                     |
| Start a session or deliver changes                      | [Environment](workflow/environment.md) · [Worktrees and cleanup](workflow/worktree.md) · [MCP and external tools](tooling/mcp.md)                                                                                                                         |
| Locate the owner or runtime path                        | [Domain modules](architecture/domain-modules.md) · [UI](architecture/ui-composition.md) · [Infrastructure](architecture/infrastructure.md) · [Execution flows](architecture/execution-flows.md) · [LINE constraints](architecture/runtime-constraints.md) |
| Change an Operation                                     | [Development](operations/development.md) · [Transport](operations/transport.md) · [Compatibility](operations/compatibility.md)                                                                                                                            |
| Inspect or change TypeScript symbols                    | [LSP](tooling/typescript-native/lsp.md) · [AST and API](tooling/typescript-native/ast-api.md) · [Semantic edits](tooling/typescript-native/refactoring.md)                                                                                                |
| Verify behavior                                         | [Playwright](verification/playwright.md) · [AST](verification/ast.md) · [UI](verification/ui-architecture.md) · [oracles-explore](workflow/codex.md#oracles-explore)                                                                                      |
| Check conventions                                       | [TypeScript](standards/typescript.md) · [Oxfmt](standards/oxfmt.md) · [Oxlint](standards/oxlint.md) · [GitHub](workflow/github.md)                                                                                                                        |
| Check framework behavior                                | [TanStack](stack/tanstack.md) · [shadcn](stack/shadcn.md) · [Vite and Nitro](stack/vite.md) · [Firebase](integrations/firebase.md) · [LINE](integrations/line/README.md)                                                                                  |
| Trace dependencies or contracts                         | [Graphify](tooling/graphify.md) · [Repomix](tooling/repomix.md) · [Architecture](architecture.md) · [Operation inventory](operations.md) · [Foundations](foundations/foundational-models.md)                                                              |

[Tasks](tasks.md) · [Prompts](prompt.md) · [Strategies](strategies.md) · [Tools](tools.md) · [Checklists](checklists.md) · [Templates](templates.md) · [OpenAI docs](tooling/openai-docs.md)

Document tool, verification or boundary changes and adoption criteria in the owning guide first. Confirm the lockfile, effective configuration and runtime results at the same commit before claiming adoption. Leave accurate guidance unchanged.

[Oracle 探索與重播](tooling/oracle-observations.md)
