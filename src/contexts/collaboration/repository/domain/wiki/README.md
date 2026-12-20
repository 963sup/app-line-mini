<a id="repository--wiki--wiki-版次--readme"></a>

# repository / wiki · Wiki revisions · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [read-wiki.ts](../../../application/repository-read-wiki.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Same path updated from v1 to v2 (specify v1) → Retrieve v1 subject to read access; Same path updated from v1 to v2 (no revision specified) → Retrieve current v2 subject to read access; Same path updated from v1 to v2 (after archival) → History remains readable subject to access; reject new writes.

[Responsibility boundary](#architecture) · [read-wiki.ts](../../../application/repository-read-wiki.query.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/repository/tests/integration/wiki/revise-wiki.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Recheck previous revision after updating a page, including operation and test paths.
