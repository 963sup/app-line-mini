<a id="follow追蹤領域契約"></a>

# Follow domain contract

[Current architecture · Domain module development baseline](../../../../../../docs/development/architecture.md#領域模組的開發基線)

- Following is a directed User-to-User relationship identified by stable `followerId` and `followedId`. Reject self-following; permit at most one effective relationship per direction. Account use cases handle following and unfollowing, maintaining uniqueness under replay and concurrent writes.

The same directed relationship (Following) → Page owner is followerId; the same directed relationship (Followers) → Page owner is followedId; page owner is followerId → Filter lists and counts by current visibility and authorization; page owner is followedId → Filter lists and counts by current visibility and authorization.

- Obtain the follower from trusted identity when writing.

Following lists use Account public summaries, limited to platform User ID, display name, and user-provided Bio, company, location, and avatar URL. Reader eligibility follows the [IAM summary policy](../../../../governance/iam/CONTEXT.md#資源操作能力).

[GitHub Following People](https://docs.github.com/en/get-started/exploring-projects-on-github/following-people)

[Corresponding verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/integration/follow/set-follow.test.ts)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [set-follow.ts](../../../application/social-set-follow.command.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

[Operations and eligibility](../../../../governance/iam/ports.md) · [Model](../../../../governance/iam/model.md)

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

- A follows target B → Target is the actor?; Target is the actor? (Yes) → invalid, do not call the write Port; Target is the actor? (No) → Read access to target?
- Read access to target? (No) → forbidden, do not call the write Port; Read access to target? (Yes, including same-direction replay) → Keep only one A → B relationship; keep one A → B relationship (A unfollows B) → B → A relationship remains unchanged.

[Charter: scope and delivery stage](../../../../governance/iam/CONTEXT.md) · [Responsibility boundary](#architecture) · [set-follow.ts](../../../application/social-set-follow.command.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Verify relationship counts after repeated follows, including operation and test paths.
