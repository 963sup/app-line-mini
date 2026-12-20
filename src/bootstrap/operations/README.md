# Operation Composition

<a id="路徑責任總覽"></a>

## Directory responsibility overview

See [Content operations](content/README.md) for content-specific wiring.

Bind source use cases, authorization, Ports, and transactions by Operation ID; do not access collections directly.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Named operation wiring"]
    Root --> N1["account / iam / line-identity · identity and eligibility"]
    Root --> N2["content / finance / points / project / resource · source use cases"]
    Root --> N3["repository / issue / repository-events · Repositories and collaboration"]
    Root --> N4["line-messaging / rich-menu / telegram · named platform wiring"]
```

[Current architecture · Context public contracts and dependency inversion](../../../docs/development/architecture.md#context-公開契約與依賴反轉)

Production entry point named intent → Operation composition; Trusted Principal → Operation composition; Dependency providers, outbound Ports, and transaction scope → Operation composition; Operation composition → Source use case.

Composition layer holds neither domain models nor transport formats.

| Location                                                           | Responsibility                                                 |
| ------------------------------------------------------------------ | -------------------------------------------------------------- |
| `<context>/<context>-public.server.ts`                                        | Named operations and types statically imported by HTTP and RPC |
| `<context>/<capability>/*.server.ts`                               | Named source Operation composition                             |
| [line-identity](line-identity/), [line-messaging](line-messaging/) | LINE identity, Webhook, delivery, and named worker wiring      |
| [repository-events](repository-events/)                            | Repository event redelivery entry point                        |

When adding an operation, re-export it by name from the owning directory's `<context>-public.server.ts`. HTTP and RPC share the export. Internal composition imports implementation directly; lazily loaded Session, Token, and menu rendering retain their own dynamic imports.

Existing named entry points include historical flat directories and compatibility paths. Place new wiring by source Context and capability, without breaking public contracts by renaming. [dependencies](../dependencies/README.md) maintains providers; [events](../events/) wires subscriptions. Consult [Operation inventory](../../../docs/development/operations.md) for HTTP/RPC paths; inputs and outputs are owned by source [Context contracts](../../contexts/README.md#公開入口).

Development example: See [repository/repository](repository/repository/) for Repository creation and read wiring; use existing source use cases instead of accessing collections directly.

[Architecture verification](../../../docs/development/verification/ast.md)
