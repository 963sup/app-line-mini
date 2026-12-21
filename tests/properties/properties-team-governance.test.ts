import { expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import {
  manageTeams,
  mentionedTeamMembers,
  slugTarget,
  teamMentionCandidates,
  teamMentionKeys,
  visibleTeams,
} from '../../src/contexts/governance/contracts/organization-application.api.ts'
import type { TeamManagement } from '../../src/contexts/governance/contracts/organization-application.api.ts'
import { manageTeamsContract } from '../../src/contexts/governance/contracts/organization-team-manage-teams.contract.ts'
import { effectiveRepositoryPermission } from '../../src/contexts/collaboration/contracts/repository-permission.schema.ts'
import { updateTeamMembership } from '../../src/contexts/governance/domain/organization-membership.aggregate.ts'
import { changeTeams } from '../../src/contexts/governance/domain/organization-account-team.aggregate.ts'

const org = 'organization:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const ent = 'enterprise:bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
const parent = {
  incarnation: 'parent-v1',
  ownerAccountId: org,
  id: org + '/cccccccc-cccc-cccc-cccc-cccccccccccc',
  name: 'Platform',
  visible: true,
  members: ['p'],
  maintainers: ['p'],
}
const child = {
  ...parent,
  incarnation: 'child-v1',
  id: org + '/dddddddd-dddd-dddd-dddd-dddddddddddd',
  name: 'Web',
  members: ['c'],
  maintainers: ['c'],
}
const leaf = {
  ...child,
  incarnation: 'leaf-v1',
  id: org + '/eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
  parentTeamId: child.id,
  members: ['u'],
  maintainers: [],
}
const state = {
  id: org,
  kind: 'Organization' as const,
  version: 1,
  members: ['owner', 'p', 'c', 'u'],
  directOwners: ['owner'],
  teams: [parent, child, leaf],
}
function scenario() {
  let account: NonNullable<Awaited<ReturnType<TeamManagement['read']>>> = state
  const save = vi.fn<TeamManagement['save']>((_, version, patch) => {
    if (account.kind !== 'Organization' || version !== account.version)
      return Promise.resolve(false)
    account = { ...account, version: version + 1, teams: patch.teams }
    return Promise.resolve(true)
  })
  const read = () => Promise.resolve(account)
  const review = (subject: string, action: string, expectedVersion = account.version) =>
    manageTeams(
      subject,
      parse(manageTeamsContract.input, {
        accountId: org,
        expectedVersion,
        action: 'set-parent',
        teamId: child.id,
        parentTeamId: parent.id,
        review: action,
      }),
      { read, save, removeTeam: vi.fn() },
    )
  const role = () =>
    effectiveRepositoryPermission(
      {
        ownerId: org,
        directRoles: [{ uid: 'u', role: 'triage' }],
        teamReads: [{ id: parent.id, incarnation: parent.incarnation, role: 'maintain' }],
      },
      'u',
      account,
    ).role
  return {
    save,
    read,
    review,
    role,
    advance: () => {
      account = { ...account, version: account.version + 1 }
    },
  }
}
it.each([
  ['c', 'p'],
  ['p', 'c'],
])(
  'requires opposite maintainer for %s and changes descendant rights only on approval',
  async (by, other) => {
    const s = scenario()
    expect(await s.review('u', 'request')).toMatchObject({ status: 'forbidden' })
    expect(await s.review(by, 'request')).toEqual({ status: 'ok', version: 2 })
    expect(s.role()).toBe('triage')
    expect((await visibleTeams(other, org, s.read)).flatMap((t) => t.reviews ?? [])).toMatchObject([
      { cancel: false, child: child.id, parent: parent.id },
    ])
    expect(await s.review(by, 'approve')).toMatchObject({ status: 'forbidden' })
    expect(await s.review(other, 'approve', 1)).toMatchObject({ status: 'conflict' })
    expect(await s.review(other, 'approve')).toEqual({ status: 'ok', version: 3 })
    expect(s.role()).toBe('maintain')
    expect(await s.review(other, 'approve')).toMatchObject({ status: 'forbidden' })
    expect(s.save).toHaveBeenCalledTimes(2)
    const detach = await manageTeams(
      'c',
      {
        accountId: org,
        action: 'set-parent',
        teamId: child.id,
        parentTeamId: null,
        expectedVersion: 3,
      },
      { read: s.read, save: s.save, removeTeam: vi.fn() },
    )
    expect(detach.status).toBe('ok')
    expect(s.role()).toBe('triage')
  },
)
it.each(['cancel', 'reject', 'expire'])('prevents approval after %s', async (action) => {
  const s = scenario()
  await s.review('c', 'request')
  if (action === 'expire') s.advance()
  else expect((await s.review(action === 'cancel' ? 'c' : 'p', action)).status).toBe('ok')
  expect((await s.review('p', 'approve')).status).toBe('forbidden')
  expect(s.role()).toBe('triage')
})
it('resolves only scoped team mentions and deduplicates nested recipients', () => {
  expect(
    teamMentionKeys('x@org/team @Org/Web @/ent:ops @org/ent:ops @other/no @org/web', 'org'),
  ).toEqual(['web', 'ent:ops'])
  const team = {
    name: parent.name,
    visible: true as const,
    incarnation: 'ent-gen',
    ownerAccountId: ent,
    id: ent + '/a',
    members: ['c', 'p', 'gone'],
  }
  const enterprise = {
    kind: 'Enterprise' as const,
    id: ent,
    directOwners: [],
    members: ['c', 'p'],
    version: 1,
    teams: [team],
  }
  const local = {
    ...state,
    enterpriseId: ent,
    linkedTeams: [team.id],
    teams: [parent, { ...child, parentTeamId: parent.id }, leaf],
  }
  const ids = new Set([parent.id, team.id])
  expect(mentionedTeamMembers(local, enterprise, 'owner', ids).sort()).toEqual(['c', 'p', 'u'])
  expect(mentionedTeamMembers(local, enterprise, 'alien', ids)).toEqual([])
  expect(
    mentionedTeamMembers(
      { ...local, linkedTeams: [], teams: [{ ...parent, notifications: false }, child, leaf] },
      enterprise,
      'owner',
      ids,
    ),
  ).toEqual([])
  expect(
    mentionedTeamMembers({ ...local, linkedTeams: [] }, enterprise, 'owner', new Set([team.id])),
  ).toEqual([])
})
it('caps enterprise rosters without preventing removal', () => {
  const members = Array.from({ length: 5000 }, (_, i) => String(i))
  const team = { ...parent, ownerAccountId: ent, id: ent + '/a', members }
  expect(
    updateTeamMembership([team], ent, [...members, 'x'], 'grant', team.id, 'x'),
  ).toBeUndefined()
  expect(
    updateTeamMembership([team], ent, members, 'revoke', team.id, '3')?.[0].members,
  ).toHaveLength(4999)
  expect(
    changeTeams(
      ent,
      Array.from({ length: 2500 }, (_, i) => ({ ...team, id: ent + '/' + i })),
      {
        action: 'create',
        name: 'another',
        teamId: ent + '/new',
        creator: 'x',
        incarnation: 'next',
      },
    ).status,
  ).toBe('invalid')
})

it('requires a current canonical slug, matching team incarnation and live actor membership', async () => {
  const teamId = child.id.slice(org.length + 1)
  const local = JSON.stringify(['Organization', org, 'Team', 'web'])
  const target = JSON.stringify(['Organization', org, 'Team', teamId, child.incarnation])
  expect(
    slugTarget(
      { owner: { kind: 'Organization', id: org }, collection: 'Team' },
      { id: teamId, generation: child.incarnation },
    ),
  ).toEqual({ kind: 'Team', id: target })
  const stale = JSON.stringify(['Organization', org, 'Team', teamId, 'old'])
  let generation = child.incarnation
  let name = 'web'
  const sources = vi.fn(() => ({
    read: () => Promise.resolve(state),
    accounts: () =>
      Promise.resolve(new Map([[JSON.stringify(['Organization', org]), { name: 'acme' }]])),
    slugs: {
      binding: (key: string) => Promise.resolve(key === local ? { id: teamId, generation } : null),
      current: (key: string) =>
        Promise.resolve(key === target || key === stale ? { name, version: 1 } : undefined),
    },
  }))
  const mention = (actor: string) =>
    teamMentionCandidates(org, actor, '@acme/Web @acme/web', sources)
  expect(await teamMentionCandidates(ent, 'owner', '@acme/web', sources)).toEqual([])
  expect(sources).not.toHaveBeenCalled()
  expect(await mention('owner')).toEqual(['c', 'u'])
  expect(await mention('c')).toEqual(['u'])
  expect(await mention('outsider')).toEqual([])
  name = 'renamed'
  expect(await mention('owner')).toEqual([])
  name = 'web'
  generation = 'old'
  expect(await mention('owner')).toEqual([])
})

it('limits enterprise mentions to linked teams in the current organization', async () => {
  const id = child.id.slice(org.length + 1)
  const team = {
    name: child.name,
    visible: true as const,
    incarnation: child.incarnation,
    id: ent + '/' + id,
    ownerAccountId: ent,
    members: ['remote', 'removed'],
  }
  const enterprise = {
    ...state,
    id: ent,
    kind: 'Enterprise' as const,
    teams: [team],
    members: ['remote'],
  }
  const local = { ...state, enterpriseId: ent, linkedTeams: [team.id] }
  const query = () =>
    teamMentionCandidates(org, 'owner', '@/ent:web', () => ({
      read: (owner) =>
        Promise.resolve(owner === org ? local : owner === ent ? enterprise : undefined),
      accounts: () => Promise.resolve(new Map()),
      slugs: {
        binding: (key) =>
          Promise.resolve(
            key === JSON.stringify(['Enterprise', ent, 'Team', 'web'])
              ? { id, generation: team.incarnation }
              : null,
          ),
        current: (key) =>
          Promise.resolve(
            key === JSON.stringify(['Enterprise', ent, 'Team', id, team.incarnation])
              ? { name: 'web', version: 1 }
              : undefined,
          ),
      },
    }))
  expect(await query()).toEqual(['remote'])
  local.linkedTeams = []
  expect(await query()).toEqual([])
})
