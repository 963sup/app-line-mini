<a id="shadcnui-基礎層"></a>

# shadcn/ui Foundation Layer

Provides UI primitives without business semantics, generic interactions, and registry support. Locate components, Hooks, and utilities through the named entry points below.

<a id="目錄結構"></a>

## Directory Structure

| Location                         | Contents                               |
| -------------------------------- | -------------------------------------- |
| [components/ui/](components/ui/) | Installed Base Nova components         |
| [hooks/](hooks/)                 | Responsive and code presentation Hooks |
| [lib/](lib/)                     | Named presentation utilities           |

[components.json](../../../components.json) registers the registry, CSS entry point, and aliases.

<a id="職責矩陣"></a>

## Responsibility Matrix

| Component                               | Ownership                                                                                                | Not Responsible For                                                      |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| components/ui/                          | Official registry components, generic visual states, accessible interactions, and composition primitives | Product copy, domain data, resource authorization, application workflows |
| hooks/                                  | Generic Hooks from the official registry, browser interaction support                                    | Source Feature state, queries, platform login                            |
| lib/                                    | Generic official registry utilities and required presentation support                                    | Business services and cross-domain data processing                       |
| app/styles/globals.css (external owner) | Shared theme, CSS variables, and Design Tokens                                                           | Do not redefine the global theme in shadcn                               |

<a id="靜態依賴"></a>

## Static Dependencies

Verify against the [Cross-boundary Dependency Matrix](../../../docs/development/architecture.md#跨邊界依賴矩陣), `AGENTS.md`, and [Architecture Check Guide](../../../docs/development/verification/ast.md). Locate components and registry utilities using aliases in [components.json](../../../components.json). [App Styles](../app/styles/globals.css) provides the global CSS entry point.

<a id="內部構件分類"></a>

## Internal Component Classification

| Component                          | Placement Principle                                                    |
| ---------------------------------- | ---------------------------------------------------------------------- |
| Primitive / Composite primitive    | components/ui/; retain official registry granularity and named exports |
| Generic Hook                       | hooks/; retain registry files                                          |
| Registry utility                   | lib/; retain registry utility and alias                                |
| Business UI, forms, queries        | Source App Feature                                                     |
| Cross-domain screens and workflows | App Widget / Workflow                                                  |
| Shared shells and page composition | App Layout / Page                                                      |
| Global styling and Design Tokens   | app/styles/                                                            |

Grouped official registry primitives (such as Dialog and Field) retain their original composition contracts rather than being split into custom wrappers. Do not move business components into shadcn merely because the UI looks generic.

<a id="程式安置決策樹"></a>

## Code Placement Decision Tree

<a id="diagram-01"></a>

```mermaid
flowchart TD
  Q["Add or adjust UI"] --> A("Includes business data, policy, or user journeys?")
  A -->|Yes| APP["Place in App by responsibility; policy belongs to Context"]
  A -->|No| B("Global theme or CSS variables?")
  B -->|Yes| ST["app/styles/globals.css"]
  B -->|No| C("Existing local registry component?")
  C -->|Yes| USE["Use public props / slots / class"]
  C -->|No| D("Required component in official Base Nova registry?")
  D -->|Yes| CLI["Preview CLI changes according to the guide"]
  CLI --> CHECK["Check dependencies, paths and styles, then install and verify"]
  D -->|No| OWNER["Compose existing primitives in actual consumers; do not fake registry components"]
```

Follow the [shadcn Development Guide](../../../docs/development/stack/shadcn.md). First inspect local components and demos, then the official registry. When adding is necessary, preview with pnpm exec shadcn add --dry-run; do not overwrite or directly modify existing official source. Update this README file tree and applicable acceptance when adding, removing, or renaming.

<a id="公開入口"></a>

## Public Entry Points

| Public Surface                    | Usage                                                            |
| --------------------------------- | ---------------------------------------------------------------- |
| components/ui/*.tsx               | Use according to components.json aliases and local named exports |
| hooks/use-mobile.ts               | Generic responsive registry Hook                                 |
| hooks/use-highlighted-code.ts     | Registry code presentation support                               |
| lib/highlighter.tsx, lib/utils.ts | Named registry presentation utilities                            |
| lib/form-text.ts, lib/download.ts | Form text reads, Blob downloads, and object URL revocation       |

Retain registry named exports and composition granularity; do not add a root barrel or custom parallel UI API. Actual component parameters and accessibility semantics follow local source and applicable registry documentation.

<a id="命名規範"></a>

## Naming Conventions

Follow components.json, official registry filenames, aliases, and named exports; do not independently rename or alter official source. Consumer-side custom components follow App naming conventions, named by user-recognizable capabilities instead of hiding business responsibilities behind registry names.

<a id="互動狀態與執行環境管理"></a>

## Interaction State and Runtime Management

| State or Behavior                                                       | Owner                                                   |
| ----------------------------------------------------------------------- | ------------------------------------------------------- |
| Generic expand, focus, selection, keyboard, and accessible interactions | Registry primitives and their public control interfaces |
| Business forms, drafts, queries, and mutations                          | App Feature                                             |
| Cross-domain workflows and recovery                                     | App Workflow                                            |
| Routing and shared shells                                               | Routes / App Layout                                     |
| Authorization and actual business state                                 | Source Context                                          |

Shared React components must remain SSR- and Browser-compatible; DOM, window, or browser-specific capabilities follow established client lifecycle rules. Generic interaction state does not indicate business operation success or obtained permissions. Use controlled and uncontrolled modes according to primitive contracts; do not add global business stores.

<a id="應用層搭配套件"></a>

## Companion Application-layer Packages

Package versions follow the [Lockfile](../../../pnpm-lock.yaml). See the [Intent Guide](../../../docs/development/stack/tanstack.md#intent) for discovery and loading of TanStack skills. The following describes current usage entry points and applicable scope.

| Tool               | Existing Entry Point                                                                                                                                                                                    | Scope                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| TanStack Virtual   | [Issues](../app/features/repository/issue/repository-issues.view.tsx), [Project Views](../app/features/project/views/project-table-view.view.tsx)                                                       | Limit rows mounted to DOM when measured rendering cost from many rows is significant. |
| TanStack Form      | [Issue Templates](../app/features/repository/issue-template/repository-issue-templates.view.tsx)                                                                                                        | Forms needing field errors, draft state, and cross-field validation.                  |
| TanStack Charts    | [Pulse](../app/features/repository/pulse/repository-pulse-chart.view.tsx)                                                                                                                               | Scales, markers, and interactions for application charts.                             |
| TanStack Ranger    | [Pulse](../app/features/repository/pulse/repository-pulse-chart.view.tsx)                                                                                                                               | Range controls linked to charts or other views.                                       |
| TanStack Pacer     | [Resource Search](../app/features/account/search/account-search-form.view.tsx)                                                                                                                          | Debounce and cancellation for high-frequency input triggering queries or URL updates. |
| TanStack Markdown  | [Repository Wiki](../app/features/repository/wiki/repository-wiki.view.tsx)                                                                                                                             | Present Markdown according to product content contracts.                              |
| TanStack Hotkeys   | [Resource Search](../app/features/account/search/account-search-form.view.tsx)                                                                                                                          | Application shortcuts with explicit scope and discoverable hints.                     |
| TanStack Highlight | [Repository Wiki](../app/features/repository/wiki/repository-wiki.view.tsx)                                                                                                                             | Highlight Markdown fences and standalone code blocks using an explicit language set.  |
| Valibot            | [Issue Templates](../app/features/repository/issue-template/repository-issue-templates.view.tsx), [Follow RPC](../../contexts/engagement/adapters/inbound/functions/iam/follow/set-follow.functions.ts) | Validate form and external input structure; use cases still determine business rules. |

<a id="開發範例"></a>

## Development Examples

| Requirement                                 | Placement                                                                             |
| ------------------------------------------- | ------------------------------------------------------------------------------------- |
| Generic Button, Dialog, Field               | Existing named primitives in components/ui/                                           |
| Issue form and submission errors            | App Feature, composing Field, Input, etc.                                             |
| Group message or file evidence presentation | Source Feature / Widget, composing existing primitives such as Message and Attachment |
| Shared navigation sidebar                   | App Layout composes Sidebar                                                           |
| Global colors, themes, and tokens           | app/styles/globals.css                                                                |
| Add official registry components            | Accept according to CLI dry-run, components.json, and lockfile                        |

Examples locate responsibility; they do not claim every registry component is consumed by the product. Do not directly modify official components, Hooks, or utilities, including bulk formatting and automatic fixes.

<a id="驗收"></a>

## Verification

Check source, filenames, named exports, and aliases using the [Registry Guide](../../../docs/development/stack/shadcn.md). Verify keyboard, focus, accessible names, desktop, and mobile behavior on affected consumer pages. When adjusting global styles, sample forms, prompts, dialogs, and navigation.
