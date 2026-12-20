<a id="widget-開發導覽"></a>

# Widget Development Guide

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Cross-domain display, slots, and event wiring; no direct RPC or business transactions.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Widgets"]
    Root --> N1["collaboration / issue-mentions · Collaboration presentation"]
    Root --> N2["organization / project-repositories / public-repositories · Resource composition"]
    Root --> N3["resource-list / resource-row / resource-search · Lists and search"]
    Root --> N4["Source Feature · Behavior and data"]
```

[Current Architecture · Responsibility and Acceptance Matrix](../../../../docs/development/architecture.md#職責與驗收矩陣)

Public presentation capabilities from each source → Widget composition; Slots → Widget composition; Event wiring → Widget composition; Business data and cross-domain write order → Not owned by Widget.

| Directory                                     | Current Composition                                                                                                 |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| [resource-search](resource-search/resource-search-public.entry.ts)           | Composes [Account search forms, preferences, and queries](../features/account/search/account-search.entry.ts) and cross-source result rows |
| [resource-row](resource-row/resource-row-public.entry.ts)                 | Displays shared result rows and link slots for search and resource lists                                            |
| [resource-list](resource-list/resource-list-public.entry.ts)               | Composes cross-source lists and assignment summaries according to the current view                                  |
| [public-repositories](public-repositories/public-repositories-public.entry.ts)   | Composes the public repository directory and resource rows                                                          |
| [issue-mentions](issue-mentions/issue-mentions-public.entry.ts)             | Resource selection for Issue mentions                                                                               |
| [organization](organization/organization-public.entry.ts)                 | Organization insights and access presentation                                                                       |
| [project-repositories](project-repositories/project-repositories-public.entry.ts) | Project and repository relationships                                                                                |
| [collaboration](collaboration/collaboration-public.entry.ts)               | Current visible resource metrics for individuals and organizations                                                  |

Each Widget re-exports its capability through a named `index.ts`. Single-domain forms and Queries belong to [Feature](../features/README.md); use a [Workflow](../workflows/README.md) when determining multi-step mutations, partial success, or retries. Widget is consumed by Page, Layout, or other permitted public composition entry points.

[Architecture Checks](../../../../docs/development/verification/ast.md)
