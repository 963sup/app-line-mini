<a id="洞察pulse領域契約"></a>

# Insights (Pulse) domain contract

[Current architecture · Domain module development baseline](../../../../../../docs/development/architecture.md#領域模組的開發基線)

- Insights is a read-only Repository activity summary. Pulse summarizes Issue closure activity. [GitHub Pulse](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/using-pulse-to-view-a-summary-of-repository-activity)
- Query by stable Repository ID and validated time interval. Each metric must explicitly define counted events, time fields, and interval boundaries.
- Source resources maintain their own activity facts. Insights aggregates from source data and restricts data used in summaries, counts, and details according to IAM authorization.
- Verification covers interval boundaries, isolation across Repositories, and statistics after revocation.
- Querying Insights must not modify source resources.

- Reader → Pulse: Submit Repository identity and UTC interval
- Pulse → Source: Verify full read access
- When applicable: Authorized
  - Pulse → Source: Retrieve interval events in same read transaction
  - Pulse → Pulse: Filter check-ins/checkouts by original Owner affiliation and current membership before naming participants
  - Pulse → Reader: Summary within authorized scope

[Source query](../../../application/repository-read-pulse.query.ts) · [Corresponding verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/pulse/read-pulse.test.ts)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

[Domain](../../../domain/repository-insights-pulse.model.ts) defines UTC statistics intervals. [Application Query](../../../application/repository-read-pulse.query.ts) checks read access first, filters all source events with same interval, then derives participants, Issue counts, and closure details. Persistence queries only events in specified range.

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

[Operations and eligibility](../../ports.md) · [Model](../../model.md)

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Four closure events for same Issue, window includes from and excludes until (one millisecond before from, until) → Exclude; Four closure events for same Issue, window includes from and excludes until (from, one millisecond before until) → Count two events, one Issue after deduplication.

[Charter: scope and delivery stage](../../CONTEXT.md) · [Responsibility boundary](#architecture) · [pulse.ts](../../../domain/repository-insights-pulse.model.ts)

[Time window and revocation counterexamples (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/application/repository/pulse.test.ts) cover source returning one extra event on each side.
