<a id="workflow-開發導覽"></a>

# Workflow Development Guide

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Handle partial success, unconfirmed outcomes, and rereads; effects that must succeed together are still determined by server transactions.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Workflows"]
    Root --> N1["account-selection · Account journey"]
    Root --> N2["finance / project / repository · Multi-step operations"]
    Root --> N3["repository-changes · Change coordination"]
    Root --> N4["confirmed-work / line-management · Source coordination"]
    Root --> N5["Source Features · Named operations"]
```

[Current Architecture · Responsibility and Acceptance Matrix](../../../../docs/development/architecture.md#職責與驗收矩陣)

Named operations and public states of source Features → Workflow step-by-step journeys; Workflow step-by-step journeys → Steps, partial success, and recovery; Workflow step-by-step journeys → Cross-domain cache coordination; Server → Maintains business invariants.

| Directory                                                                         | Current Responsibility                                                                     |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [financial-operations](financial-operations/financial-operations-public.entry.ts) | Financial scope, operation selection, and post-posting cache updates                       |
| [project](project/project-public.entry.ts)                                        | Project operation scope, items, and view operations                                        |
| [repository](repository/repository-public.entry.ts)                               | Repository selection and operation scope                                                   |
| [repository-changes](repository-changes/repository-changes-public.entry.ts)       | Cache coordination after repository changes                                                |
| [confirmed-work](confirmed-work/confirmed-work-public.entry.ts)                   | Coordination of confirmed work and source operations                                       |
| [account-selection](account-selection/account-selection-public.entry.ts)          | Account selection and resource query refresh                                               |
| [line-management](line-management/line-management-public.entry.ts)                | LINE account and resource selection, creation, and group binding; Home supplies navigation |

The formal approval page opens the pending review list immediately after selecting an organization. Clear the previous draft when switching cases, operations, or scope; approval and points issuance must still be committed together by the server. Two-Person Acceptance · Operation Switching Acceptance

Each journey exposes its public entry point through a named `*.entry.ts`; named functions, Hooks, or components may provide steps and result callbacks. First determine whether partial success is acceptable; if effects must be committed together, use the source server-side use case and transaction. For work that can be split into steps, reread committed results after an interruption, then resume unfinished steps.

[Feature](../features/README.md)
