<a id="page-開發導覽"></a>

# Page Development Guide

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Complete pages and page URLs; Loaders only read or redirect, while explicit submissions belong to Features or Workflows.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Root["Pages"]
    Root --> N1["account / profile / team · Account pages"]
    Root --> N2["explore / global / notification · Cross-resource navigation"]
    Root --> N3["project / repository / points · Resource pages"]
    Root --> N4["calendar / finance / conversation / announcement / geolocation / rich-menu · Named capability pages"]
    Root --> N5["Layouts / Widgets / Features · Composition entry points"]
```

[Current Architecture · Responsibility and Acceptance Matrix](../../../docs/development/architecture.md#職責與驗收矩陣)

Feature source operations → Page composes a complete named screen; Widget cross-domain presentation → Page composes a complete named screen; Workflow multi-step work → Page composes a complete named screen; Page composes a complete named screen → Owns a page-specific native Route; Page composes a complete named screen (or) → Receives typed location, navigation callbacks, and required slots.

| Directory                                                                                                                                                                                          | Screen Scope                                           |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| [account](./iam/account), [profile](./iam/profile)                                                                                                                                                 | Account, governance, and personal information          |
| [repository](repository/), [project](project/)                                                                                                                                                     | Repository and project screens                         |
| [team](./iam/team)                                                                                                                                                                                 | Teams under an organization, settings, and public URLs |
| [explore](explore/), [notification](notification/)                                                                                                                                                 | Search, exploration, and notifications                 |
| [points](./resource/financial/points)                                                                                                                                                              | Points pages                                           |
| [global](global/)                                                                                                                                                                                  | Home, Dashboard, Feed, Browse                          |
| [calendar](calendar/), [finance](./resource/financial), [conversation](./repository/conversation), [announcement](./repository/announcement), [geolocation](geolocation/), [rich-menu](rich-menu/) | Named capability pages                                 |

Public screen entry points are named `*-page.tsx` or existing `*-overview.tsx`. A Page may retain display state specific to that screen; URL and navigation are managed by the named Page's native Route, while shared parent Routes belong to Layouts. Return shared interactions to the [Feature](../features/README.md) rather than adding data read/write paths in Pages.

Open each capability directly through its named route, without retaining obsolete generic directories or compatibility redirects. [Repository Location](repository/repository-location.route.tsx) handles weather and cross-repository distance measurements. Templates, device positioning, document recognition, and other capabilities run on their own pages; file operations retain repository permissions. [File Revision Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/repository-file-versions.spec.ts) · [External Tool Acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/external-tools.spec.ts)

<a id="公開網址與資源分組"></a>

## Public URLs and Resource Grouping

Follow the GitHub REST grouping of [Repositories](https://docs.github.com/en/rest/repos/repos) and [Teams](https://docs.github.com/en/rest/teams/teams), retaining the singular project directory and existing platform URLs. A Repository is scoped by its owner; a Team is scoped by its enterprise or organization. Both share [Account Name Resolution](./iam/account/iam-slug-navigation.view.tsx). [Public URLs](./iam/account/iam-public-address-navigation.view.tsx) use committed names to build typed internal links; LINE sharing uses only the route path. Signed-in Repository and Team lists, and account and Repository search results update links through [Batch Queries](../features/account/address-links/account-address-links.entry.ts). Existing stable ID links remain usable while loading, when unnamed, or when the query fails.

[Repository Sub-resources](repository/repository-item-slug.route.tsx) reuse the same name query, with public paths `/:username/:slug/issues/:number`, `/:username/:slug/discussions/:number`, and `/:username/:slug/pull/:number` (legacy `pulls` remains resolvable). Numbers must be positive safe integers without leading zeros. After resolving an old name to the current name, open the original detail page or expand the specified pull request internally using stable IDs. Retain only the kind and number, and revalidate the name and access rights on reload. Unnamed links retain the original ID path.

[Repository Navigation](../layouts/repository/repository-path.model.ts) opens the file home page at `/:username/:slug`. Branches, commits, and other tabs follow the name, for example `/alice/demo/branches?branch=draft` and `/alice/demo/issues?view=created`. Internal routes retain stable IDs and show public URLs only once the names of the same owner and Repository are confirmed. Each page includes only its supported query fields; file details may retain version hashes. Resolve names again on reload; access rights are still checked by the original page and service. When a Repository's slug is `teams`, the three-segment path `/:username/teams/:slug` is used by Team. Repository tabs and old-name redirects use stable IDs instead; the home page and four-segment details still use public URLs.

[Repository Security](repository/repository-security.route.tsx) uses `/security` for the overview, with `panel` values `findings`, `policy`, or `advisories`. Security policy and Insights community standards share default-branch document detection and use the current user's version-reading permissions. Reporting, advisory, and scanning services that are not integrated display neither detection counts nor enabled status.

Cross-repository sources query names by the target owner and stable ID, using the same batch reads and tab rules. Notifications and activity feeds use the same Account name source. When [Sharing via LINE](repository/repository-item-navigation.view.tsx) from an issue, discussion, or specified pull request, use only the currently confirmed public name, kind, and number. For unnamed resources, retain internal ID navigation and hide the public sharing entry point. Group pushes lack individual signed-in user visibility information and still use stable IDs.
