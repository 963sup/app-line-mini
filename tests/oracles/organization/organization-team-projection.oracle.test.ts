/*
# Team projections

## Purpose

Keep team visibility scoped to the requesting account without changing its stored roster.

```ts
validTeamRoster(scope, invalidHierarchy) // → invalid roster
disclosedTeams('u', snapshot) // → no disclosure to former account members
```

## Scope

Local team and enterprise-link disclosure, plus canonical roster validation.

## Laws

### ORG-TEAM-03

Disclose only to current account members. A correctly scoped team or enterprise link requires visibility, team membership or direct account ownership.

### ORG-TEAM-04

Reject invalid team identity, hierarchy and enterprise settings without changing the roster.

## Authority

[Organization model](../../../docs/domain/organization.model.md#model).

## Invariants

A stale owner and a foreign link confer no access. An invalid parent edge confers no visibility.

## State Transitions

Compare the same directory before and after owner and membership revocation. Reject invalid parents without changing stored rows.

## Edge Cases

Absent account, absent lists, mismatched grants, hidden parent or child, missing parent.

## Counterexamples

Revealing a revoked directory or preserving a missing parent fails calibration.

## Known Limitations

These observations do not verify a particular repository operation or durable write.

## Unresolved Design Decisions

None.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { validTeamRoster } from '../../../src/contexts/governance/domain/organization-account-team-roster.specification.ts'
import { disclosedTeams } from '../../../src/contexts/governance/domain/organization-account-team-disclosure.policy.ts'
import type { Team } from '../../../src/contexts/governance/domain/organization-account-team.entity.ts'

const disclosure = 'ORG-TEAM-03'
const rosterLaw = 'ORG-TEAM-04'
const id = 'organization:a'
const member = { id, members: ['u'], directOwners: [] }
const local = {
  id: id + '/one',
  incarnation: 'gen',
  ownerAccountId: id,
  name: 'One',
  members: ['other'],
  visible: true,
}
const mine = { ...local, id: id + '/two', members: ['u'], visible: false }
const hidden = { ...local, id: id + '/three', visible: false }
const foreign = { ...local, ownerAccountId: 'organization:b' }
const link = {
  ...local,
  id: 'enterprise:e/l',
  ownerAccountId: 'enterprise:e',
  grantScope: id,
  incarnation: 'v',
}
const joined = { ...link, id: 'enterprise:e/m', members: ['u'], visible: false }
const privateLink = { ...link, id: 'enterprise:e/n', visible: false }
const directory = {
  ...member,
  teams: [local, mine, hidden, { ...foreign, id: 'organization:b/one' }],
  repositoryLinks: [
    link,
    joined,
    privateLink,
    { ...link, id: 'enterprise:e/x', grantScope: 'organization:b' },
  ],
}
const owner = { ...directory, directOwners: ['u'] }
const revoked = { ...owner, members: ['other'] }
const views: Array<[string, Parameters<typeof disclosedTeams<Team>>[1], Array<Team>]> = [
  ['revoked', revoked, []],
  ['no account', undefined, []],
  ['no teams', member, []],
  ['local only', { ...member, teams: [local, hidden] }, [local]],
  ['links only', { ...member, repositoryLinks: [joined, privateLink] }, [joined]],
  ['direct owner', owner, [link, joined, privateLink, local, mine, hidden]],
  ['ownership revoked', directory, [link, joined, local, mine]],
]
oracleProperty<(typeof views)[number], unknown>({
  id: disclosure,
  law: {
    statement:
      'Disclose only to current account members. A correctly scoped team or enterprise link requires visibility, team membership or direct account ownership.',
    authority: 'docs/domain/organization.model.md#model',
    limits: 'Team list, not repository grants.',
  },
  owns: [
    'src/contexts/governance/domain/organization-account-team-disclosure.policy.ts#disclosedTeams',
  ],
  histories: views,
  label: ([name]) => name,
  model: ([, account, expected]) => [expected, account],
  driver([, account], observe) {
    const snapshot = structuredClone(account)
    let result: unknown
    try {
      result = disclosedTeams('u', snapshot)
    } catch {
      result = 'unexpected exception'
    }
    observe('visible', [result, snapshot])
  },
  check: (_, trace, expected) =>
    differs('visible', disclosure, trace, [{ checkpoint: 'visible', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'revoked owner sees teams',
      law: disclosure,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'visible', value: [[hidden], revoked] }],
    },
  ],
})

const next = { ...local, id: id + '/other' }
const attached = { ...next, parentTeamId: local.id }
const ent = 'enterprise:e'
const projections: Array<[string, Array<Team>, boolean, string?]> = [
  ['missing parent', [attached], false],
  ['no rows', [], true],
  ['valid edge', [local, attached], true],
  ['foreign owner', [foreign], false],
  ['foreign id', [{ ...local, id: 'x' }], false],
  ['missing generation', [{ ...local, incarnation: '' }], false],
  ['duplicate id', [local, local], false],
  ['empty parent', [{ ...next, parentTeamId: '' }], false],
  ['hidden child', [local, { ...mine, parentTeamId: local.id }], false],
  ['hidden parent', [hidden, { ...next, parentTeamId: hidden.id }], false],
  ['cycle', [{ ...local, parentTeamId: next.id }, attached], false],
  ['enterprise', [link], true, ent],
  ['private enterprise', [privateLink], false, ent],
  ['enterprise hierarchy', [link, { ...joined, visible: true, parentTeamId: link.id }], false, ent],
  [
    'enterprise request',
    [{ ...link, pendingParent: { by: 'u', fromChild: true, parent: 'p', version: 1 } }],
    false,
    ent,
  ],
  ['enterprise maintainer', [{ ...link, maintainers: [] }], false, ent],
]
oracleProperty<(typeof projections)[number], unknown>({
  id: rosterLaw,
  law: {
    statement:
      'Reject invalid team identity, hierarchy and enterprise settings without changing the roster.',
    authority: 'docs/domain/organization.model.md#model',
    limits: 'Read projection. No versioned mutation.',
  },
  owns: [
    'src/contexts/governance/domain/organization-account-team-roster.specification.ts#validTeamRoster',
  ],
  histories: projections,
  label: ([name]) => name,
  model: ([, teams, expected]) => [expected, teams],
  driver([, teams, , scope = id], observe) {
    const snapshot = structuredClone(teams)
    observe('projected', [validTeamRoster(scope, snapshot), snapshot])
  },
  check: (_, trace, expected) =>
    differs('projected', rosterLaw, trace, [{ checkpoint: 'projected', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'missing parent still present',
      law: rosterLaw,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'projected', value: [true, [attached]] }],
    },
  ],
})
