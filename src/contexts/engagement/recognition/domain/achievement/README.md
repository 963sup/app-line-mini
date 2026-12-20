<a id="iam--achievement--首次成就--readme"></a>

# Recognition / achievement · First achievement · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [evaluate-issue-achievement.ts](../../../application/recognition-evaluate-issue-achievement.command.ts). See [issue-achievement.test.ts (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/issue-achievement.test.ts) for replay and concurrency cases.

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Issue closure (duplicate) → No achievement granted; Issue closure (completed) → First achievement already recorded?; First achievement already recorded? (No; t=10) → Grant the first achievement and record date 10; First achievement already recorded? (Yes; replay or another Issue completed at t=20) → Preserve the first achievement and original date.

[Responsibility boundary](#architecture) · [issue-achievement.ts](../../../domain/recognition-achievement-issue-achievement.model.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify the first achievement record on achievement event redelivery, including operation and test paths.
