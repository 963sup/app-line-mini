<a id="iam--gist--個人資源庫--readme"></a>

# Gist / gist · Personal resource library · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-gists.ts](../../../application/gist-manage-gists.command.ts), [gist-library.ts](../../../application/gist-library.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Author makes public Gist private (author rereads) → Still visible; Author makes public Gist private (previous reader rereads) → Omit the item; Author makes public Gist private (edit using previous version) → Reject overwrite.

[Responsibility boundary](#architecture) · [gist.ts](../../../domain/gist-publication-gist.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/account-gists-sponsors.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Check the read scope for non-owners, including operation and test paths.
