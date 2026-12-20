# Operation Tooling

[Current architecture · Mechanical verification rules](../../docs/development/architecture.md#機械化驗收規則)

<a id="diagram-01"></a>

```mermaid
flowchart TD
    A[Source contracts] --> D[Operation scaffold and inventory verification]
    B[Production routes] --> D
    C[Named operations] --> D
    D --> E[Do not generate speculative business rules]
```

| File                                                         | Responsibility                                                     |
| ------------------------------------------------------------ | ------------------------------------------------------------------ |
| [operation-scaffold.ts](operation-scaffold.tool.ts)               | Create or extend named HTTP/RPC wiring and contract tests          |
| [operation-contracts.ts](operation-contracts.tool.ts)             | Check Operation ID, Schema, production entry points, and inventory |
| [operation-api-route-table.ts](operation-api-route-table.tool.ts) | Generate and verify API route inventory                            |

The inventory checker validates verification status and local test references. It does not run the tests. Follow the [inventory conventions](../../docs/development/operations.md#按意圖前綴查閱清冊).

Named entry points (run from root): `pnpm scaffold:operation`, `pnpm check:contracts`, `pnpm docs:api`, `pnpm check:api-docs`. Before creating, use dry-run under the [Operation development guide](../../docs/development/operations.md) to verify source, resource, intent, transport, and target paths; generated initial wiring does not mean the business use case is complete.

operation-contracts.ts verifies transferred contracts by relative source contract path and action; Scaffold and inventory share the original transport catalog. New contracts still derive ID and wiring location from current source Context.

[Source protocol](../../src/core/operation/README.md) · `AGENTS.md` · [Scaffold tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/architecture/scaffold-operation.test.mjs) · [Contract verification tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/architecture/operation-contracts.test.mjs)

## Operation Contract names

Derive one named export from the source filename. For example, `repository-version-control-list-tags.contract.ts` exports `listTagsContract` and consumers import it directly. Only when a consumer imports same-name contracts from different Contexts should it prefix with source Context, e.g. `projectSetVisibilityContract`. This rule does not apply to generic schemas, external packages, and framework-reserved names.

Scaffold and `pnpm check:contracts` share name derivation. Checks cover source declarations and static relative and `@/` imports in src and tests. Typechecking and execution tests separately verify dynamic loading. Internal names do not change published Operation IDs, HTTP paths, or data formats.
