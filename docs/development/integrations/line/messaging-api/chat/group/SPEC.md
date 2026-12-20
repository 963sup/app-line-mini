# Group Spec

<a id="組合設定介面"></a>

## Composing the settings UI

Each combination of group ID and full resource scope has a single [binding](../../../../../../../src/contexts/communication/domain/channel-group-binding-resource-group.model.ts). The diagram shows logical relationships. The binding stores capabilities and their effective times.

<a id="diagram-01"></a>

```mermaid
erDiagram
    LINE_GROUP ||--o{ GROUP_BINDING : "group pairing"
    RESOURCE_SCOPE ||--o{ GROUP_BINDING : "resource pairing"
    GROUP_BINDING ||--o{ ENABLED_CAPABILITY : "enables"
    RESOURCE_SCOPE {
        string kind
        string id
    }
    GROUP_BINDING {
        string groupId
        string ownerId
        string revision
        string state
    }
    ENABLED_CAPABILITY {
        string capability
        number activatedAt
    }
```

On the resource Page, use `LineGroupNotifications` from the Interaction Feature and pass `resource={{ kind, id }}` and the current session’s `subject`. The same Feature handles group lists, forms, status, capability toggles, and cache partitioning. Partition the cache by actor and full Resource Scope. The server reassesses management permissions on every read and write.

`POST /api/line/group-notifications` uses the same settings entry point. Resource-based requests send `resource` and `action` along with `groupId`, `capability`, and `enabled` as applicable. Supported actions are `inspect`, `bind`, `remove`, `set-state`, and `set-capability`. The `inspect` action returns each pairing’s status and available capabilities. The original Repository notification request format still reads and writes the same binding through this endpoint.

[Feature entry point](../../../../../../../src/app/features/interaction/interaction-public.entry.ts) · [Input contract](../../../../../../../src/contexts/communication/contracts/channel-group-binding-input.schema.ts) · [HTTP endpoint](../../../../../../../src/routes/api/line/group-notifications/route.ts)
