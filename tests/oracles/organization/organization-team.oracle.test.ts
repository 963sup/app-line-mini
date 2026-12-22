/*
# Team lifecycle and ancestry

## Purpose

Protect account-owned team identity and the integrity of an organization hierarchy.

```ts
changeTeams(owner, before, input) // → preserves unrelated teams on a scoped edit
permitsTeamParent(bounded, owner, target, parent) // → false for a cyclic lineage
reparentTeam(bounded, owner, target, undefined) // → may detach a local child without traversing broken prior lineage
```

## Scope

Authorized edits of one account snapshot. The application supplies creator and incarnation.

## Laws

### ORG-TEAM-01

A scoped team edit preserves unrelated teams, existing identity and roster. A new team starts with its creator. Deleting a parent removes its descendants. Nested teams cannot be hidden. Enterprise teams are visible.

### ORG-TEAM-02

Only a visible organization team may join a visible, local and acyclic lineage. Detachment needs a local child but no intact prior lineage.

## Authority

[Organization model](../../../docs/domain/organization.model.md#model).

## Invariants

The owner, incarnation and team members survive edits. Invalid proposals return no replacement.

## State Transitions

Create, rename, publish, hide, move, detach and delete from explicit, independent snapshots.

## Edge Cases

Name changes with an omitted description, a duplicate ID, an alien owner, an invisible ancestor and a descendant as parent.

## Counterexamples

Leaving orphaned children or accepting a descendant as the new parent must fail calibration.

## Known Limitations

Authorization, revision checks and the external link guard lie outside these pure decisions.

## Unresolved Design Decisions

These cases do not prescribe a repair of historical team records.
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { changeTeams } from '../../../src/contexts/governance/domain/organization-account-team.aggregate.ts'
import type { Team } from '../../../src/contexts/governance/domain/organization-account-team.entity.ts'
import {
  permitsTeamParent,
  reparentTeam,
} from '../../../src/contexts/governance/domain/organization-structure-hierarchy.policy.ts'

const lifecycle = 'ORG-TEAM-01'
const lineage = 'ORG-TEAM-02'
const account = 'organization:a'
const enterprise = 'enterprise:b'
const root = {
  id: account + '/a',
  name: 'A',
  ownerAccountId: account,
  visible: true,
  members: ['other'],
  description: 'Keep',
  incarnation: 'first',
}
const child = { ...root, id: account + '/b', name: 'B', parentTeamId: root.id }
const secret = {
  incarnation: 'gen',
  id: account + '/s',
  name: 'S',
  ownerAccountId: account,
  members: ['m'],
}
const foreign = { ...root, ownerAccountId: 'organization:other' }
const create = {
  action: 'create',
  teamId: account + '/z',
  name: 'Z',
  creator: 'u',
  incarnation: 'new',
} as const
const created = {
  visible: false,
  maintainers: ['u'],
  id: account + '/z',
  name: 'Z',
  ownerAccountId: account,
  members: ['u'],
  incarnation: 'new',
}
const remove = { action: 'delete', teamId: root.id } as const
const hide = { action: 'visibility', teamId: root.id, visible: false } as const
const rename = { action: 'rename', teamId: root.id, name: 'A2' } as const
const move = { action: 'set-parent', teamId: child.id, parentTeamId: root.id } as const
const invalid = { status: 'invalid' }
const missing = { status: 'not-found' }
const conflict = { status: 'conflict' }
const ok = (...teams: Array<Team>) => ({ status: 'ok', teams })
const max = 'x'.repeat(512)
const malformed = { ...rename }
Reflect.set(malformed, 'description', 1)
const edits: Array<[string, Array<Team>, Parameters<typeof changeTeams>[2], unknown, string?]> = [
  ['has children', [root, child], remove, ok()],
  [
    'enterprise secret denied',
    [],
    { ...create, teamId: enterprise + '/z', visible: false },
    invalid,
    enterprise,
  ],
  [
    'enterprise cannot hide',
    [{ ...root, ownerAccountId: enterprise, id: enterprise + '/a' }],
    { ...hide, teamId: enterprise + '/a' },
    invalid,
    enterprise,
  ],
  [
    'cascade grandchildren',
    [root, child, { ...child, id: account + '/c', parentTeamId: child.id }, secret],
    remove,
    ok(secret),
  ],
  ['remove every sibling', [root, child, { ...child, id: account + '/other' }], remove, ok()],
  [
    'foreign bridge cannot remove a local descendant',
    [
      root,
      { ...child, ownerAccountId: enterprise },
      { ...root, id: account + '/local', parentTeamId: child.id },
    ],
    remove,
    ok(
      { ...child, ownerAccountId: enterprise },
      { ...root, id: account + '/local', parentTeamId: child.id },
    ),
  ],
  [
    'enterprise ignores legacy edges',
    [
      { ...root, id: enterprise + '/a', ownerAccountId: enterprise },
      {
        ...child,
        id: enterprise + '/b',
        ownerAccountId: enterprise,
        parentTeamId: enterprise + '/a',
      },
    ],
    { ...remove, teamId: enterprise + '/a' },
    ok({
      ...child,
      id: enterprise + '/b',
      ownerAccountId: enterprise,
      parentTeamId: enterprise + '/a',
    }),
    enterprise,
  ],
  ['unlisted by default', [root], create, ok(root, created)],
  ['description omitted', [], { ...create, description: undefined }, ok(created)],
  ['blank', [], { ...create, description: '  ' }, ok(created)],
  [
    'public child',
    [root],
    { ...create, visible: true, description: ' Z ', parentTeamId: root.id },
    ok(root, { ...created, visible: true, description: 'Z', parentTeamId: root.id }),
  ],
  ['secret child', [root], { ...create, parentTeamId: root.id }, invalid],
  ['empty parent', [root], { ...create, visible: true, parentTeamId: '' }, invalid],
  ['missing parent', [], { ...create, visible: true, parentTeamId: root.id }, invalid],
  ['hidden parent', [secret], { ...create, visible: true, parentTeamId: secret.id }, invalid],
  ['other namespace', [], { ...create, teamId: 'organization:other/z' }, invalid],
  ['similar namespace', [], { ...create, teamId: account + 'b/z' }, invalid],
  ['duplicate', [root, created], create, conflict],
  [
    'enterprise team',
    [],
    { ...create, teamId: enterprise + '/z' },
    ok({
      name: 'Z',
      members: ['u'],
      incarnation: 'new',
      visible: true,
      ownerAccountId: enterprise,
      id: enterprise + '/z',
    }),
    enterprise,
  ],
  [
    'enterprise hierarchy',
    [],
    { ...create, teamId: enterprise + '/z', visible: true, parentTeamId: root.id },
    invalid,
    enterprise,
  ],
  ['long description', [], { ...create, description: max + 'x' }, invalid],
  ['description type', [root], malformed, invalid],
  [
    'limit after trim',
    [root],
    { ...rename, description: ' ' + max + ' ' },
    ok({ ...root, name: 'A2', description: max }),
  ],
  ['keep description', [secret, root], rename, ok(secret, { ...root, name: 'A2' })],
  [
    'clear description',
    [root],
    { ...rename, description: ' ' },
    ok({ ...root, name: 'A2', description: '' }),
  ],
  ['foreign target', [foreign], rename, missing],
  ['absent', [secret], remove, missing],
  ['remove leaf', [root, child], { ...remove, teamId: child.id }, ok(root)],
  ['hide parent', [root, child], hide, invalid],
  ['hide child', [root, child], { ...hide, teamId: child.id }, invalid],
  ['hide lone team', [root, secret], hide, ok({ ...root, visible: false }, secret)],
  ['public parent', [root, child], { ...hide, visible: true }, ok(root, child)],
  [
    'publish',
    [secret],
    { ...hide, teamId: secret.id, visible: true },
    ok({ ...secret, visible: true }),
  ],
  ['move child', [root, child], move, ok(root, child)],
  ['reject self', [root, child], { ...move, teamId: root.id }, invalid],
  [
    'enterprise capacity',
    Array.from({ length: 2500 }, (_, i) => ({
      ...root,
      id: enterprise + '/' + i,
      ownerAccountId: enterprise,
    })),
    { ...create, teamId: enterprise + '/z' },
    invalid,
    enterprise,
  ],
]
oracleProperty<(typeof edits)[number], unknown>({
  id: lifecycle,
  law: {
    statement:
      'A scoped team edit preserves unrelated teams, existing identity and roster. A new team starts with its creator. Deleting a parent removes its descendants. Nested teams cannot be hidden. Enterprise teams are visible.',
    authority: 'docs/domain/organization.model.md#model',
    limits: 'One authorized snapshot.',
  },
  owns: ['src/contexts/governance/domain/organization-account-team.aggregate.ts#changeTeams'],
  histories: edits,
  label: ([name]) => name,
  model: ([, teams, command, expected]) => [expected, teams, command],
  driver([, teams, command, , owner = account], observe) {
    const before = structuredClone(teams)
    const input = structuredClone(command)
    let result: unknown
    try {
      result = changeTeams(owner, before, input)
    } catch {
      result = 'unexpected exception'
    }
    observe('edit', [result, before, input])
  },
  check: (_, trace, expected) =>
    differs('edit', lifecycle, trace, [{ checkpoint: 'edit', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'left child orphaned',
      law: lifecycle,
      history: { enumerated: 0 },
      corrupt: () => [{ checkpoint: 'edit', value: [ok(child), [root, child], remove] }],
    },
  ],
})

const sibling = { ...root, id: account + '/c' }
const detached = { ...root, id: child.id, name: 'B' }
// The ancestry predicate checks the proposed parent independently of the child.
const moves: Array<
  [string, Array<Team>, string, string | null, Array<Team> | null, boolean, string?]
> = [
  ['descendant', [root, child], root.id, child.id, null, false],
  ['self', [root], root.id, root.id, null, false],
  ['attach', [root, detached], child.id, root.id, [root, child], true],
  [
    'grandchild',
    [root, child, sibling],
    sibling.id,
    child.id,
    [root, child, { ...sibling, parentTeamId: child.id }],
    true,
  ],
  ['detach', [root, child], child.id, null, [root, detached], true],
  ['orphan detach', [child], child.id, null, [detached], true],
  ['secret detach', [secret], secret.id, null, [secret], true],
  ['missing child', [root], child.id, null, null, true],
  ['foreign child', [foreign], root.id, null, null, true],
  ['hidden child', [secret, root], secret.id, root.id, null, true],
  ['hidden parent', [secret, root], root.id, secret.id, null, false],
  ['empty parent', [root], root.id, '', null, true],
  ['foreign parent', [foreign, detached], child.id, root.id, null, false],
  ['broken ancestor', [child, sibling], sibling.id, child.id, null, false],
  [
    'hidden ancestor',
    [{ ...root, visible: false }, child, sibling],
    sibling.id,
    child.id,
    null,
    false,
  ],
  [
    'existing cycle',
    [{ ...root, parentTeamId: root.id }, detached],
    child.id,
    root.id,
    null,
    false,
  ],
  [
    'enterprise detach',
    [{ ...root, ownerAccountId: enterprise }],
    root.id,
    null,
    null,
    false,
    enterprise,
  ],
]
oracleProperty<(typeof moves)[number], unknown>({
  id: lineage,
  law: {
    statement:
      'Only a visible organization team may join a visible, local and acyclic lineage. Detachment needs a local child but no intact prior lineage.',
    authority: 'docs/domain/organization.model.md#model',
    limits: 'Proposed edges on one roster.',
  },
  owns: [
    'src/contexts/governance/domain/organization-structure-hierarchy.policy.ts#permitsTeamParent',
    'src/contexts/governance/domain/organization-structure-hierarchy.policy.ts#reparentTeam',
  ],
  histories: moves,
  label: ([name]) => name,
  model: ([, teams, , , expected, permitted]) => [expected, teams, permitted],
  driver([, teams, target, parent, , , owner = account], observe) {
    const input = structuredClone(teams)
    // Bound traversal of a corrupt ancestry even if the cycle check is lost.
    let budget = 256
    const bounded = new Proxy(input, {
      get(rows, key, receiver) {
        if (--budget < 0) throw new Error('Non-terminating lineage traversal')
        return Reflect.get(rows, key, receiver)
      },
    })
    let result: unknown
    let permitted: unknown
    try {
      permitted = permitsTeamParent(bounded, owner, target, parent)
      result = reparentTeam(bounded, owner, target, parent) ?? null
    } catch {
      result = 'unexpected exception'
    }
    observe('parent', [result, input, permitted])
  },
  check: (_, trace, expected) =>
    differs('parent', lineage, trace, [{ checkpoint: 'parent', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'accepted descendant',
      law: lineage,
      history: { enumerated: 0 },
      corrupt: () => [
        {
          checkpoint: 'parent',
          value: [[{ ...root, parentTeamId: child.id }, child], [root, child], false],
        },
      ],
    },
  ],
})
