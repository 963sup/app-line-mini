<a id="iam--sponsors--贊助刊登與收藏--readme"></a>

# Social / sponsors · Sponsor listings and bookmarks · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [manage-sponsors.ts](../../../application/social-manage-sponsors.command.ts), [sponsor-pages.ts](../../../application/social-sponsor-pages.out-port.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

A bookmarks B organization's published page (check edit eligibility) → Bookmark grants no editing rights; A bookmarks B organization's published page (reread after delisting) → Directory and visible bookmarks omit the page; Directory and visible bookmarks omit the page (A removes bookmark) → Invalid bookmark can still be removed.

[Responsibility boundary](#architecture) · [sponsor-page.ts](../../../domain/social-sponsors-sponsor-page.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/account-gists-sponsors.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Distinguish bookmarking from listing management eligibility, including operation and test paths.
