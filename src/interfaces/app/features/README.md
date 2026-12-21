<a id="feature-開發導覽"></a>

# Feature Development Guide

<a id="路徑責任總覽"></a>

## Directory responsibility overview

For group interactions, see [conversation review and imports](conversation/README.md) and [group configuration](interaction/README.md).

Compose operations, queries, and forms by capability; delegate cross-capability journeys to Workflows.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Named Feature"]
    Root --> N1["Account / IAM · Identity and eligibility"]
    Root --> N2["Repository / Project · Resources and collaboration"]
    Root --> N3["Content / Financial / Resource · Source capabilities"]
    Root --> N4["Conversation / Interaction · Group interactions"]
    Root --> N5["Rich Menu / Geolocation · Platform capabilities"]
    Root --> N6["Public Feature APIs · UI, hooks, query keys and mutations"]
```

[Current Architecture · Responsibility and Acceptance Matrix](../../../../docs/development/architecture.md#職責與驗收矩陣)

- Feature presents source capabilities → Forms, drafts, queries, and mutations; Feature presents source capabilities → Subscription and cache semantics; Feature presents source capabilities → Widget composition across domains.
- Feature presents source capabilities → Workflow orchestrates journeys; Widget composes across domains → Page arranges the screen; Workflow orchestrates journeys → Page arranges the screen.

| Location                                             | Responsibility                                                               |
| ---------------------------------------------------- | ---------------------------------------------------------------------------- |
| `<context>/<capability>/`                            | UI, Hook, Query, Mutation, and View Model for source resources or operations |
| `<context>/<context>-public.entry.ts` or a named sub-entry point      | Public API consumed by other presentation components                         |
| `<context>/<context>-query-keys.model.ts` (where present)            | Source query keys                                                            |
| [rich-menu](rich-menu/rich-menu-public.entry.ts), [geolocation](geolocation/geolocation-public.entry.ts) | Named platform presentation capabilities; no cross-domain business dispatch  |

Existing Feature directories are not equivalent to Bounded Contexts; actual source ownership follows the [Domain Map](../../../contexts/domain-map.md). For new functionality, identify the business source, select the existing capability, then integrate the official RPC or established protocol according to the [Operation Contract](../../../core/operation/README.md). Data flows from source contracts and Features to public presentation entry points; Workflows may coordinate source caches but do not own source data.

For example, Issue interaction belongs to [repository/issue](repository/issue/repository-issue.entry.ts), project inclusion belongs to [project/project-item](project/project-item/), and fixed file revisions belong to [resource/file](./resource/file/resource-file.entry.ts).

<a id="簽退旅程的-ui-分工"></a>

## UI Responsibilities in the Check-out Journey

- [Repository](repository/repository-public.entry.ts) check-in, check-out, and current session share one eligibility read. Activity uses the same session data to display a list or selected detail.
- [Finance](finance/) separates budget summaries, rate settings, and mutation history. Review operations select cases from the same query, present evidence, and submit decisions. Financial mutations own their related budget, disbursement, and Points rereads; workflows select scope and compose capabilities. Personal progress, history, and approvals load independently as needed.
- [Points](finance/points/finance-points.entry.ts) displays balances and transactions from confirmed ledger results and queries the associated check-out only when a particular transaction is expanded. The [Notification Inbox](notification/notification-inbox.entry.ts) groups by date or repository; single and bulk flags share the same source mutation. Repository Watch and global Watch lists share the source capability with contributor refresh composed by the Repository workflow. The inbox page composes check-out progress separately.

[UI Acceptance](../../../../docs/development/verification/ui-architecture.md)

## Workforce

[快速打卡與申請](workforce/quick/workforce-quick.entry.ts)、[出勤與工時](workforce/attendance/workforce-attendance.entry.ts)、[班表、請假與審核](workforce/human/workforce-human.entry.ts)共用場域身分與查詢隔離。
