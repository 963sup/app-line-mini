# Transport selection and responsibilities

<a id="傳輸選擇與責任"></a>

<a id="diagram-03"></a>

```mermaid
flowchart TD
    Need{"Who calls this operation?"}
    Need -->|Existing specialized protocol| Protocol["Protocol-specific"]
    Need -->|Only cross-Context, event, or background flows| Internal["Internal · Use the public contract directly"]
    Need -->|External consumers or control over HTTP| Http["HTTP"]
    Need -->|Only React, loaders, queries, or forms| Rpc["RPC"]
    Need -->|Both HTTP and in-app consumers| Both["Both · Verify each separately"]
```

In the dual-entry diagram, solid lines show execution paths and dashed lines show contract references.

<a id="diagram-04"></a>

```mermaid
flowchart TD
    External["External caller"] --> HTTP["HTTP Adapter"]
    App["In-app caller"] --> RPC["RPC Server Function"]
    HTTP -.-> Contract["Shared ID, input and output schemas, and identity policy"]
    RPC -.-> Contract
    HTTP --> Compose["Shared Composition"]
    RPC --> Compose
    Compose --> UseCase["Source use case checks resource authorization and business rules"]
    UseCase -->|Denied| Denied["Preserve each entry point’s error format"]
    UseCase -->|Allowed| Result["Return the result specified by the contract"]
```

**Transport compatibility**

- Preserve published HTTP paths, responses, and rejection status codes. For RPC, generally use GET for pure queries and POST for mutations. Before switching methods, check identity middleware, caching, and request data visibility. Test both entry points separately.
- Keep the original protocols for sessions, LINE signatures, downloads, and streaming. Even if the path contains internal, Vercel Cron still requires an external HTTP GET endpoint, service authentication, and the existing retry responses.

Inbound Adapters parse requests, obtain the caller’s identity, validate the contract, and map responses. The source use case and Domain own resource authorization, business state, and events. The persistence layer maintains transaction atomicity. Introduce Ports as required by actual dependencies.
