<a id="應用共用外框"></a>

# Shared Application Layouts

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Share parent Routes, Outlets, query scope, and lifecycle; keep page-specific content in Pages.

<a id="diagram-overview"></a>

```mermaid
flowchart TD
    Root["Layouts"]
    Root --> N1["document · Document-level shell"]
    Root --> N2["mini-app · Identity and shared shell"]
    Root --> N3["project · Project scope"]
    Root --> N4["repository · Repository scope"]
```

[Current Architecture · Responsibility and Acceptance Matrix](../../../../docs/development/architecture.md#職責與驗收矩陣)

| Shared Scope | Responsibilities and Public Entry Points                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Document     | [DocumentLayout](document/document-main.layout.tsx) composes HTML, Head, content, and Scripts slots. Development tools are lazily loaded only when enabled in the document shell.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Mini App     | [MiniAppEntry](mini-app/mini-app-entry.view.tsx) composes the IAM login boundary and lightweight entry prompts; the authenticated Shell mounts only after the Route dispatches the destination. The Shell remounts when account identity changes and maintains each account's Query Client; actual Feature observers acquire and release business Live Collections. [MiniAppLayout](mini-app/mini-app-main.layout.tsx) provides the shared header, desktop sidebar, mobile drawer, and content slot. [ActivityLayout](mini-app/mini-app-activity.layout.tsx) provides the shared right-side timeline of confirmed items for Home and Feed; on mobile it follows the main content and is activated only by these two pages. See [Global Resource Views](../../../../docs/design/collaboration/global-resource-views.md#全域入口) for the data sources and behavior of global entry points. [MiniAppContext](mini-app/mini-app-context.model.ts) exposes the current account and session data to child pages. |
| Repository   | [RepositoryLayout](repository/repository-main.layout.tsx) composes the resource header, primary and secondary navigation, and child-page slots. [RepositorySectionLayout](repository/repository-section.layout.tsx) provides a shared subsection shell for Issues and Actions. [Repository Context](repository/repository-context.model.ts) supplies resource data needed by child pages.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Project      | [ProjectLayout](project/project-main.layout.tsx) composes the project header, navigation, and child-page slots. [Project Context](project/project-context.model.ts) provides project data for child pages.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

Group by shared shell responsibility → Layout manages parent Routes, selection state, typed links, and content slots; Layout manages parent Routes, selection state, typed links, and content slots → Maintain named shared navigation within the same group; Feature supplies identity, authorization data, queries, and interactions → Layout manages parent Routes, selection state, typed links, and content slots; Group by shared shell responsibility → Keep shells, menus, navigation, developer tools, and local CSS in the owning directory; Styles → Global variables and themes.

Shared address/navigation entries in Mini App: [SlugAddress](mini-app/mini-app-slug-navigation-entry.view.tsx) resolves the source address and accepts a Page-provided not-found fallback; [PublicAddress](mini-app/mini-app-public-address-navigation-entry.view.tsx) composes committed typed public links and sharing; [Team navigation](mini-app/mini-app-team-navigation-entry.view.tsx) presents resolved or stable-ID team links. [Repository navigation](repository/repository-navigation-entry.view.tsx) supplies typed source links for checkout updates. Keep source queries and decisions in Features.

Each group uses named `*.layout.tsx` shell/Provider modules, `*.route.tsx` native Route modules, `*.view.tsx` rendered entry or composition modules, and `*-context.model.ts` scope models as needed.

[Route Responsibilities](../../routes/README.md) · [UI Primitives](../../shadcn/README.md)

The shared shell controls content margins, heading scale, and the header starting point. Each page determines the width of its forms, maps, lists, or views. Place width constraints or scrolling rules in the corresponding content area, keeping headers and tabs aligned to the same left edge. [UI Architecture Acceptance](../../../../docs/development/verification/ui-architecture.md)

Tabs and child-page filter bars appear above the content. File details can return to the file list.

<a id="驗收"></a>

## Verification

Check the current navigation position, content Outlet, and return path using at least one parent page and its child page. Verify desktop sidebar and mobile drawer visibility, toggling, and focus. For changes across identity scopes, also verify visible navigation and content after switching accounts.
