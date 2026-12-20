<a id="iam--username--公開名稱--readme"></a>

# Organization / username · Public names · README

[Charter](../../CONTEXT.md) · [Domain model](../../model.md) · [Operations and verification](../../ports.md)

<a id="architecture"></a>

<a id="架構與責任"></a>

## Architecture and responsibilities

<a id="追查呼叫端"></a>

### Trace callers

Direct references: [register-line-chat.ts](../../../application/iam-register-line-chat.command.ts), [change-username.ts](../../../application/organization-change-username.command.ts), [slug.ts](../../../application/organization-slug.command.ts).

<a id="spec"></a>

<a id="驗收規格"></a>

## Verification specification

<a id="驗收案例"></a>

### Verification cases

<a id="spec-對照案例"></a>

<a id="對照案例"></a>

### Comparison cases

A changes name; old name reserved for A (resolve via new or old name) → Recheck target read access under current eligibility; A changes name; old name reserved for A (claim reserved name) → Reject; A changes name; old name reserved for A (reclaim old name) → Determine according to current eligibility; A changes name; old name reserved for A (delete account) → Reserved name remains unreleased.

[Responsibility boundary](#architecture) · [username.ts](../../../domain/organization-username.model.ts) · [Related tests (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/account-username.test.ts)

<a id="spec-網址與可見性"></a>

<a id="網址與可見性"></a>

### URLs and visibility

| Resource                        | Canonical URL                                              | Name scope                                           |
| ------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------- |
| User, Organization              | `/:username`                                               | Shared platform root names                           |
| Enterprise                      | `/enterprises/:enterprise`                                 | Enterprise collection                                |
| Enterprise Team                 | `/enterprises/:enterprise/teams/:slug`                     | Owning enterprise                                    |
| Organization Team               | `/orgs/:username/teams/:slug`                              | Owning organization, retain `/:username/teams/:slug` |
| Repository                      | `/:username/:name`                                         | Owning person or organization                        |
| Organization Project            | `/orgs/:username/projects/:number`                         | Organization-local number, resolved after sign-in    |
| Issue, Discussion, Pull Request | [Repository subresources](../../../../../app/pages/README.md) | Repository-local type and number                     |

- Requested name → Do current name and request key point to same valid target?; Do current name and request key point to same valid target? (No) → Do not disclose; Do current name and request key point to same valid target? (Yes) → Read purpose.
- Read purpose (enterprise, organization, or Repository summary) → Target Public?; Target Public? (Yes) → Name only; Target Public? (No) → Do not disclose.
- Read purpose (business data) → Signed in and source authorized?; Signed in and source authorized? (Yes) → Stable ID route; Signed in and source authorized? (No) → Do not disclose.

- **MUST** Recheck Owner, collection, and current generation for subresources. Public Repositories can be shared independently of private organizations; responses omit Owner rosters. User profiles retain sign-in restrictions. Public parents do not override children's own visibility settings.
- **MUST** Recheck management eligibility, version, and generation on name writes. Retain old names; replay does not roll back current names. After account deletion, Repository transfer, or Team recreation, original bindings must not grant access to new targets.
- Compatibility migration retains IDs, current names, historical keys, and receipts. Repository URL names use Account Slug; display names use Repository `name`, which may retain Chinese characters. Existing unnamed resources retain ID URLs and Owners can fill names in general settings. Display name changes do not rewrite shared URLs.

[Name verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/integration/account-slug.test.ts) · [Browser verification (archived)](https://github.com/963sup/app-line-mini/blob/368f21330423fd370741cde43e1a4a2e68f788e6/tests/browser/profile.spec.ts)

<a id="施工順序"></a>

## Implementation sequence

<a id="待核對"></a>

## Pending verification

- [ ] Check historical name ownership after renaming, including operation and test paths.
