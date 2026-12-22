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
| [operation-api-route-table.ts](operation-api-route-table.tool.ts) | Generate and verify API route inventory                            |

The inventory checker validates verification status and local test references. It does not run the tests. Follow the [inventory conventions](../../docs/development/operations.md#按意圖前綴查閱清冊).

Named entry points (run from root): `pnpm scaffold:operation`, `pnpm check:contracts`, `pnpm docs:api`, `pnpm check:api-docs`. Before creating, use dry-run under the [Operation development guide](../../docs/development/operations.md) to verify source, resource, intent, transport, and target paths; generated initial wiring does not mean the business use case is complete.

operation-contracts.ts verifies transferred contracts by relative source contract path and action; Scaffold and inventory share the original transport catalog. New contracts still derive ID and wiring location from current source Context.

[Source protocol](../../src/core/operation/README.md) · `AGENTS.md` · Scaffold tests · Contract verification tests

## Operation Contract names

Derive one named export from the source filename. For example, `repository-version-control-list-tags.contract.ts` exports `listTagsContract` and consumers import it directly. Only when a consumer imports same-name contracts from different Contexts should it prefix with source Context, e.g. `projectSetVisibilityContract`. This rule does not apply to generic schemas, external packages, and framework-reserved names.

Scaffold and `pnpm check:contracts` share name derivation. Checks cover source declarations and static relative and `@/` imports in src and tests. Typechecking and execution tests separately verify dynamic loading. Internal names do not change published Operation IDs, HTTP paths, or data formats.

## GitHub REST drift

Run `pnpm check:contracts` offline. The compressed [GitHub OpenAPI document](https://github.com/github/rest-api-description/blob/969698b2f8d0d511d3ed208a3868d0772d4f5df6/descriptions/api.github.com/api.github.com.json) is checked against the SHA-256 of its decompressed bytes before parsing. To upgrade, review a specific commit and its license, download the raw file, update the revision and digest in operation-openapi.tool.ts, then use `gzip -n -9 -c api.github.com.json > scripts/operation/github-rest.openapi.json.gz`. Review the new findings before committing.

Every finding fails the check, including product extensions and unresolved shapes. Compare mounted methods and paths after expanding optional segments and stripping the local API prefix. Missing methods are measured on mapped templates only. A fixed segment matching a parameter provides partial coverage. Query and body differences include optional fields. Response checks inspect top-level required fields and array items. Static declarations cannot establish runtime adapter behavior or error serialization. Verify those separately with HTTP tests.

## Contract authority

Each finding carries a scope. Counts describe findings, not endpoints. Compare the same pinned revision on repeat runs. Every finding still fails the command.

- **direct** covers shared GitHub semantics and is the strict default for unfamiliar paths. Verify resource addressing, methods, wire schemas, status and authorization.
- **adapted** covers business revisions, reviews, publication and automation. Record the original operation, business purpose, preserved outcomes and intentional wire differences with the source contract. Verify them independently.
- **extension** requires a documented business need, a decision owner and accepted, denied and replay cases. It confers no independent modeling authority outside Resource.
- **integration** requires the provider contract and delivery tests. A missing GitHub match is an inventory discrepancy, never proof of provider conformance.

For PATCH, compare public field coverage once only when every declared action is present in one input union and backed by its own operation ID. Check each output separately. Field coverage does not establish that arbitrary combinations are valid. Keep action selectors and route identities private.

### Field comparison

Run `CONTRACT_FIELDS=1 pnpm check:contracts` for field-level evidence.
Repeated fields across actions do not count as separate endpoint findings.
Public IDs remain bounded nonempty strings and resource numbers remain integers.
Enterprise replacements and exclusions are candidates for review.
They do not suppress a failing comparison against the pinned specification.

Project item queries support title matching and selected status filters.
They do not implement the complete GitHub search language.
