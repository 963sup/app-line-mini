# Operation Contract

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Sources maintain contracts shared by HTTP/RPC; entry-point authentication does not replace source eligibility.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Operation Contract"]
    Root --> N1["OperationContract · ID / authentication / input / output"]
    Root --> N2["OperationDispatch · Named inputs and outputs"]
    Root --> N3["operationOutputFor · Result mapping"]
    Root --> N4["HTTP Metadata · Method and path (where applicable)"]
```

[Current Architecture · Server-side Query and Command](../../../docs/development/architecture.md#服務端-query-與-command)

- Context contracts/operations → operationId and Standard Schema v1 inputs and outputs; operationId and Standard Schema v1 inputs and outputs → Context and Adapter retain Valibot; Context and Adapter retain Valibot → v.InferInput raw data.
- Context and Adapter retain Valibot → v.InferOutput transformed result; HTTP method, path, and status describe successful responses → Shared Composition and use cases; RPC → Shared Composition and use cases.
- Shared Composition and use cases → Validate output before returning.

Application and Domain do not depend on transport contracts. Existing authorization and error states are maintained by the original entry points and use cases.

See [Repository Contracts](../../contexts/collaboration/contracts/repository-read-public-container.contract.ts), [HTTP](../../contexts/collaboration/adapters/inbound/http/repository/repository/read-public-container.http.server.ts), and [RPC](../../contexts/collaboration/adapters/inbound/functions/repository/repository/read-public-container.functions.ts) for examples.

Run from the project root:

```sh
pnpm scaffold:operation repository list-labels --id=repository.label.list --authentication=required --status=200 --transport=both --method=GET --rpc-method=GET --path=/api/repositories/labels --dry-run
```

Context and operation use kebab-case. Supports http, rpc, and both. Remove --dry-run to create files. Initial Schemas reject all inputs, and HTTP returns 404. Before connecting a production use case, complete authorization, input/output validation, and acceptance tests.

<a id="依呼叫者選擇方法"></a>

### Choose Methods by Caller

The server verifies identity and resource authorization.

- External callers use Server Route resource paths. GET reads, POST creates or submits, PATCH partially updates, PUT completely replaces, and DELETE deletes.
- TanStack Server Functions use native POST; pure reads may also choose GET.

`--method` specifies the HTTP method and `--rpc-method` specifies the RPC method (default POST). When a path already has named handlers, the CLI appends the new method to the same Route; it stops if methods conflict. Path parameters use TanStack's `$name`; preserve the literal value in the shell with single quotes.

```sh
pnpm scaffold:operation repository read-label --id=repository.label.read --authentication=required --status=200 --transport=both --method=GET --rpc-method=GET --path='/api/repositories/$repositoryId/labels/$labelId' --dry-run
pnpm scaffold:operation repository rename-label --id=repository.label.rename --authentication=required --status=200 --transport=both --method=PATCH --rpc-method=POST --path='/api/repositories/$repositoryId/labels/$labelId' --dry-run
```

The HTTP Adapter composes contract input from TanStack params, query, or body. The URL is authoritative for resource identity; set the successful status code according to the use case when completing an operation. The RPC Adapter validates data with the same Schema. Both must validate use case output before returning. Named dispatch and fixed responses share the Schema-selection rules of `operationOutputFor`; parsing and execution remain the Adapter's responsibility.

Scaffold uses `--module=<business-module>` to specify the inbound location. If omitted, use the Context name for operations of the container itself. Specify HTTP paths and methods independently.

<a id="操作識別存取與驗收"></a>

### Operation Identity, Access, and Acceptance

New IDs use `context.resource.action`; resource and action use business terminology and lowerCamelCase. Explicitly supply `--id`; same-named files in different modules may describe different resources. IDs follow use cases, retaining their literal value when files move or are renamed. Existing published IDs retain their original spelling. HTTP method + path identifies endpoints; one TanStack Route wires a resource path and can register multiple methods. File paths only locate sources.

`--authentication=required` means the server verifies identity from the request before delegating resource authorization to the use case. `anonymous-allowed` means the use case permits anonymous actors, but resource visibility must still be checked. Contract declarations document policy; actual permissions are determined by trusted credentials and use cases. The Scaffold's two never Schemas and rejection response indicate that wiring is incomplete.

HTTP `--status` must be explicitly specified; omit it for RPC only. JSON entry points using contractJsonEndpoint validate requests and results via Schema, return successes with http.status, clear the body for 204, and retain existing rejection error codes. RPC uses native Server Functions and validates the same business result.

`pnpm check:contracts` checks named contract IDs, endpoints, and wiring. `pnpm check:api-docs` checks index synchronization. Neither can prove whether a use case permits or rejects a particular actor; operation entry-point tests must cover authorization and actual responses.

When extending an implemented operation, use the same ID, business module, and identity policy, specifying the additional transport. Scaffold traces the actual existing transport handler to named Composition; preview and writing use the same plan. Incorrect contracts, different use cases, or inputs requiring manual mapping produce diagnostics. Record evidence for additional transports and protocol exceptions in the [Operation Inventory](../../../docs/development/operations.md#傳輸入口與意圖的雙向對照).

Published dispatch endpoints may maintain multiple Operation IDs in the same contract file. For example, [Project Issue Inclusion and Removal](../../contexts/collaboration/contracts/project-item-manage-issue-items.contract.ts) uses separate input and output for each action; HTTP and RPC select the result Schema from the original request. Both IDs share one HTTP method/path registration. Rerunning Scaffold with either ID checks existing wiring; when extending transports requiring custom dispatch, explicitly implement the mapping.

<a id="業務操作粒度"></a>

### Business Operation Granularity

- MUST define named intents in the source Context using Resource, Action, applicable Scope, Authorization, Policy, and observable results. Commands preserve complete business transactions; Queries do not change business facts.
- MUST treat compound names such as 'and', 'or', manage, and handle as review signals, not mechanical file-splitting rules. One transaction invariant may encompass multiple state changes; valid within-domain dispatch may share transport but must validate each input and result.
- MUST NOT use generic cross-Context CRUD or a kind/action cross product as a new business contract. Existing compatibility dispatch must first reject invalid combinations, then migrate to source contracts according to actual use cases, preserving published behavior.
- MUST explicitly distinguish executable operations, entry points with only a production page, API-only operations, and unimplemented operations.
- MUST NOT conceal unwired operations through naming consolidation or shared transport; check the actual execution entry point for each named ID.

<a id="既有解析器遷移"></a>

### Legacy Parser Migration

Legacy parsers with remaining consumers may form named Schemas with source-owned Valibot schemas and the pure `tryResourceInput` helper in [Core](../resource/resource-input.core.ts). Each resource/intent first declares its own input fields; the source parser then applies existing normalization and rejection rules, and the Adapter must validate the result of the same named contract. This purely technical bridge owns no business dispatch, resource ownership, or authorization policy; new operations should preferentially use source Schemas directly. Published aliases must not create duplicate authoritative IDs for the same business intent.

Contexts assemble Valibot schemas and normalize operation inputs. Core supplies pure field checks without importing Valibot. `core/operation` remains framework-neutral and does not expand the Core package allowlist.

<a id="操作清冊防退化"></a>

### Operation Inventory Regression Prevention

The repository-wide operation inventory (including Project) must correspond to named source contracts or explicitly registered compatibility protocols. Published platform protocols and compatibility adapters are checked individually by `check:contracts`. Each retained protocol must explain its transport responsibilities and source; new business intents must register named source contracts.

[Input Shape Check](operation-record.core.ts) only excludes non-objects, arrays, and null. Field checks, platform validation, and business authorization remain the responsibility of their respective entry points and sources.

## Conditional writes

[Conditional writes](operation-authorized-write.core.ts) implement the existing common execution protocol: a denied operation never invokes the caller's writer; an allowed operation invokes it once and maps a failed version check to conflict. Governance [owner authorization](../../contexts/governance/application/organization-ownership.service.ts) establishes subject binding and the owner version for container visibility; Project and Repository supply distinct writers and retain source commit checks. Other source commands supply their own eligibility. The [published visibility shape](../../contexts/collaboration/contracts/repository-visibility.schema.ts) and source authorization are not Core. Do not add another generic executor merely from similar result shapes.
