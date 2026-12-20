<a id="repository--traffic--流量觀測--readme"></a>

# repository / traffic · Traffic observations · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [observe-visit.ts](../../../application/repository-observe-visit.command.ts), [ports/out/insights/read-insights.ts](../../../application/repository-read-insights.out-port.ts), [queries/insights/read-insights.ts](../../../application/repository-read-insights.query.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Same UTC day, same visitor (visit IDs A and B) → Two visits, one visitor; no deduplication across days; Same UTC day, same visitor (replay identical ID and content) → Do not increment count; Same UTC day, same visitor (reuse ID with different visitor) → conflict.

[Responsibility boundary](#architecture) · [traffic.ts](../../../domain/repository-insights-traffic.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/insights/source-insights.test.ts)

Domain deduplicates by observation ID, limits daily volume, and defines retention window. [Query projection](../../../application/repository-traffic.query.ts) combines Community and Traffic over the same day sequence. Only Traffic queries passing management eligibility calculate source and segment details. [Count and missing-day verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/application/repository/traffic.test.ts)
