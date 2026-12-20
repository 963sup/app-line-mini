<a id="iam-開發導覽"></a>

# IAM Development Guide

## Find a decision

Invitation redemption and effective eligibility. Start with the [mandate and exclusions](CONTEXT.md), resolve [terms](language.md), then locate the [decision and invariant](model.md) and [operation and rejection case](ports.md). Check the [collection register](firestore-collections.json) for storage stewardship. Use the examples below to locate implementation and verification entry points.

<a id="路徑責任總覽"></a>

## Directory responsibility overview

Organization owns each versioned roster. IAM evaluates eligibility. The invitation use case coordinates redemption with the source that grants access.

<a id="diagram-overview"></a>

```mermaid
flowchart LR
    Account["Organization"] -->|Roster and version| Relationship["Relationship"]
    Relationship -->|Eligibility| Redeem["Redeem invitation"]
    Repository["Repository"] -->|Current source authorization| Redeem
    Redeem -->|Conditional write| Commit["Grant and record acceptance together"]
    Identity["Identity"] -->|Verified principal| Manage["Manage binding"]
    Group["Group Binding"] -->|Presence and capability window| Manage
    Repository -->|Resource generation and authority| Manage
```

[Current architecture · Domain module development baseline](../../../../docs/development/architecture.md#領域模組的開發基線)

[Account Model](model.md#帳戶種類聚合與身分) · [Relationship Rules](model.md#語意與所有權) · [Access and Invitations](model.md#邀請與核銷)

<a id="程式安置"></a>

## Code placement

- The [Identity Entry Point](../../../adapters/in/http/http-principal.server.ts) delivers a Principal only after verifying source and credentials. Login and registration distinguish personal accounts (`account`), LINE identities (`identity`), and public names (`username`) first.
- Check direct assignments and affiliations in [Relationship](domain/authorization/README.md) against the same [Account](../organization/domain/account/README.md) snapshot.
- Check group presence, resource generation and capability activation in [Group Binding](../../communication/channel/domain/group-binding/README.md).
- Profiles, follows, Gist, sponsorship, achievements, and reminders are managed by `profile`, `follow`, `gist`, `sponsors`, `achievement`, and `reminder`, respectively.
- To determine whether a resource is currently readable or manageable, resolve [current roles](model.md) and apply [Repository action rules](../../collaboration/domain/repository-access.policy.ts) to the same snapshot.
- For member or Owner eligibility changes, inspect constraints in [Relationship Membership](../domain/organization-membership.model.ts), then return to the roster owner to confirm writes.
- For invitations, inspect expiration in [Relationship Invitation](../domain/iam-invitation.model.ts) and recheck conditions through IAM redemption use cases. Actual access after acceptance is still determined by current eligibility.

<a id="公開入口"></a>

## Public Entry Points

[Public contracts](../contracts/iam-application.api.ts) · [Operations and verification](ports.md) · [Invitation Redemption, Expiration, and Revocation (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/access-invitations.test.ts).

[Account Deletion and Identity Cleanup Retries (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/resource-lifecycle.test.ts)

<a id="公開網址"></a>

## Public URLs

- Repository uses `/{username}/{slug}`; Organization Team uses `/{username}/teams/{slug}`. An owner first sets a Username, then sets the Slug in resource settings. Display names do not reserve names; existing ID-based paths remain usable.
- [Account](../application/organization-slug.command.ts) checks source permissions, generation, version, current and requested keys, and actor receipts in the same transaction. Archived Repositories are read-only; Team settings require organization management permission and Team entry eligibility.
- `accountSlugs` separately stores immutable name bindings, current names per generation, and success receipts. Transfers or recreation do not inherit the previous generation's name. Resolution requires real-time read eligibility for the Username and source, and returns no target when not found or unauthorized. See [Core Contracts](../../../core/README.md) and [Emulator Cases (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/account-slug.test.ts).

<a id="依驗收目標選模組"></a>

## Select modules by verification goal

The eleven modules group decisions by the fact that changes. A module can contain several independent aggregates. The [model](model.md) defines the transaction boundaries.

- [achievement](../../engagement/recognition/domain/achievement/README.md) — Check initial records on retry of achievement events.
- [follow](../../engagement/social/domain/follow/README.md) — Check relationship count after repeated follows.
- [gist](../../collaboration/gist/domain/publication/README.md) — Verify read scope for non-owners.
- [Account](../organization/domain/account/README.md) — Stable identity, independent governance roots and their teams.
- [Group binding](../../communication/channel/domain/group-binding/README.md) — Check old capability windows after unbinding.
- [identity](domain/identity/README.md) — Check repeated binding of the same external identity.
- [profile](../../engagement/social/domain/profile/README.md) — Verify visible fields according to reader eligibility.
- [reminder](../../communication/notification/domain/reminder/README.md) — Reevaluate reminders when source deadlines change.
- [sponsors](../../engagement/social/domain/sponsors/README.md) — Distinguish bookmarking from listing management eligibility.
- [username](../organization/domain/username/README.md) — Verify historical name ownership after renaming.
- [Relationship](domain/authorization/README.md) — Separate invitations, assignments, current membership and effective permissions.
  - [access-invitation](domain/invitation/decisions/README.md) — Check retry results for redeemed invitations.
  - [authorization](domain/authorization/access/README.md) — Recheck the same operation after role revocation.
  - [membership](../organization/domain/membership/README.md) — Distinguish delegation operations from roster writes.

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="責任邊界"></a>

### Responsibility boundary

[Charter](CONTEXT.md) · [Domain Map](../../domain-map.md)

<a id="領域模組"></a>

### Domain modules

See [Select Modules by Acceptance Objective](#依驗收目標選模組) for each module's code entry points and regression cases.

<a id="關係模型與來源責任"></a>

## Relationship Model and Source Responsibilities

Source IDs, versions, Team generations, and current eligibility must be verified again; pure models cannot commit transactions.

[Charter](CONTEXT.md) · [Ubiquitous Language](language.md) · [Domain model](model.md) · [Public contracts](ports.md) · [Pure Model Modules](domain/authorization/README.md) · [Architecture](#architecture) · [Acceptance Specification](#spec)

<a id="repository-權限決策"></a>

### Repository Permission Decisions

Implementation follows [resolveRepositoryRole](../domain/iam-authorization-permission.policy.ts), [effectiveRepositoryPermission](../../collaboration/contracts/repository-permission.schema.ts), [Owner namespace](../domain/organization-ownership-access-owner.policy.ts), and [Membership](../domain/organization-membership.model.ts). The branches below describe pure model decision semantics, not new I/O or transaction ordering. Personal Owner management eligibility is independent; organization-derived authorization must use an organization snapshot matching the target ID. Team authorization checks effective membership and incarnation; valid ancestors only grant repository roles, not ancestor membership.

<a id="architecture-case-scoped-permission"></a>

- Current effective members contribute organization-sourced roles only when the target is an organization and the Account snapshot ID matches; direct Owner, base roles, and valid Team generations are evaluated separately.
- Personal Owner and independent direct roles do not depend on the organization snapshot. Take the highest role from valid sources, deciding full read access and operation eligibility separately; archival restricts mutations.
- Public summaries and named summaries are decided separately and are not upgraded to full read access. At commit, the source use case still rechecks eligibility, version, and state.

Owner namespace access and individual resource permissions must be evaluated independently. [Rules and Regression Cases](#spec); [Production Source Transactions](../../collaboration/repository/ports.md).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="owner-namespace-與跨來源快照"></a>

### Owner Namespace and Cross-source Snapshots

These are pure decisions of [evaluateResourceOwnerAccess](../domain/organization-ownership-access-owner.policy.ts), not Repository role authorization: even if a namespace cannot be entered, independent direct roles of a source repository may remain effective; determine them separately under [Permission Decisions](#architecture-case-scoped-permission).

- Self: `canManage: true`, `ownerVersion: null`.
- Non-self: Only effective members of the matching organization snapshot can enter; only direct Owner can manage, with the source version attached. Otherwise reject (`undefined`).

<a id="驗收入口"></a>

### Verification Entry Points

- [Cross-organization Snapshots, Summaries, Team Generations, and Hierarchy (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/relationship/can-read-repository.test.ts)
- [Self Reads (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/src/contexts/iam/tests/domain/relationship/can-read-account.test.ts)
- [Access Revocation](domain/authorization/access/README.md#spec-對照案例), [Membership and Concurrency](../organization/domain/membership/README.md#spec-對照案例), [Invitations and Retries](domain/invitation/decisions/README.md#spec-對照案例)
- Joint commits, rereads after rejection, and retries for source commands are verified by [IAM](ports.md) and [Repository](../../collaboration/repository/ports.md).

<a id="spec-驗收案例"></a>

<a id="驗收案例"></a>

### Verification cases

Current roster and generation → Determine effective roles; Resources and direct assignments → Determine effective roles; Team authorization → Determine effective roles; Determine effective roles → Determine eligibility for the current operation.

[Delivery stages](CONTEXT.md) · [Operations and eligibility](ports.md) · [Decision criteria](model.md) · [Responsibility boundary](#architecture)

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

Remove A's direct membership → Recompute using current roster; Recompute using current roster (valid enterprise-team links remain) → Check organization membership; Recompute using current roster (also inspect direct assignment) → Check direct Owner; Check organization membership -. Must not infer .-> Check direct Owner.

[Charter](CONTEXT.md) · [Owner Decision](../domain/organization-ownership.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/team-membership.test.ts)

Same actor, direct read access only to R1 → Can read private R1; Same actor, direct read access only to R1 → Reject private R2; Can read private R1 (remove only authorization source) → Recompute R1 eligibility, without retaining the prior allowance.

[Charter](CONTEXT.md) · [permission.ts](../domain/iam-authorization-permission.policy.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/repository-named-access.test.ts)

<a id="施工順序"></a>

## Implementation sequence

Reevaluate effective roles after roster changes.

<a id="待核對"></a>

## Pending verification

- [ ] Reevaluate effective roles after roster changes, including operation and test paths.

**Current · iam** — Use this charter for current behavior. Target membership does not activate a second writer. [Target and transfer conditions](../../responsibility-transfer.md) · [L2 review](../AGENTS.md)
