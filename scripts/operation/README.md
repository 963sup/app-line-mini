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

Every unresolved applicable contract finding fails the check. Non-counterpart routes must be registered by exact method and path with a documented reason; their dispatch and local inventory must still verify. Report the reference differences separately, without claiming GitHub or provider conformance. Compare mounted methods and paths after expanding optional segments and stripping the local API prefix. Missing methods are measured on mapped templates only. A fixed segment matching a parameter provides partial coverage. Query and body differences include optional fields. Response checks inspect top-level required fields and array items. Static declarations cannot establish runtime adapter behavior or error serialization. Verify those separately with HTTP tests.

## Contract authority

Each finding carries a scope. Counts describe findings, not endpoints. Compare the same pinned revision on repeat runs. The command distinguishes blocking applicability/wiring/shape defects from registered reference-only paths. Unknown routes and incomplete dispatch always block. This distinction does not replace local authorization, behavior or provider tests.

- **direct** covers shared GitHub semantics and is the strict default for unfamiliar paths. Verify resource addressing, methods, wire schemas, status and authorization.
- **adapted** covers business revisions, reviews, publication and automation. Record the original operation, business purpose, preserved outcomes and intentional wire differences with the source contract. Verify them independently.
- **extension** requires a documented business need, a decision owner and accepted, denied and replay cases. It confers no independent modeling authority outside Resource.
- **integration** requires the provider contract and delivery tests. A missing GitHub match is an inventory discrepancy, never proof of provider conformance.

For PATCH, compare public field coverage once only when every declared action is present in one input union and backed by its own operation ID. Check each output separately. Field coverage does not establish that arbitrary combinations are valid. Keep action selectors and route identities private.

### Non-JSON successes

Validate an archive redirect against the pinned 302 and its required local Location projection. The authenticated download target rechecks the same repository and retained revision. Empty 204 and 205 successes carry no JSON. Cancel and rerun commands retain internal receipts but the HTTP serializer emits a closed empty object for 202 and 201 respectively. All other successes require a declared representation.

### Observable response alternatives

For a closed object, a required output property outside its declared keys proves disjointness. An object with extra declared properties cannot satisfy a closed empty object. For operations whose success status is itself a business value, compare a nonempty picklist against the pinned response status enum before treating it as a successful variant. Overlapping and unknown variants remain blocking.

### Field comparison

Run `CONTRACT_FIELDS=1 pnpm check:contracts` for field-level evidence.
Repeated fields across actions do not count as separate endpoint findings.
The request comparison checks declarations. The field report distinguishes rejected options from fixed values. A rejection requires the option to be absent. A fixed value is a precondition on a supported write. Neither indicates a configurable feature. The counts include each applicable operation separately.

- Site creation starts with an empty revision line. The initial template flag and archive download policy are part of the atomic creation intent. Apply subsequent edits and department grants through versioned operations. Git hash selection, ignore templates and license generation are unavailable.
- Site updates can change the published line with an observed head, or the template setting with a metadata version. Each requires its own request ID. Consolidation, replay and automatic publication are disabled.
- Company contact information belongs to the owner-controlled profile. Billing, private fork authorization and code scanning links cannot be written through the contact endpoint.

The pinned event payload union includes an unconstrained PublicEvent. Raw comparison retains the overlap. The Firestore projection requires a literal event type and exactly one matching title in the pinned event union, then validates every required payload field. Unknown, mismatched and ambiguous event types fail. Empty attachment and label collections use strict empty tuples. Nonempty tuples cannot use that rule.
Direct and adapted endpoints share the same field inventory and representation checks. For example, a Firestore fork still needs a public owner and address. Missing Git transport metadata stays visible in the raw inventory.
Field paths use `:` for a local response variant and `#` for a reference alternative. A valid event discriminator selects its documented payload. An ambiguous or unmatched alternative retains diagnostic evidence. Counts include parent and nested paths and therefore do not count independent defects.
Public IDs, including workflow_id and workflow_run_id, remain nonempty strings with a positive safe integer length limit of at most 1500 and resource numbers remain integers.
Enterprise replacements remain blocking until their applicable contracts are verified.
On known repository representations, absent Git transport metadata is excluded by product scope; any declared transport field is still type-checked.
The raw field inventory retains excluded fields and their policy for review.
Boolean literals satisfy boolean response fields when the declared enum permits their value. A null-only response field satisfies a nullable scalar or object schema. Required non-null fields and incompatible non-null union members still fail.

Project item queries support title matching and selected status filters.
They do not implement the complete GitHub search language.

### Interpreting enterprise REST differences

Use the operation identifier and the field path together. A URL template identifies
a related resource. Its presence alone does not certify a mounted operation.
The following decisions supplement the pinned comparison.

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
