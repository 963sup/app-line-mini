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

| File                                                              | Responsibility                                                     |
| ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| [operation-scaffold.ts](operation-scaffold.tool.ts)               | Create or extend named HTTP/RPC wiring and contract tests          |
| [operation-contracts.ts](operation-contracts.tool.ts)             | Check Operation ID, Schema, production entry points, and inventory |
| [operation-dispatch.tool.ts](operation-dispatch.tool.ts)          | Validate local HTTP action coverage and schema bindings            |
| [operation-api-route-table.ts](operation-api-route-table.tool.ts) | Generate and verify API route inventory                            |

The inventory checker validates verification status and local test references. It does not run the tests. Follow the [inventory conventions](../../docs/development/operations.md#按意圖前綴查閱清冊).

Named entry points (run from root): `pnpm scaffold:operation`, `pnpm check:contracts`, `pnpm docs:api`, `pnpm check:api-docs`. Before creating, use dry-run under the [Operation development guide](../../docs/development/operations.md) to verify source, resource, intent, transport, and target paths; generated initial wiring does not mean the business use case is complete.

operation-contracts.ts verifies transferred contracts by relative source contract path and action; Scaffold and inventory share the original transport catalog. New contracts still derive ID and wiring location from current source Context.

[Source protocol](../../src/core/operation/README.md) · `AGENTS.md` · Scaffold tests · Contract verification tests

## Operation Contract names

Derive one named export from the source filename. For example, `repository-version-control-list-tags.contract.ts` exports `listTagsContract` and consumers import it directly. Only when a consumer imports same-name contracts from different Contexts should it prefix with source Context, e.g. `projectSetVisibilityContract`. This rule does not apply to generic schemas, external packages, and framework-reserved names.

Scaffold and `pnpm check:contracts` share name derivation. Checks cover source declarations and static relative and `@/` imports in src and tests. Typechecking and execution tests separately verify dynamic loading. Internal names do not change published Operation IDs, HTTP paths, or data formats.

## Local REST contracts

Run `pnpm check:contracts` offline. Every mounted method and server function must have
a matching [inventory entry](../../docs/development/operations.md), a named operation
or an explicitly retained protocol. The check validates wiring, authentication metadata,
success status, input and output declarations, complete action coverage and redirect locations.
A shared PATCH must account for all actions in one union. Other shared commands need
disjoint selectors. Verify actual wire bodies, permissions and failure responses in tests.

Use [GitHub REST documentation](https://docs.github.com/en/rest) on demand when designing
shared behavior. Document intentional adaptations in the owning contract and verify their
business consequences. The local inventory makes no claim of GitHub API compatibility.

### Interpreting enterprise REST differences

Use the operation identifier and the field path together. A URL template identifies
a related resource. Its presence alone does not certify a mounted operation.
Use these decisions when reviewing local changes.

| Boundary                            | Source of truth                                            | Remaining difference                                                                                                                 |
| ----------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Account deletion, locale and status | Confirmed erasure, private preferences and scoped presence | No equivalent profile write                                                                                                          |
| Ownership and teams                 | Current account, direct owners and hierarchy               | Enterprise affiliation and transfer need separate commands                                                                           |
| Account directory and detail        | Authorized personal, organization and enterprise entries   | A single named organization read cannot return this mixed view                                                                       |
| Membership and team membership      | Current name bindings, team generation and account version | Named organization changes use PUT or DELETE with If-Match. Enterprise, visibility and unnamed targets still require scoped commands |
| Board list, creation and settings   | Project owner, current lifecycle and readable sources      | The pinned named lists do not cover creation, settings or the full board graph                                                       |
| Project and repository summaries    | Anonymous title or name only                               | An authenticated full response would disclose additional information                                                                 |
| Repository access                   | Direct, team and enterprise grants                         | The combined command still needs distinct target addresses                                                                           |

Named writes never retry through a second address after rejection. Membership
visibility is a separate operation. Assignment during Issue creation requires
triage and a readable recipient. The source commits creation and assignment
together. A changed recipient does not match the original receipt. The current
model permits one assignee and rejects multiple names.

Project creator lookup uses the original actor and the current public binding.
An unavailable binding returns null and remains a contract difference. An
organization owner must never substitute for the creator. Repository creation
receipts preserve the original public name even if a username is assigned later.
The receipt does not authorize a replay after transfer or loss of access.
