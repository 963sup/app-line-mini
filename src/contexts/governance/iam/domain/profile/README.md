<a id="iam--profile--個人資料--readme"></a>

# iam / profile · Personal profile · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任邊界"></a>

### Responsibility boundary

Personal profile (business ownership) → account charter; Personal profile (cross-domain relationships) → Domain Map; Personal profile → Operations and verification; Operations and verification → Personal profile source use case; Personal profile source use case → Verify domain model rules.

[Charter](../../CONTEXT.md) · [Domain Map](../../../../domain-map.md) · [Operations and verification](../../ports.md) · [Domain model](../../model.md)

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Is the Profile summary reader signed in? (No) → Do not provide private account or public Profile summaries; Is the Profile summary reader signed in? (Yes) → Reading own profile?; Reading own profile? (Yes) → Can read private account summary; Reading own profile? (No) → Can read only public Profile summary; Public container → Follow its source contract separately.

[Responsibility boundary](#architecture) · [access-account.ts](../../../organization/domain/account/access-account.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/application/profile/read-public-profile.test.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify visible fields based on reader eligibility, including operation and test paths.
