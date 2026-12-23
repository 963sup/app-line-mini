# Product alignment guide

Use this guide when evaluating product capabilities, translating GitHub collaboration semantics, or designing enterprise governance workflows. The [product vision](../../../README.md), [Domain Map](../../../src/contexts/domain-map.md), source Context charters and applicable repository instructions remain authoritative. This guide introduces no new business policy, Context, dependency or delivery commitment.

## Product vision and scope

Apply the global product mandate in the [repository vision](../../../README.md). The following sections refine its semantic mapping and verification, not a separate product mandate.

Align with the collaboration model, not GitHub's implementation or entire feature catalog. Exclude software-development-specific uses such as source-code hosting, code review, software builds and software deployment, not the reusable collaboration mechanisms behind them. This exclusion does not prohibit engineering code or development tooling in this repository. GitHub is a reference model, not the authority for enterprise business facts or a requirement to synchronize data with GitHub.

## Semantic mapping

Start from the purpose and observable guarantees of the reference concept. Prefer direct semantic reuse; when a concept is only partly applicable, adapt the minimum necessary semantics, resource type or mechanism to serve the enterprise outcome. Exclude a capability only when it has no applicable business purpose or is outside product scope. Do not substitute an already suitable resource, rename a valid concept or introduce technical abstractions merely to make it look enterprise-specific.

The public collaboration model maps Enterprise to 集團, Organization to 公司, Team to 部門, User to 用戶, and Repository to 工作場所／案場. A fork creates an independent workplace from authorized Firestore data revisions.

| Resource             | Business scope           |
| -------------------- | ------------------------ |
| Workforce 人力資源   | 人員、勞動力、技能、工時 |
| Finance 財務資源     | 資金、預算、成本、收支   |
| Physical 實體資源    | 土地、設備、材料、設施   |
| Information 資訊資源 | 資料、文件、紀錄、知識   |

See the [Resource model](../../domain/resource.model.md#scope) for the current owners, capability names and implementation status. Live resource balances, grants and attendance stay with their respective owners.

| GitHub reference                | Enterprise interpretation                                                             |
| ------------------------------- | ------------------------------------------------------------------------------------- |
| Organization, Team, membership  | Organizational structure, collaboration and access eligibility                        |
| Repository                      | Business resource ownership and collaboration boundary                                |
| Issue, Discussion               | Work tracking and governed discussion                                                 |
| Project, Milestone              | Work planning, coordination and progress                                              |
| Wiki, document revisions        | Governed knowledge and document versioning                                            |
| Review, approval                | Business review and authorized decisions, where supported by source policy            |
| Actions                         | Named business workflow automation, not software CI/CD                                |
| Branch, Commit, Push            | Named data version branches, immutable snapshots and changes guarded by expected HEAD |
| Fork, Pull Request, Merge       | Independent repository lineage, proposed integration and governed data merge          |
| Compare, Tag, Branch Protection | Version differences, fixed commit references and branch governance                    |

The existing [Repository data version model](../../domain/repository.model.md#model-11) illustrates this distinction: version control applies to Data documents, not arbitrary live business facts or source code. Its scope and guarantees remain owned by Repository.

Use the [Domain Map](../../../src/contexts/domain-map.md) and source language documents to resolve names and ownership. Do not rename existing domain concepts solely to match GitHub or enterprise terminology.

## Core principles

- 事實同源（Single Source of Truth）: each business fact has one authoritative owner; projections and caches do not become authorities.
- 語意映射（Semantic Mapping）: retain useful collaboration semantics without importing software-specific behavior.
- 領域對齊（Domain Alignment）: derive capabilities from business needs, source vocabulary and invariants.
- 權責分離（Separation of Concerns）: preserve ownership, authorization, business policy and technical responsibility boundaries.
- 版本治理（Version Governance）: preserve identity, revision history, review and retention obligations as defined by source contracts.
- 治理與實作分離（Governance–Implementation Separation）: business rules remain independent of frameworks, storage and transport.

## Architecture and technology alignment

Follow [foundational models](foundational-models.md) and the [current architecture](../architecture.md) for DDD, Hexagonal Architecture and dependency boundaries. IAM, Repository, Project and Resource retain the responsibilities defined by the Domain Map.

Use [TanStack Start](../stack/tanstack.md) for application and transport capabilities and [Firebase](../integrations/firebase.md) for identity, persistence and infrastructure capabilities. Authentication does not replace source authorization. LINE, Telegram and other channels are adapters, not business fact owners. Verify pinned dependencies against [package.json](../../../package.json) and actual wiring; do not infer delivery from a dependency declaration.

## Decision and verification

Apply these questions as needed, within the existing development workflow:

1. Identify the enterprise outcome and the relevant GitHub collaboration pattern, if any.
2. Compare the existing domain with the reference purpose and guarantees. Preserve directly applicable semantics, adapt only demonstrated mismatches, and exclude software-specific uses or capabilities without a business need.
3. Identify the owning Context, canonical vocabulary, existing use case, source contract and applicable governance invariants.
4. Select the smallest compatible implementation using existing architecture and native technology capabilities.
5. Verify observable success and applicable rejection, authorization, reread, concurrency and replay outcomes using the [verification entry points](../workflow/pnpm.md#驗收入口).

During design, review and exploratory verification, proactively identify semantic drift, unnecessary adaptation and lost governance guarantees within the task scope. Treat differences from GitHub as design questions unless an authoritative local contract establishes a violation; use reproducible observations to distinguish implementation defects from design differences. Record decisions at the owning source. Distinguish proposed, authorized and verified capabilities. Do not infer ERP module delivery, activate unresolved policies, duplicate business facts or migrate existing resources solely to achieve GitHub parity.

The goal is semantic alignment with GitHub collaboration, not feature parity: preserve applicable semantics, adapt only where necessary, and separate governance from implementation.
