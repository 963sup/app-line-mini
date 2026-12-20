<a id="project-開發導覽"></a>

# Project Development Guide

## Find a decision

Item inclusion, draft conversion and visible progress. Start with the [mandate and exclusions](CONTEXT.md), resolve [terms](language.md), then locate the [decision and invariant](model.md) and [operation and rejection case](ports.md). Check the [collection register](firestore-collections.json) for storage stewardship. Use the examples below to locate implementation and verification entry points.

<a id="路徑責任總覽"></a>

## Directory responsibility overview

[Authorization and Versions](../application/project-access.service.ts) are resolved by use cases. Draft conversion must check both Project and Repository and commit them together.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Project · Planning and Inclusion"]
    Root --> N1["project · Project container"]
    Root --> N2["repository-link · Navigation links"]
    Root --> N3["project-item · Inclusion and drafts"]
    Root --> N4["project-field · Fields"]
    Root --> N5["project-view · Views"]
    Root --> N6["task · Personal lists"]
```

[Current architecture · Domain module development baseline](../../../../docs/development/architecture.md#領域模組的開發基線)

Repository owns source Issues and creation eligibility → Project inclusion; Project → Project inclusion; Project → Project and personal to-dos; Project → Navigation Links are independent of Item inclusion.

<a id="程式安置"></a>

## Code placement

- Project state is managed by `project`. Consult `repository-link` when only changing repository navigation, and `project-item` when including an Issue or converting a draft.
- Field definitions and value semantics belong to `project-field`; presentation belongs to `project-view`.
- Personal to-dos belong to `task`, separate from project inclusion.

<a id="公開入口"></a>

## Public Entry Points

[Public contracts](../contracts/project-application.api.ts) · [Operations and verification](ports.md) · [Project Operations (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/projects.spec.ts).

<a id="依驗收目標選模組"></a>

## Select modules by verification goal

- [project](domain/planning/README.md) — Check owner scope for projects with identical names.
- [project-field](domain/tracking/README.md) — Check the project scope of field values and definitions.
- [project-item](domain/planning/project-item.md) — Verify inclusion identity and source references after a draft is converted to an Issue.
- [project-view](domain/tracking/project-view.md) — Compare the original inclusion set after filtering.
- [repository-link](domain/repository-link/README.md) — Revalidate the same Owner condition after transfer.
- [task](domain/planning/task.md) — Check personal task completion, reopening, and transfer restrictions.

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任邊界"></a>

### Responsibility boundary

[Charter](CONTEXT.md) · [Domain Map](../../domain-map.md)

<a id="領域模組"></a>

### Domain modules

- [Project Container](domain/planning/README.md)
- [Work Inclusion and Drafts](domain/planning/project-item.md)
- [Saved Views](domain/tracking/project-view.md)
- [Project Fields](domain/tracking/README.md)
- [Repository Links](domain/repository-link/README.md)
- [Independent Task List](domain/planning/task.md)

<a id="驗收規格"></a>

## Verification specification

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

Project inclusion (reference) → Repository Issue; Project inclusion (remove inclusion) → Project no longer lists it; Repository Issue → Issue and original state remain.

[Delivery stages](CONTEXT.md) · [Operations and eligibility](ports.md) · [Decision criteria](model.md) · [Responsibility boundary](#architecture)

<a id="對照案例"></a>

### Comparison cases

P1 and P2 include the same Issue → Remove P1 inclusion; Remove P1 inclusion → P2 and the source Issue remain; Remove P1 inclusion → P1 no longer lists it; P1 no longer lists it (retry original conversion command) → Must not reinclude it.

[Charter](CONTEXT.md) · [manage-issue-items.ts](../application/project-manage-issue-items.command.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/project/tests/integration/project-field/manage-fields.test.ts)

<a id="施工順序"></a>

## Implementation sequence

After removing inclusion, confirm the source Issue remains unchanged.

<a id="待核對"></a>

## Pending verification

- [ ] After removing inclusion, confirm the source Issue remains unchanged, including operation and test paths.

**Current · project** — Use this charter for current behavior. Target membership does not activate a second writer. [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)
