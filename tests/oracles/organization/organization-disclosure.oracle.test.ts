/*
# Organization membership disclosure

## Purpose

Protect private membership and prevent delegated publication.

```ts
changeDisclosure(...staleRevisionWrite) // → no change
disclosedRoster(...unauthorizedRead) // → no unauthorized roster
retainedPublicMembers(...removedMember) // → excludes the removed member
```

## Scope

Direct roster, team disclosure and versioned visibility choices.

## Laws

### ORG-DISCLOSE-01

Only a current member can change their own organization disclosure at the observed revision. Removal clears disclosure. Readers see only their authorized roster.

## Authority

[Organization membership](../../../docs/domain/organization.model.md#model).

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
} from '../../../src/contexts/governance/domain/organization-membership-disclosure.policy.ts'

const id = 'ORG-DISCLOSE-01'
const account = 'organization:a'
const team = {
  id: 't',
  name: 'Team',
  incarnation: 'gen',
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
  teams: [
    {
      id: team.id,
      name: team.name,
      incarnation: 'gen',
      visible: true as const,
      members: team.members,
      ownerAccountId: 'enterprise:a',
    },
  ],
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
  {
    name: 'visible siblings, descendants, duplicates, foreign, secret and departed members',
    read: [
      'o',
      {
        ...org,
        teams: [
          { ...team, visible: true },
          {
            ...team,
            visible: true,
            id: 'one',
            name: 'One',
            parentTeamId: 't',
            members: ['n', 'past', 'm'],
          },
          { ...team, visible: true, id: 'two', name: 'Two', parentTeamId: 't', members: ['n'] },
          {
            ...team,
            visible: true,
            id: 'three',
            name: 'Three',
            parentTeamId: 'one',
            members: ['o', 'n'],
          },
          {
            ...team,
            visible: true,
            id: 'two',
            name: 'Duplicate',
            parentTeamId: 'one',
            members: ['n'],
          },
          {
            ...team,
            visible: false,
            id: 'hidden',
            name: 'Secret',
            parentTeamId: 'one',
            members: ['n'],
          },
          { ...foreign, visible: true, parentTeamId: 't', members: ['o'] },
        ],
      },
      't',
    ],
    expected: {
      ...teamRead,
      maintainers: ['m'],
      canAssignRole: true,
      inheritedMembers: [
        { uid: 'n', sources: ['One', 'Two', 'Three'] },
        { uid: 'o', sources: ['Three'] },
      ],
    },
  },
  {
    name: 'hidden parent cannot disclose children',
    read: [
      'o',
      {
        ...org,
        teams: [team, { ...team, id: 'a', visible: true, parentTeamId: 't', members: ['n'] }],
      },
      't',
    ],
    expected: { ...teamRead, maintainers: ['m'], canAssignRole: true },
  },
  {
    name: 'visible enterprise ignores legacy children',
    read: [
      'o',
      {
        ...enterprise,
        teams: [
          { ...enterprise.teams[0], visible: true },
          { ...enterprise.teams[0], id: 'a', visible: true, parentTeamId: 't', members: ['n'] },
        ],
      },
      't',
    ],
    expected: teamRead,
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
    authority: 'docs/domain/organization.model.md#model',
    limits: 'Pure membership snapshots. Persistence and session checks run separately.',
  },
  owns: [
    'src/contexts/governance/domain/organization-membership-disclosure.policy.ts#retainedPublicMembers',
    'src/contexts/governance/domain/organization-membership-disclosure.policy.ts#changeDisclosure',
    'src/contexts/governance/domain/organization-membership-disclosure.policy.ts#disclosedRoster',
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
