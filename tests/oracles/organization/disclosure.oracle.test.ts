/*
# Organization membership disclosure

## Purpose

Protect private membership and prevent delegated publication.

## Scope

Direct roster, team disclosure and versioned visibility choices.

## Laws

### ORG-DISCLOSE-01

Only a current member can change their own organization disclosure at the observed revision. Removal clears disclosure. Readers see only their authorized roster.

## Authority

[Organization membership](../../../src/contexts/governance/organization/model.md).

## Invariants

Public markers never extend the direct roster. A maintainer may see a team without assigning roles.

## State Transitions

Publishing and hiding replace the disclosure set. Removal prunes it in the same roster change. Denied and stale choices return no patch.

## Edge Cases

Expired assignments, foreign teams, no disclosure choice, enterprise accounts and exhausted revisions.

## Counterexamples

An owner publishes a different member.

## Known Limitations

This table checks policy snapshots. Runtime authentication and Firestore commits are separate obligations.

## Unresolved Design Decisions

No repair of historical team records is assumed.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  changeDisclosure,
  disclosedRoster,
  retainedPublicMembers,
} from '../../../src/contexts/governance/organization/domain/membership/disclosure.ts'

const id = 'ORG-DISCLOSE-01'
const account = 'organization:a'
const team = {
  id: 't',
  name: 'Team',
  ownerAccountId: account,
  members: ['m', 'u', 'past'],
  maintainers: ['m', 'past', 'n'],
}
const foreign = { ...team, id: 'x', ownerAccountId: 'organization:b' }
const simple = {
  kind: 'Organization' as const,
  id: account,
  members: ['o', 'm', 'u', 'n'],
  directOwners: ['o'],
  version: 4,
}
const org = { ...simple, publicMembers: ['u', 'past'], teams: [foreign, team] }
const enterprise = {
  ...org,
  kind: 'Enterprise' as const,
  id: 'enterprise:a',
  teams: [{ ...team, ownerAccountId: 'enterprise:a' }],
}
const publish = { expectedVersion: 4, userId: 'm', visible: true }
const forbidden = { status: 'forbidden' }
const conflict = { status: 'conflict' }
const ok = { status: 'ok', version: 4, teams: [] }
const teamRead = { ...ok, members: ['m', 'u'] }
const readOnly = { ...ok, readOnly: true }
const histories: Array<
  { name: string; expected: unknown } & (
    | { write: Parameters<typeof changeDisclosure> }
    | { prune: Parameters<typeof retainedPublicMembers> }
    | { read: Parameters<typeof disclosedRoster> }
  )
> = [
  { name: 'foreign choice', write: ['o', org, publish], expected: forbidden },
  {
    name: 'no longer a member',
    write: ['past', org, { ...publish, userId: 'past' }],
    expected: forbidden,
  },
  { name: 'enterprise choice', write: ['m', enterprise, publish], expected: forbidden },
  {
    name: 'stale revision',
    write: ['m', org, { ...publish, expectedVersion: 3 }],
    expected: conflict,
  },
  {
    name: 'future revision',
    write: ['m', org, { ...publish, expectedVersion: 5 }],
    expected: conflict,
  },
  {
    name: 'no successor',
    write: [
      'm',
      { ...org, version: Number.MAX_SAFE_INTEGER },
      { ...publish, expectedVersion: Number.MAX_SAFE_INTEGER },
    ],
    expected: conflict,
  },
  {
    name: 'first choice',
    write: ['m', simple, publish],
    expected: { status: 'ok', publicMembers: ['m'] },
  },
  {
    name: 'publish',
    write: ['m', org, publish],
    expected: { status: 'ok', publicMembers: ['u', 'm'] },
  },
  {
    name: 'repeat',
    write: ['u', org, { ...publish, userId: 'u' }],
    expected: { status: 'ok', publicMembers: ['u'] },
  },
  {
    name: 'hide',
    write: ['u', org, { ...publish, userId: 'u', visible: false }],
    expected: { status: 'ok', publicMembers: [] },
  },
  { name: 'remove', prune: [org, ['o', 'm']], expected: { publicMembers: [] } },
  { name: 'retain', prune: [org, ['u']], expected: { publicMembers: ['u'] } },
  { name: 'no marker', prune: [simple, ['u']], expected: {} },
  { name: 'unrelated enterprise data', prune: [enterprise, ['u']], expected: {} },
  {
    name: 'default private',
    read: ['m', simple],
    expected: { ...readOnly, members: ['m'], membershipPublic: false },
  },
  {
    name: 'private member',
    read: ['m', org],
    expected: { ...readOnly, members: ['m', 'u'], membershipPublic: false },
  },
  {
    name: 'public member',
    read: ['u', org],
    expected: { ...readOnly, members: ['u'], membershipPublic: true },
  },
  { name: 'former member', read: ['past', org], expected: forbidden },
  {
    name: 'owner directory',
    read: ['o', org],
    expected: {
      ...ok,
      teams: [{ id: 't', name: 'Team' }],
      members: ['o', 'm', 'u', 'n'],
      membershipPublic: false,
    },
  },
  {
    name: 'owner team',
    read: ['o', org, 't'],
    expected: { ...teamRead, maintainers: ['m'], canAssignRole: true },
  },
  {
    name: 'maintainer',
    read: ['m', org, 't'],
    expected: { ...teamRead, maintainers: ['m'], canAssignRole: false },
  },
  {
    name: 'team member',
    read: ['u', org, 't'],
    expected: { ...teamRead, readOnly: true, maintainers: ['m'], canAssignRole: false },
  },
  { name: 'former maintainer', read: ['past', org, 't'], expected: forbidden },
  { name: 'non-team maintainer', read: ['n', org, 't'], expected: forbidden },
  { name: 'missing', read: ['o', org, 'absent'], expected: { status: 'not-found' } },
  { name: 'missing undisclosed', read: ['m', org, 'absent'], expected: forbidden },
  { name: 'foreign team', read: ['o', org, 'x'], expected: { status: 'not-found' } },
  { name: 'enterprise member', read: ['m', enterprise], expected: forbidden },
  {
    name: 'enterprise owner',
    read: ['o', enterprise],
    expected: { ...ok, teams: [{ id: 't', name: 'Team' }], members: ['o', 'm', 'u', 'n'] },
  },
  {
    name: 'enterprise team',
    read: ['m', enterprise, 't'],
    expected: { ...teamRead, readOnly: true },
  },
]
oracleProperty<(typeof histories)[number], unknown>({
  id,
  law: {
    statement:
      'Only a current member can change their own organization disclosure at the observed revision. Removal clears disclosure. Readers see only their authorized roster.',
    authority: 'src/contexts/governance/organization/model.md',
    limits: 'Pure membership snapshots. Persistence and session checks run separately.',
  },
  owns: [
    'src/contexts/governance/organization/domain/membership/disclosure.ts#retainedPublicMembers',
    'src/contexts/governance/organization/domain/membership/disclosure.ts#changeDisclosure',
    'src/contexts/governance/organization/domain/membership/disclosure.ts#disclosedRoster',
  ],
  histories,
  label: (h) => h.name,
  model: (h) => [h.expected, h],
  driver(h, observe) {
    const snapshot = structuredClone(h)
    let result: unknown
    try {
      result =
        'write' in snapshot
          ? changeDisclosure(...snapshot.write)
          : 'prune' in snapshot
            ? retainedPublicMembers(...snapshot.prune)
            : disclosedRoster(...snapshot.read)
    } catch {
      result = 'unexpected exception'
    }
    observe('result', [result, snapshot])
  },
  check: (_, trace, expected) =>
    differs('result', id, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'An owner publishes a different member',
      law: id,
      history: { enumerated: 0 },
      corrupt: () => [
        {
          checkpoint: 'result',
          value: [{ status: 'ok', publicMembers: ['u', 'm'] }, histories[0]],
        },
      ],
    },
  ],
})
