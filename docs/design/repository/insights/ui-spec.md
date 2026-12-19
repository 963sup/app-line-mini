<a id="repository-insights-設計與來源契約"></a>

# Repository Insights design and source contracts

<a id="目標與責任"></a>

## Goals and responsibilities

Enable eligible users to understand actual Repository collaboration, versions, traffic, dependencies and workflow outcomes via named queries, and perform verifiable version collaboration via named commands. Repository owns source facts, IAM decides eligibility, App composes views, and Infrastructure implements reads, transactions and transport through source Ports without creating separate statistical authority.

View metrics, limits and sources follow this document and the [Repository model](../../../../src/contexts/collaboration/repository/model.md). Version views use repository.versionControl.read; Pulse uses repository.pulse.read; Community, Traffic, Dependency and Actions metrics use their corresponding named operations. Traffic observations are not arbitrary manually entered counters. Observable Network, Dependency and Actions results cannot exceed actual sources; internal delivery observations are not Runner execution or billing results.

The following illustrates a successful Insights read; each party represents a logical responsibility. Only authorized results may be used for statistics.

![Insights query and eligibility verification sequence](../../diagrams/c4/C4Dynamic.png)

[Mermaid source · C4Dynamic](../../diagrams/c4/C4Dynamic.mmd)

All twelve entry points reuse main Repository navigation and current IAM. People is an additional governance page for organization repositories, not one of the twelve. All metrics are read-only projections; the only new observation command is a named page view event, which must not be written implicitly by loaders, prefetch or read transactions.

| Entry                       | Sources and measurement                                                                                                                                                                                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pulse                       | Recorded Issue creation and closure events, native repository Commits and creation, closure and merge of currently readable PRs in the same UTC 7/30-day window.                                                                                              |
| Contributors                | Original Issue creators and version authors separately; default-branch reachable commits grouped by 4/12/52 weeks, author and document additions, modifications and deletions.                                                                                |
| Community                   | Persisted discussion and comment creation, daily deduplicated accounts, earliest traceable participation and signed-in discussion page views over the latest 14 UTC days. Explicitly disclose incomplete coverage due to historical data or candidate limits. |
| Community standards         | Description and conventional names of nonempty Data documents in the default branch; eight existence checks and a separate ACCESSIBILITY.md item, not compliance certification or template activation.                                                        |
| Traffic                     | Observations over latest 14 UTC days for signed-in viewers with full read permission and pages visible for at least 500 ms. Daily request and account deduplication, popular page sections; unobserved days are unknown.                                      |
| Commits                     | Reachable default-branch history; weekly/daily commit counts filtered by 4/12/52 weeks. Fill zero for covered weeks only; do not infer prior coverage.                                                                                                        |
| Frequency                   | Weekly document additions, modifications and removals, separately from Data text line additions and deletions.                                                                                                                                                |
| Dependency                  | Existing directed Issue blocks; both endpoints within or across repositories must be readable. Inspect up to 100 candidates per direction; not a transitive dependency or package graph.                                                                      |
| Network                     | Show retained repository Commit DAG, each parent-child edge and Branch HEAD, including both parent edges of merge commits. Does not cover complete topology of all Forks.                                                                                     |
| Forks                       | Currently readable direct derivatives, owners, source creation time and state document update time; examine up to 32 candidates.                                                                                                                              |
| Actions usage metrics       | Public Workflow usage separate from internal Issue closure subscriptions. Persisted Runs, observed delivery attempts and aggregate duration over last 168 hours; not billed Runner minutes.                                                                   |
| Actions performance metrics | Actual subscription delivery attempt outcomes, duration from start to persistence or observed error, average receipt queue and persistence delays, daily average and pending delivery count. Not a Job terminal-state ledger; failures may be redelivered.    |

<a id="版本統計與來源追溯"></a>

### Version statistics and source traceability

Commits retains empty commits. Contributors synchronizes filters for version rankings, charts and details by visible UTC week range without affecting Issue statistics. Contributors excludes commits without resource differences; trends cover all eligible authors. Cards list the top 100 by selected commit count, Data added or deleted lines; authors exceeding comparison budget are unknown and sorted last. Pulse top 15 follows identical rules with the Pulse period. Existing all-branch native repository commit summaries retain independent semantics. PR creation, closure (including before reopening) and merge are separate events linking to currently readable requests. Issue creation lists count only persisted creation events.

Commits and Frequency week, and Commits day, use UTC dates; select only weeks and dates in the authorized projection. Selecting a week or day filters details only, without changing period totals. Text line counts compare Data content only, normalize CRLF and ignore final newline differences. After removing shared prefixes and suffixes, calculate minimal additions/deletions by longest common subsequence with a shared two-million-cell comparison budget per query. If any item exceeds limits, show the whole week's text statistics as unknown; document statistics remain visible.

<a id="來源與授權"></a>

## Sources and authorization

- Version views share `repository.versionControl.read`. New repositories have no commits; existing or explicitly created empty Commits still count in history. Copied history does not count as Pulse native new Commits. Uninitialized and initialized with zero activity are distinct states.
- `repository.community.insights`, `repository.dependency.read`, `repository.traffic.read` and `repository.actionRun.metrics` read Repository-owned facts by named intent. Traffic and internal Actions metrics require Maintain or Admin (readable after archiving); Community/Dependency require full read permission. Dependency revalidates both endpoints without disclosing unreadable endpoints or their counts.
- `repository.traffic.observe` verifies trusted Actor, current Owner and full read permission; daily hashed identity, page section and request ID are persisted and deduplicated in one transaction. At most 1,000 records per repository per day; rejection leaves state unchanged. Return aggregates only; store no raw IP, URL or cross-day identity. TTL is 14 days from UTC day start; reads cover latest 14 UTC days only. Page views are best-effort observations; anonymous traffic, downloads and Clone have no formal collection yet. Browser sends only GitHub, LINE, other external, internal or unknown categories; origin is self-reported and cannot authorize. Old records are unknown. Sources and popular content sort by observation count; do not claim automatic expiry before TTL deployment.
- Discussion creation transactions write a distinct createdAt; comments reuse immutable creation facts. No backfill of older data, Reaction or answer history; earliest traceable participation is not necessarily actual first participation. Cap discussion candidates at 200 and comment candidates per thread at 100; indicate incomplete coverage.
- Existing internal Actions event subscriptions do not enter the public Workflow catalog. Successful DeliveryAttempt, receipt and removal of pending delivery commit together. After actual error reporting, record delivery-error in a separate transaction without overwriting a successful receipt for that attempt. Failure observations may themselves be unavailable; count only persisted attempts. TTL is 30 days. Historical Runs without startedAt do not infer times. Read at most 500 candidates each time.
- No new statistics database, cross-domain dual writes or history reconstruction. Source contracts and actual read results are facts; every view distinguishes unknown, zero, uninitialized and capacity limits.

<a id="導覽"></a>

## Navigation

Repository root and Content default to documents at /content/documents. Content tabs are Files /content/files and Documents /content/documents in that order. Files manages uploads and revisions, allows selecting one to three PDF revisions for AI work item extraction and creating a new document only after review. Tab switching retains branch. See [Content specification](../../../../src/contexts/collaboration/repository/CONTEXT.md#從檔案衍生工項). Name shares a row with Star, Watch and Fork. Branch selector, branch and commit counts appear beneath name and above main navigation; existing uploaded Files are explicitly independent revisions and fixed evidence, unaffected by Branch switching. Branches /content/branches and Commits /content/commits preserve branch search. Pull requests /pulls is a main tab; Fork /fork is a resource header entry. Legacy /content/versions redirects to primary content. A new root repository shows one default main branch and zero commits; initial HEAD is null, and the first data commit creates a Root Commit and updates that branch. Operations requiring a real HEAD remain unavailable. Legacy containers without versioned documents retain existing first-commit/explicit initialization entry; no history backfill.

/insights redirects to /pulse; other sections remain /insights/$section. Version period uses weeks search (4, 12, default 52); Pulse uses days (7/30). Unknown sections return not-found. Organization repository People retains existing authorization. Check-in records are under automation at `/actions/activity`; legacy `/insights/activity` redirects there preserving session parameters.

<a id="驗收"></a>

## Acceptance

[Version domain tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/version-insights.test.ts) · [Source domain tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/domain/source-insights.test.ts) · [Source transaction acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/insights/source-insights.test.ts) · [Production UI acceptance (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/e2e/repository-versions.spec.ts). Verify actual commits, branches, Forks, mergers, standards documents, discussions, page views, blocking relationships, Runs and delivery failure/recovery. No rereading old scopes after revocation. Continue verifying existing main tabs, mobile layout, legacy URLs and Issue source entry.

After version governance expansion, Network shows every actual parent commit in the complete reachable DAG. Default-branch weekly statistics deduplicate reachable Commits, exclude multi-parent merges and compare root commits with empty snapshots. Reopening PRs preserves prior closure facts. Public Actions catalog includes Snapshot inventory; public Runs and internal subscription delivery remain separate sources, never mixing Runner billing or success rates.

Network supports selection along actual parent-child edges in both directions. Network and Forks do not depend on default-branch weekly metrics. Forks calculates UTC creation weeks for currently readable direct derivatives and search criteria; week selection filters only the list. All dates includes items outside chart range. Distribution does not represent historical totals or commit activity.

Shared time charts store comparison mode and single-series bar value-label preferences locally by chart type. Expanded navigator supports dragging or selecting first and last dates, zooming only that chart and its table. CSV exports visible series in current range, preserves positive/negative values and leaves unknowns blank. SVG and PNG export current plotting area. Traffic defaults to separate charts and can combine comparisons; fourteen-day total sums only observed views and separately reports observation days. Sources and content can switch to one UTC observation day and show deduplicated visitors per group; do not sum them as cross-day visitor counts. Forks list and tree share the same readable direct derivatives.

Pulse active Issues count the union of repository numbers created or closed during the period; active pull requests count the union of readable numbers created, closed or merged. Default-branch document additions, modifications and removals count changes per commit. Actions failed delivery duration counts time from delivery start to observed error only, not final job failure or billed time.

<a id="公開執行關係與參與統計"></a>

### Public execution, relationships and participation metrics

- Actions selects the last 7, 14 or 30 UTC days by queued date of Attempts in the loaded public list. Failure denominator includes only success and failure; cancellation share uses all eligible attempts; retry ratio deduplicates Runs with two or more attempts. Exclude incomplete timestamps from averages. Seven-day trigger totals and internal delivery are separate.
- Dependency health checks deduplicate Issue blocking edges with both endpoints readable; show blockers whose endpoints are not closed and cycles in the visible subgraph separately. Lack of read access does not imply deletion.
- Network and Forks support successive selection of readable upstream or direct derivatives, up to four levels without revisits. Each level compares reachable commit sets of both default branches, reporting common ancestors and two-way differences. Do not display divergence counts with no common history or failed reads.
- Community covers the latest 14 UTC days of discussions and comments, Issue creation and closure and readable PR creation and merge; deduplicate accounts across sources server-side. First participation is limited to visible retained records. Read up to 500 Issue events; disclose coverage limits beyond that.

<a id="已採用範圍與限制"></a>

## Adopted scope and limits

| Capability                                                                 | Design boundaries                                                                                                                                                                                                                       |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Branch lifecycle and protection policy                                     | Revalidate at commit using source branch HEAD, default pointer, name uniqueness, PR references and policies.                                                                                                                            |
| PR drafts, reviews, comments, reopening, fixed revision updates and merges | Locate reviews and diffs by fixed revisions; preserve source and destination revisions. Fast-forward reuses source commit; perform three-way merge on divergence per version model, never silently overwrite conflicts.                 |
| Tag, Fork, Topics, Properties, Template                                    | Fixed revision tags, named fast-forward synchronization and governed classifications; verify source eligibility and copyable content scope independently.                                                                               |
| Actions                                                                    | Public Snapshot inventory Workflow, activation/deactivation, triggering, cancellation, reruns and fixed artifacts; reuse [Actions contract](../../../../src/contexts/collaboration/repository/domain/actions/README.md), no arbitrary code execution. |

The above is adopted design scope; delivery status is confirmed by actual operations and current tests. Preserve independent File/Wiki version boundaries, data capacity, Fork topology and existing protocol limits under source contracts. Full Git Protocol, YAML, arbitrary Runners, Package Registry, Pages and code scanning are not required prerequisites. Releases, Checks/Commit Status and Repository Webhooks are explicitly excluded; LINE Webhook or internal Runs do not imply those capabilities exist.

<a id="公開契約與版本治理驗收"></a>

## Public contracts and version governance acceptance

Choose HTTP and RPC based on actual consumers. Preserve the same named Operation, source use case, input, output, identity and transaction for the same intent. REST resource paths do not imply GitHub API compatibility; local UUIDs and GitHub SHAs are not equivalent. Published entry points retain compatible behavior. See [API inventory](../../../../src/routes/api/README.md) and [Operation guide](../../../development/operations.md) for actual routes and operations.

On changes, verify source read permissions and revocation, version/branch races, protection policies, state after rejection, redelivery, actual Run/Attempt outcomes and visible artifacts. Assess production deployment, full browser regression and original inventory separately. Git retains historical architecture diagrams, candidate API inventories and test records.

Product semantics reference [GitHub REST](https://docs.github.com/en/rest). Adopting new capabilities requires a named need and source contract, not external API coverage as a goal.
