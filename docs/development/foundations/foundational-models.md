<a id="基礎模型與技術棧foundational-models"></a>

# Foundational models and technology stack

Codex and developers use this guide for relevant product, domain, architecture and technology decisions, reading only the sections needed for the task. It helps each change start from the same business fundamentals and use existing architecture and technology to deliver verifiable results efficiently, without adding a mandatory workflow.

`../../../AGENTS.md`, `../../../src/AGENTS.md`, the [current architecture](../architecture.md), and the source Contexts remain authoritative. This document explains how to reason from those sources. It leaves business charters, dependency matrices, tooling rules, and release status unchanged.

<a id="1-專案本質與設計哲學"></a>

## 1. Project fundamentals and design philosophy

For product and domain decisions, proactively apply the [product alignment guide](product-alignment.md): preserve applicable GitHub collaboration semantics, adapt only demonstrated mismatches, and exclude software-development-specific uses rather than reusable mechanisms. Semantic adaptation is a business modeling decision, not a reason to add code abstractions or replace an already suitable resource.

The project supports resource-oriented collaboration through LINE Mini App, Messaging API, pages, and named HTTP/RPC operations. Users and systems act on business resources. After checks of trusted identity, access eligibility, and business rules, they can read facts or make valid state transitions. The UI, database, SDKs, and deployment environments implement these capabilities.

| First principle                                         | Implication for development                                                                                                                                   |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Business intent and facts are independent of technology | Define use cases from user needs, the source domain’s ubiquitous language, and completion criteria. Avoid inferring the domain from database tables or pages. |
| Every fact needs an explicit authority                  | Assign one business owner. Derived data, caches, and the UI must never become secondary authorities.                                                          |
| External input may be untrustworthy                     | Validate at trust boundaries. Separate identity, authorization, and business policy. Treat AI output as a candidate only.                                     |
| Operations may run concurrently and networks can fail   | Derive atomicity, concurrency control, retries, cancellation, and recovery from invariants. Account for failed attempts and recurring failures.               |
| Resources and attention are finite                      | Bound queries, manage lifecycles, and measure performance. Eliminate duplicate work and unnecessary abstractions first.                                       |
| Change is inevitable                                    | Protect compatibility with stable semantics, minimal public contracts, loose coupling, and tests. Follow the current development data policy.                 |

Apply these principles to design, implementation, verification and review.

- **First principles.** Identify the authoritative obligation and the observable outcome that must survive a rewrite. Separate assumptions from contract terms and trace effects across layers to the deciding source.
- **Pareto (80/20).** Address the largest credible risks first. Weigh impact, exposure, irreversibility and gaps in evidence. Prioritization changes the order of work, never the required guarantees.
- **Occam’s razor.** Choose the simplest change that fixes the cause and the least costly reliable evidence that would detect a recurrence. Reuse existing capabilities before adding abstractions.

KISS and YAGNI discourage speculative complexity. Native First prioritizes native capabilities. An MVP tests assumptions with the smallest verifiable behavior. Simplification must preserve security, business invariants, and necessary tests. Follow the root Fail Fast and Fail Loud rules for unexpected errors.

<a id="2-三個基礎模型"></a>

## 2. Three foundational models

| Model                             | Key question                                                                | Decisions                                                                                       |
| --------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Business Model (purpose)          | Who may do what to which resource, and why?                                 | Semantics, ownership, policies, state, and facts.                                               |
| Architecture Model (structure)    | Who is responsible, and how do we isolate changes and maintain consistency? | Contexts, public contracts, responsibility placement, dependencies, and transaction boundaries. |
| Technology Model (implementation) | Which existing capabilities support a correct and efficient implementation? | Native APIs, Adapters, data flow, Runtime, and verification methods.                            |

Decisions follow **Business → Architecture → Technology → Verification**, with product semantic alignment informing the Business Model. Preserve the reference purpose and applicable guarantees in the source domain contract before choosing architecture or technology. Verification closes the loop. There are only three foundational models. Technical constraints can inform architectural and product trade-offs, but they must never silently change business rules. The models support reasoning and decisions without introducing directories, fixed seven-field objects, or a generic execution framework.

<a id="business-model七項業務操作語意"></a>

### Business Model — Seven aspects of a business operation

Analyze an operation with these seven questions. Each branch offers a perspective. The use case determines execution order.

<a id="diagram-01"></a>

```mermaid
mindmap
  root((Business operation))
    Intent
      Actor — Who acts and where is identity verified?
      Resource — What are its ID, owner, and scope?
      Action — Is it a Command or a Query?
    Decision
      Authorization — Who may act on this resource?
      Policy — Are the rules and invariants satisfied?
    Outcome
      State — What changes are visible after success or rejection?
      Event — Which facts now hold and do they require delivery?
```

See [the seven aspects of a business operation](../../../src/contexts/README.md#七項業務操作語意) for definitions, ownership, and an example of closing an Issue. Distinguish Authorization from Policy. Queries leave business facts unchanged. Commands commit only when their required conditions hold. Success events must never precede the facts they report. Omit components that do not apply.

<a id="architecture-model責任與依賴"></a>

### Architecture Model — Responsibilities and dependencies

| Pattern                   | Rationale and limits                                                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| DDD / Bounded Context     | Assign responsibilities by ubiquitous language, fact ownership, and invariants. CRUD and UI structures do not define domain boundaries. |
| Hexagonal Architecture    | Isolate I/O through named Ports. Technical Adapters implement requirements. Source use cases make business decisions.                   |
| Modular Monolith          | Maintain clear module boundaries in one application. Modularity alone does not warrant separate deployments.                            |
| CQRS                      | Distinguish state changes from queries. CQRS alone requires no separate Bus, database, or generic Handler.                              |
| Thin Core                 | Retain only stable protocols with genuinely shared semantics. Exclude business policies, framework SDKs, and global state.              |
| Event-driven Architecture | Use necessary events for effects that allow eventual consistency. Preserve indivisible invariants atomically.                           |

| Source code responsibility                             | Location                                                                                                                |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Business facts, rules, use cases, and public contracts | [contexts](../../../src/contexts/README.md)                                                                             |
| Technology-neutral shared protocols                    | [core](../../../src/core/README.md)                                                                                     |
| Composition, dependencies, and operation entry points  | [bootstrap](../../../src/bootstrap/README.md)                                                                           |
| Router, HTTP, and RPC transport entry points           | [Page Routes](../../../src/interfaces/app/pages/README.md), [HTTP/RPC Routes](../../../src/interfaces/routes/README.md) |
| Domain UI, cross-Context composition, and workflows    | [app](../../../src/interfaces/app/README.md)                                                                            |
| SDKs, persistence, messaging, and technical mechanisms | [infrastructure](../../../src/infrastructure/README.md)                                                                 |
| Environment configuration and base UI                  | [environments](../../../src/environments/README.md), [shadcn](../../../src/interfaces/shadcn/README.md)                 |

This responsibility index grants no additional dependency permissions. The [static dependency matrix](../architecture.md#靜態依賴) and applicable AGENTS.md files govern placement and imports.

<a id="3-technology-model現有技術棧"></a>

## 3. Technology Model — Current technology stack

Verify versions and usage against [package.json](../../../package.json), [pnpm-lock.yaml](../../../pnpm-lock.yaml), [pnpm-workspace.yaml](../../../pnpm-workspace.yaml), and actual wiring. The table summarizes capabilities and selection guidance without maintaining a separate version inventory. Declaration, configuration, wiring, and verification are distinct stages. Check the installed API especially carefully for RC or 0.x dependencies. The latest documentation may describe behavior that differs from the pinned version.

| Category                               | Current technologies and uses                                                                                                                                                                                   | Guidance and authoritative sources                                                                                                 |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Language and runtime                   | TypeScript, Node.js, ESM, pnpm, Corepack                                                                                                                                                                        | [TypeScript](../standards/typescript.md), [pnpm](../workflow/pnpm.md)                                                              |
| Build and deployment                   | Vite (including Rolldown), React Vite Plugin, Nitro, Vercel, Vercel Cron                                                                                                                                        | [Vite](../stack/vite.md), [Nitro](../stack/vite.md#nitro-與-vercel), [Vercel configuration](../../../vercel.json)                  |
| Full stack and routing                 | TanStack Start, Router, Server Functions, Server Routes                                                                                                                                                         | [TanStack](../stack/tanstack.md), [Operations](../operations.md)                                                                   |
| Application state                      | TanStack Query, DB, Form, Pacer                                                                                                                                                                                 | [TanStack](../stack/tanstack.md), [App](../../../src/interfaces/app/README.md)                                                     |
| Specialized interactions and rendering | TanStack Virtual, Charts, Markdown, Highlight, Hotkeys, Pacer                                                                                                                                                   | [TanStack](../stack/tanstack.md)                                                                                                   |
| UI system                              | React, React DOM, shadcn, @shadcn/react, Base UI, Tailwind CSS, Lucide React, Geist, Noto Sans TC                                                                                                               | [shadcn](../stack/shadcn.md)                                                                                                       |
| UI tools and components                | CVA, cn, tw-animate-css, cmdk, Embla, React Day Picker, React Resizable Panels, input-otp, Shiki                                                                                                                | [package.json](../../../package.json), [App](../../../src/interfaces/app/README.md)                                                |
| Schemas and data                       | Valibot (Standard Schema compatible), TypeScript type inference, date-fns                                                                                                                                       | [Operations](../operations.md)                                                                                                     |
| Identity, data, and cloud              | Firebase Client/Admin SDKs, Auth, Firestore, Snapshot, Transaction, Security Rules, Storage, Google Auth Library, Vercel OIDC                                                                                   | [Firebase](../integrations/firebase.md), [Firebase configuration](../../../firebase.json)                                          |
| Platform integrations                  | LINE Bot SDK, LIFF, LINE Mini App, Messaging API, OpenAI HTTP API, Cloudflare Tunnel, plus Satori and resvg-js for image generation                                                                             | [LINE](../integrations/line/README.md), [OpenAI](../tooling/openai-docs.md), [Integrations](../../../src/infrastructure/README.md) |
| Development and diagnostics            | TanStack CLI, Router CLI, Intent, Devtools, Firebase CLI, LIFF Mock, Git, GitHub Actions                                                                                                                        | [TanStack](../stack/tanstack.md), [LIFF Mock](../integrations/line/liff.md#mock-workflow), [GitHub](../workflow/github.md)         |
| Quality and verification               | TypeScript Compiler/Native LSP, Oxlint, Oxfmt, ast-grep, Firebase Emulator, dependency-cruiser and Operation contract checks. Node and Playwright regression suites are pending replacement, Operation Scaffold | [AST](../verification/ast.md), [pnpm verification](../workflow/pnpm.md#驗收入口), [Playwright](../verification/playwright.md)      |
| Agent Engineering                      | Codex, AGENTS.md, Skills CLI, Intent, MCP, Graphify, Repomix, Context7                                                                                                                                          | [Task routing matrix](../README.md#任務路由矩陣), [Codex configuration](../../../.codex/config.toml)                               |

The OpenAI integration calls the API through existing server-side HTTP wiring without a direct dependency on the OpenAI Node SDK. Determine tool and external service availability from current permissions, configuration, and actual call results.

<a id="原生能力分工"></a>

### Choosing native capabilities

| Need                                                     | Preferred option                                                                                                                                                      |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| URLs, navigation, loading, and preloading                | TanStack Router. Keep business mutations out of Loaders.                                                                                                              |
| First-party RPC, external HTTP, and webhooks             | TanStack Start Server Functions and Server Routes sharing named operations and source use cases.                                                                      |
| Persistent business facts and real-time subscriptions    | Firestore and Snapshot. Server Admin operations still require authorization by source use cases.                                                                      |
| Real-time reactive data and caches without subscriptions | Snapshot drives TanStack DB. TanStack Query manages caches without subscriptions. Use one data path per scope.                                                        |
| Forms and data contracts                                 | TanStack Form and Valibot. Keep input Schemas distinct from domain policy.                                                                                            |
| UI, tables, long lists, and charts                       | Compose suitable local shadcn registry components first. Use existing TanStack and other tools as needed. Avoid parallel component systems.                           |
| Atomic mutations, events, and jobs                       | Select native Firestore Transaction/Batch capabilities and existing named mechanisms according to invariants and delivery needs. Avoid building an engine in advance. |

Before adding a dependency, review native capabilities, existing consumers, runtime environment, security, version risks, and maintenance costs. Consider additions only when current capabilities cannot adequately meet a verifiable need. Evaluate overlapping packages by actual callers and compatibility. Multiple tools in the table alone do not justify immediate removal or wholesale replacement.

<a id="4-codex-開發閉環"></a>

## 4. Codex development cycle

1. **Goal and scope** — Check the worktree, effective instruction chain, requirements, production entry points, and source charter. Documentation, style, or technical fixes alone require no invented business operation.
2. **Business** — Answer the applicable questions from the seven aspects and define success and rejection conditions. Identify the actual owner, trust boundaries, and invariants. For collaboration capabilities, compare the reference semantics with existing source contracts and justify only necessary adaptation.
3. **Architecture** — Trace existing named use cases, contracts, Ports, consumers, and static dependencies. Choose the simplest placement that meets the need. Determine whether transactions, events, or cross-layer coordination are required.
4. **Technology** — Select skills, MCP, CLI tools, and existing APIs using the [task routing matrix](../README.md#任務路由矩陣). For unfamiliar package wiring, consult relevant skills or upstream documentation as needed. Verify versions and APIs with actual tools and official sources.
5. **Verification** — Select [existing verification entry points](../workflow/pnpm.md#驗收入口) according to impact. Verify production entry-point correctness and applicable authorization, denial, reread, concurrency, retry, dependency, and Runtime boundaries. Identify and fix root causes of failures, then rerun affected checks. In exploratory verification (including [oracles-explore](../workflow/codex.md#oracles-explore)), derive candidate laws from authoritative source contracts, not implementation output or GitHub analogy alone. Report unresolved semantic differences as design questions and reproduce suspected implementation defects before proposing fixes.

Use this cycle to guide decisions without imposing a fixed commit template. Small changes can proceed directly from reasoning to verification. Reserve graph exploration, context packaging, and phased execution for complex work. Follow the [graph rules](../tooling/graphify.md#查詢規則) for Graphify usage and updates. Select Repomix, AST, LSP, and Context7 as needed. Avoid parallel toolchains and never misrepresent tool, test, or deployment results.

<a id="範例擴充具名業務操作"></a>

### Example — Extending a named business operation

To close an Issue, first check the source rules for eligibility, closure conditions, valid states, and required events. Locate the current Repository use case and public contract. Apply source rules to keep data and authorization consistent as required. Then compose the existing TanStack entry point, Valibot contract, Firebase Adapter, and applicable UI. Test allowed and denied outcomes and any applicable version conflicts. A success message in the UI alone is insufficient.

For presentation-only improvements to an Issue list, preserve business semantics and public contracts. Prefer native virtualization or query capabilities. Measure and verify the actual issue. Leave Domain and Core unchanged unless the work requires them.

<a id="5-治理與完成條件"></a>

## 5. Governance and completion criteria

The root defines WHY (shared understanding). The src layer defines WHAT (implementation guidance). Nested AGENTS.md files retain only unique local constraints. README, the domain model, and topic guides provide authoritative detail and context on demand. Code, tests, and actual results provide evidence. Keep shared rules in one place and prevent the instruction chain from growing into another framework.

On completion, follow root requirements to record the actual scope, major trade-offs, verification commands, results, and unresolved blockers. For documentation and rule changes, verify only relevant links, semantic consistency, scope, and the instruction budget. Skip unrelated tests for wording-only edits. If a necessary tool is unavailable, provide alternative evidence and keep the affected result marked as unverified.
