/*
# 資源目錄的帳戶範圍

## Purpose

分頁和搜尋都要依當前帳戶範圍選取來源。

```ts
directoryOwners(subject, selection, members) // → only the explicitly selected owner when a scope is specified
directoryOwners(subject, undefined, members) // → personal and current organization owners only
```

## Scope

個人、組織成員來源、指定擁有者。只檢查專案來源範圍。

## Laws

### ORG-DIR-02

未指定範圍時只選本人及現有組織來源。企業與團隊身分不能擴大範圍。指定範圍時，只把指定擁有者傳給來源查權。

## Authority

[Organization 帳戶範圍](../../../docs/domain/organization.model.md#domain-account-cases)

## Invariants

目錄選取不授予資源權限，查閱仍由專案來源判定。

## State Transitions

加入組織、撤銷資格、限定擁有者及移除限定範圍。

## Edge Cases

多重成員來源、企業成員、團隊路徑及空名冊。

## Counterexamples

指定來源後仍查詢其他組織。

## Known Limitations

只觀察查詢交付的範圍，不證明下游實際權限及分頁完整性。

## Unresolved Design Decisions

此範圍無待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { listDirectoryPage } from '../../../src/contexts/governance/application/iam-list-directory-page.query.ts'
import { searchResourceDirectory } from '../../../src/contexts/governance/application/organization-search-directory.query.ts'
import { directoryOwners } from '../../../src/contexts/governance/domain/organization-account-directory-owners.policy.ts'

const id = 'ORG-DIR-02'
const org = 'organization:alpha'
const histories = [
  { name: 'selected', membership: [org], selection: 'chosen', accounts: [], owners: ['chosen'] },
  {
    name: 'joined',
    membership: ['enterprise:beta', org, org + '/team'],
    selection: undefined,
    accounts: [org],
    owners: [org, 'viewer'],
  },
  {
    name: 'revoked',
    membership: ['enterprise:beta'],
    selection: undefined,
    accounts: [],
    owners: ['viewer'],
  },
  { name: 'personal', membership: [], selection: undefined, accounts: [], owners: ['viewer'] },
  {
    name: 'multiple',
    membership: [org, 'organization:b'],
    selection: undefined,
    accounts: [org, 'organization:b'],
    owners: [org, 'organization:b', 'viewer'],
  },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement: '分頁和搜尋使用同一帳戶範圍，選取或撤權不會擴大來源。',
    authority: 'Organization Account',
    limits: '資源存取仍由各來源決定。',
  },
  owns: [
    'src/contexts/governance/domain/organization-account-directory-owners.policy.ts#directoryOwners',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.accounts, h.owners, h.owners, h.owners],
  async driver(h, observe) {
    const query = { subject: 'viewer', ownerId: h.selection }
    const members = h.membership.map((key) => ({ id: key, name: 'A' }))
    const memberships = () => Promise.resolve(members)
    const directlyGrantedRepositories = () => Promise.resolve([])
    const scanned: Array<string> = []
    const searched: Array<string> = []
    try {
      const selected = directoryOwners(query.subject, h.selection, members)
      await searchResourceDirectory(
        { ...query, term: 'A' },
        {
          memberships,
          directlyGrantedRepositories,
          profiles: () => Promise.resolve([]),
          repositories: () => Promise.resolve([]),
          projects(owner) {
            searched.push(owner)
            return Promise.resolve([])
          },
        },
      )
      await listDirectoryPage(
        { ...query, kind: 'project' },
        {
          memberships,
          directlyGrantedRepositories,
          async *scan({ owner }) {
            scanned.push(owner)
            yield await Promise.resolve({ rows: [], cursor: {}, contentReads: 0, more: false })
          },
          onUnavailable() {
            scanned.push('unavailable')
          },
        },
      )
      observe('scope', [
        selected.organizations.map((row) => row.id),
        [...selected.owners].sort(),
        searched.sort(),
        scanned.sort(),
      ])
    } catch {
      observe('scope', 'unexpected failure')
    }
  },
  check: (_, trace, expected) =>
    differs('scope', id, trace, [{ checkpoint: 'scope', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'selected owner leaks another source',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [
        { checkpoint: 'scope', value: [[], ['chosen'], ['chosen', org], ['chosen']] },
      ],
    },
  ],
})
