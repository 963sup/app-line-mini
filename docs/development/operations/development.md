# Developing an Operation

<a id="操作開發步驟"></a>

[OperationContract](../../../src/core/operation/contract.ts) uses Standard Schema. HttpMetadata represents the inline `http` field, and status specifies the success status code.

<a id="diagram-01"></a>

```mermaid
classDiagram
    class OperationContract {
        string operationId
        string authentication
        OperationSchema input
        OperationSchema output
    }
    class OperationSchema {
        validate(value)
    }
    class HttpMetadata {
        string method
        string path
        number status
    }
    OperationContract --> OperationSchema : input / output
    OperationContract "1" *-- "0..1" HttpMetadata : http
```

<a id="diagram-02"></a>

```mermaid
flowchart TD
    A["Identify the source Context from the actor, resource, and expected outcome. Trace Adapter → Composition → use case to verify authorization and transactions"]
    A --> B["Choose HTTP, RPC, or both based on consumer needs"]
    B -->|Add| C["Use a dry run to check the name, method, path, and generated files"]
    B -->|Migrate| D["Preserve published paths, methods, and status codes"]
    C & D --> E["Define input and output schemas at the source and share the use case across transports"]
    E --> F["Test success, invalid input, identity and resource denials, and applicable retries through production entry points"]
    F -->|Local| G["Entry point tests and pnpm check:contracts"]
    F -->|Cross-layer| H["Expand test coverage"]
    G & H -->|HTTP route, method, or contract added, removed, or changed| I["Run pnpm docs:api and review the README and code in the same diff"]
```

Consult the [API route map](../../../src/routes/api/README.md), [contract and scaffolding guide](../../../src/core/operation/README.md), and [verification entry points](../workflow/pnpm.md#驗收入口). For RPC, use `v.parser(contract.input)` when you need to preserve Valibot transformations and the rejection format. For existing Standard Schema implementations, preserve the error format and validate additional session fields together with the input. See the [Repository query](../../../src/contexts/collaboration/repository/contracts/operations/repository/read-public-container.contract.ts) and [Notification command](../../../src/routes/functions/repository/inbox/set-notice-state.functions.ts). Run `pnpm check:api-docs` independently or as part of the static job in the Verification workflow.

See [Operation tools](../../../scripts/operation/README.md) for instructions on scaffolding, contract checks, and route table generation.

<a id="相容性範例與既有操作"></a>

## Compatibility example and existing Operations

For the public Repository summary, test the same sequence through HTTP GET and in-app RPC GET. The summary must be inaccessible before publication, both transports must return the same title after publication, and both must deny access again after publication is withdrawn. Follow the HTTP requests and guest pages in the [browser tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/repositories.spec.ts). Use [contract tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/contracts/repository/read-public-container.test.ts) to cover invalid locator fields and a success response missing its title. For restricted writes, also test unauthenticated and unauthorized requests and confirm that denied requests leave data unchanged. The generated input rejection test covers only the initial state. Replace it with business acceptance tests when connecting the use case. See the [contract guide](../../../src/core/operation/README.md#依呼叫者選擇方法) for examples of methods and paths.

When extending an existing Operation, find the Context, business module, and operation filename in the [current source contract](../../../src/contexts/README.md#從既有-operation-id-找來源). Preserve the full published ID and identity policy. After an ownership transfer, the ID prefix may differ from the directory name. IAM owns group bindings. Repository.Content owns announcements. Resource.Information owns files and fixed revisions. Resource.Intangible owns conversation evidence and digest subscriptions. Preserve the public URL for each action. Locate internal Adapters by source Context. For example, `iam list-addresses --module=addresses --id=account.address.list` uses an entry point under `routes/functions/iam`. Public browsing uses `repository browse-resources --module=browse --id=explore.resources.browse`. Continue to use `context.resource.action` for new Operations. Preview the contract, Adapter, and Route changes with `--dry-run` first. For an Operation already wired up, use the Composition called by the existing Adapter as the reference. Check custom argument mappings and unrecognized call patterns manually.

Trace a published ID from the [inventory](../operations.md) to the [invariant and executable case](../../oracles/integration/line-operations.md#invariants). For example, `repository.activity.checkIn` relies on Human for participation and replay, and on Repository for source access and Activity records. A duplicate intent must leave one session and one event. A mismatched actor must reach neither storage nor publication. The shared actor predicate alone cannot establish replay safety.

For LINE group operations, also see the [interaction entry point map](../../design/line/group/interaction.md#交互入口與驗收), [administrator actions](../integrations/line/messaging-api/chat/group/WORKFLOW.md#使用者操作), and [Conversation policies, summaries, and retries](../integrations/line/conversation/README.md).

## Operation and resource boundaries

- **MUST** Define each Operation by one business intent, source invariants and scope; new IDs use `context.resource.action`. Source owns inputs, outputs and use case. Preserve published IDs and compatibility protocols across transfers. Resolve the current owner from the [source contract](../../../src/contexts/README.md#從既有-operation-id-找來源).
- **MAY** Share transport for existing named dispatch within one Context.
- **MUST** Define applicable Actor, Resource, Action, Authorization, Policy, State and Event; locate resource, owner and Actor first; reuse IAM for eligibility; source Context decides policy, state and events, and source use cases verify eligibility and legal transitions.
- **MUST NOT** Let generic cross-context kind × action management shape models, import private cross-context implementations, duplicate source policies or split joint-commit invariants. A channel, Bridge, Adapter, Port or Operation ID prefix does not establish a Context or Domain Module; apply the [hexagonal boundary](../architecture.md#bridgeinbound-port-與-outbound-port).
- **MUST** Verify changed or new Operations against [governance](../../../src/contexts/domain-map.md#治理適用與驗收), [contracts](../../../src/core/operation/README.md) and [transactions](../verification/use-case-semantics.md). Test legal Resource × Action, official entry, source authorization, rejection and reread. Keep lifecycle, concurrency and replay in source models. Link Ports to cases instead of logs.
