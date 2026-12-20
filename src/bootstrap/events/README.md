# events

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Source events are delivered after commit; subscriptions independently deduplicate, reauthorize, and commit. Failure does not revoke source facts.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Repository event wiring"]
    Root --> N1["repositoryEventSubscribers · named subscriptions"]
    Root --> N2["checkout · Finance"]
    Root --> N3["assignment / mention / collaboration · Repository"]
    Root --> N4["achievement · Account"]
    Root --> N5["closure / snapshot / line · follow-up work"]
    Root --> N6["repositoryEventBus · delivery wiring"]
```

Implementation: [repository-event-bus.server.ts](bootstrap-repository-event-bus.server.ts).
