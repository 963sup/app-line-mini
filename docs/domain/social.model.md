# 公開資料與社交關係 · 領域模型

負責個人公開資料、狀態、追蹤方向與贊助頁。帳戶存在性由 Organization 判定。

[模組清冊](README.md) · [領域模型](social.model.md) · [不變量](social.invariants.md) · [集合歸屬](../../src/contexts/collections.json) · [驗證依據](../oracles/README.md)

<a id="scope"></a>

## 責任與邊界

Profile 呈現、狀態期限、Follow 方向、贊助頁刊登與收藏。登入主體由 IAM 確認，帳戶存在性由 Organization 維護。

<a id="language"></a>

## 業務用語

Profile、Follow、Sponsor Page、Bookmark

<a id="model"></a>

## 模型與生命週期

禁止自我追蹤。收藏採集合語意，上限 100，新增時重驗刊登，撤下後仍可移除。贊助頁是個人或組織的外部連結。

驗證情境包括相同要求重送、逾期狀態、他人隱私、失去組織管理權及收藏滿額。

<a id="domain-follow-cases"></a>

## Follow domain contract

- Following is a directed User-to-User relationship identified by stable `followerId` and `followedId`. Reject self-following; permit at most one effective relationship per direction. Account use cases handle following and unfollowing, maintaining uniqueness under replay and concurrent writes.

The same directed relationship (Following) → Page owner is followerId; the same directed relationship (Followers) → Page owner is followedId; page owner is followerId → Filter lists and counts by current visibility and authorization; page owner is followedId → Filter lists and counts by current visibility and authorization.

- Obtain the follower from trusted identity when writing.

Following lists use Account public summaries, limited to platform User ID, display name, and user-provided Bio, company, location, and avatar URL. Reader eligibility follows the [IAM summary policy](iam.model.md#scope-4).

Direct references: [set-follow.ts](../../src/contexts/engagement/application/social-set-follow.command.ts).

- [ ] Verify relationship counts after repeated follows, including operation and test paths.

<a id="domain-profile-cases"></a>

## Social / profile · Personal profile

#### Responsibility boundary

- [ ] Verify visible fields based on reader eligibility, including operation and test paths.

<a id="domain-sponsors-cases"></a>

## Social / sponsors · Sponsor listings and bookmarks

Direct references: [manage-sponsors.ts](../../src/contexts/engagement/application/social-manage-sponsors.command.ts), [sponsor-pages.ts](../../src/contexts/engagement/ports/outbound/social-sponsor-pages.out-port.ts).

- [ ] Distinguish bookmarking from listing management eligibility, including operation and test paths.
