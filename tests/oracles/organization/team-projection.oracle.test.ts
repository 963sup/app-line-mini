/*
# Team projections

## Purpose

Keep team visibility scoped to the requesting account without changing its stored roster.

## Scope

Local team and enterprise-link disclosure, plus compatible reads of legacy hierarchy edges.

## Laws

### ORG-TEAM-03

Disclose only to current account members. A correctly scoped team or enterprise link requires visibility, team membership or direct account ownership.

### ORG-TEAM-04

Read-time compatibility preserves roster facts and keeps parent edges only between two visible teams of the requested account.

## Authority

[Organization model](../../../src/contexts/governance/organization/model.md).

## Invariants

A stale owner and a foreign link confer no access. An invalid parent edge confers no visibility.

## State Transitions

Compare the same directory before and after owner and membership revocation. Detach invalid parents without changing stored rows.

## Edge Cases

Absent account, absent lists, mismatched grants, hidden parent or child, missing parent.

## Counterexamples

Revealing a revoked directory or preserving a missing parent fails calibration.

## Known Limitations

These observations do not verify a particular repository operation or durable write.

## Unresolved Design Decisions

No migration of legacy records is assumed.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  compatibleTeams,
  disclosedTeams,
} from '../../../src/contexts/governance/organization/domain/account/team.ts'
import type { Team } from '../../../src/contexts/governance/organization/domain/account/team.ts'

const disclosure = 'ORG-TEAM-03'
const compatibility = 'ORG-TEAM-04'
const id = 'organization:a'
const member = { id, members: ['u'], directOwners: [] }
const local = {
  id: id + '/one',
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
    authority: 'src/contexts/governance/organization/model.md',
    limits: 'Team list, not repository grants.',
  },
  owns: ['src/contexts/governance/organization/domain/account/team.ts#disclosedTeams'],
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
const projections: Array<[string, Array<Team>, Array<Team>]> = [
  ['missing parent', [attached], [next]],
  ['no rows', [], []],
  ['valid edge', [local, attached], [local, attached]],
  ['foreign parent', [foreign, attached], [foreign, next]],
  [
    'foreign child',
    [local, { ...attached, ownerAccountId: foreign.ownerAccountId }],
    [local, { ...next, ownerAccountId: foreign.ownerAccountId }],
  ],
  ['hidden child', [local, { ...mine, parentTeamId: local.id }], [local, mine]],
  ['hidden parent', [hidden, { ...next, parentTeamId: hidden.id }], [hidden, next]],
  [
    'implicit secret',
    [{ ...local, visible: undefined }, attached],
    [{ ...local, visible: undefined }, next],
  ],
]
oracleProperty<(typeof projections)[number], unknown>({
  id: compatibility,
  law: {
    statement:
      'Read-time compatibility preserves roster facts and keeps parent edges only between two visible teams of the requested account.',
    authority: 'src/contexts/governance/organization/model.md',
    limits: 'Read projection. No versioned mutation.',
  },
  owns: ['src/contexts/governance/organization/domain/account/team.ts#compatibleTeams'],
  histories: projections,
  label: ([name]) => name,
  model: ([, teams, expected]) => [
    expected,
    teams,
    expected.map((row, index) => row.parentTeamId === teams[index].parentTeamId),
  ],
  driver([, teams], observe) {
    const snapshot = structuredClone(teams)
    let result: unknown
    try {
      const rows = compatibleTeams(id, snapshot)
      result = [rows, snapshot, rows.map((row, index) => row === snapshot[index])]
    } catch {
      result = 'unexpected exception'
    }
    observe('projected', result)
  },
  check: (_, trace, expected) =>
    differs('projected', compatibility, trace, [{ checkpoint: 'projected', value: expected }]) ??
    pass,
  calibrations: [
    {
      name: 'missing parent still present',
      law: compatibility,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'projected', value: [[attached], [attached], [false]] }],
    },
  ],
})
