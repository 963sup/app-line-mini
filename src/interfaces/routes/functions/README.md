# RPC Server Functions

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Share source intents and contracts with HTTP; retain resource authorization and transactions at the source.

Place RPCs under `src/contexts/<area>/adapters/inbound/functions/` and HTTP handlers under the adjacent `http/` directory. Group them by source capability. Financial budgets, disbursements, and points share `resource/financial/`; files and knowledge entries reside in `resource/information/`. Published Operation IDs, HTTP URLs, and Bootstrap names may retain historical terminology.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Named RPC"]
    Root --> N1["Server Function · transport verification"]
    Root --> N2["Public Operation Contract · Schema"]
    Root --> N3["Bootstrap · identity and named use case"]
    Root --> N4["Source outcome · output mapping"]
```

[Current architecture · Server-side Query and Command](../../../../docs/development/architecture.md#服務端-query-與-command)

In-app named RPC entry createServerFn → Validate input and identity consistency; Validate input and identity consistency → Execute source use case via Bootstrap; Execute source use case via Bootstrap → Map response.

| Location                                | Responsibility                                                                     |
| --------------------------------------- | ---------------------------------------------------------------------------------- |
| `<context>/<capability>/*.functions.ts` | Named source RPC                                                                   |
| [access](../../../contexts/governance/adapters/inbound/functions/access)                       | Existing historical or compatibility entry points; locate source through inventory |
| [rich-menu](../../../contexts/communication/adapters/inbound/functions/rich-menu)                 | Platform Rich Menu wiring                                                          |

For a new operation, use [Operation Scaffold](../../../../scripts/operation/README.md) to locate source Contract, RPC, and tests; preserve existing named IDs and compatibility entry points. HTTP/RPC for the same business intent use the same source use case. Server obtains actual Principal; expectedSubject checks consistency only.

[Source public contracts](../../../contexts/README.md#公開入口) · [Bootstrap Operation](../../../bootstrap/operations/README.md) · [Operation inventory](../../../../docs/development/operations.md) · `AGENTS.md`
