import { expect, it, vi } from 'vitest'
import { manageOwners } from '../../src/contexts/governance/application/organization-manage-owners.command.ts'
import { readAddressSummary } from '../../src/contexts/governance/application/organization-read-public-summary.query.ts'
import { readAccountGovernance } from '../../src/contexts/governance/application/organization-read-account-governance.query.ts'
import {
  ownershipServices,
  stageAccountRemoval,
} from '../../src/contexts/governance/application/organization-ownership.service.ts'
import type { GovernedAccount } from '../../src/contexts/governance/domain/organization-account-governed-account.entity.ts'
import type { OwnershipRequest } from '../../src/contexts/governance/ports/inbound/organization-manage-owners.in-port.ts'

const uuid = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const org = 'organization:' + uuid
const enterprise = 'enterprise:' + uuid
const initial = {
  members: ['owner', 'member'],
  directOwners: ['owner'],
  visible: true,
  version: 4,
  name: 'North',
}
const roots: Array<GovernedAccount> = [
  { ...initial, id: org, kind: 'Organization' },
  { ...initial, id: enterprise, kind: 'Enterprise' },
]
const forbidden = { status: 'forbidden' }
const conflict = { status: 'conflict' }
const missing = { status: 'not-found' }

function fixture(account: GovernedAccount) {
  let state: GovernedAccount | undefined = structuredClone(account)
  const read = () => Promise.resolve(state)
  const remove = vi.fn((id: string, version: number) => {
    if (!state || state.id !== id || state.version !== version) return Promise.resolve(false)
    state = undefined
    return Promise.resolve(true)
  })
  const save = vi.fn(
    (
      id: string,
      version: number,
      patch: Parameters<Parameters<typeof ownershipServices>[0]['save']>[2],
    ) => {
      if (!state || state.id !== id || state.version !== version) return Promise.resolve(false)
      state = { ...state, ...patch, version: version + 1 }
      return Promise.resolve(true)
    },
  )
  const services = ownershipServices(
    {
      read,
      save,
      remove,
      create: vi.fn(),
      createEnterprise: vi.fn(),
      replace: vi.fn(),
      matchesCreation: vi.fn(),
    },
    undefined,
    vi.fn(),
  )
  const call = (input: OwnershipRequest, actor = 'owner') => manageOwners(actor, input, services)
  return { read, save, remove, call }
}

function addresses(readAccount: () => Promise<GovernedAccount | undefined>, accountId: string) {
  const target = { kind: 'Organization' as const, id: org }
  return {
    readAccount,
    names: {
      account: () => Promise.resolve({ current: { name: 'north', version: 2 } }),
      binding: () => Promise.resolve(target),
      receipt: vi.fn(),
      reserve: vi.fn(),
      record: vi.fn(),
      update: vi.fn(),
    },
    slugs: {
      binding: () => Promise.resolve({ id: uuid, generation: accountId }),
      current: () => Promise.resolve({ name: 'north', version: 2 }),
      receipt: vi.fn(),
      reserve: vi.fn(),
      record: vi.fn(),
      update: vi.fn(),
    },
    repository: vi.fn(),
  }
}

it('account mutations and projections reject a foreign kind at the same version', async () => {
  for (const { id: accountId, kind } of roots) {
    const f = fixture({
      ...initial,
      id: accountId,
      kind: kind === 'Enterprise' ? 'Organization' : 'Enterprise',
    })
    const versioned = { accountId, expectedVersion: 4 }
    expect(await f.call({ accountId, action: 'inspect' })).toEqual(forbidden)
    expect(await f.call({ ...versioned, action: 'rename', name: 'South' })).toEqual(forbidden)
    expect(await f.call({ ...versioned, action: 'visibility', visible: false })).toEqual(forbidden)
    expect(await f.call({ ...versioned, action: 'delete' })).toEqual(forbidden)
    expect(await readAddressSummary({ accountId }, addresses(f.read, accountId))).toEqual(missing)
    const related = vi.fn()
    expect(await readAccountGovernance('owner', accountId, f.read, related)).toEqual(forbidden)
    expect(related).not.toHaveBeenCalled()
    expect(f.save).not.toHaveBeenCalled()
    expect(f.remove).not.toHaveBeenCalled()
  }
})

it('inspect and rename require a live owner and the expected account revision', async () => {
  for (const account of roots) {
    const f = fixture(account)
    const inspect = { accountId: account.id, action: 'inspect' } as const
    const rename = {
      accountId: account.id,
      action: 'rename',
      expectedVersion: 4,
      name: 'South',
    } as const
    expect(await f.call(inspect, 'member')).toEqual(forbidden)
    expect(await f.call(inspect)).toEqual({ status: 'ok', ownership: initial })
    expect(await f.call(rename)).toEqual({ status: 'ok', version: 5 })
    expect(await f.call(rename)).toEqual(conflict)
    expect(f.save).toHaveBeenCalledExactlyOnceWith(account.id, 4, { name: 'South' })
    expect(await f.call(inspect)).toEqual({
      status: 'ok',
      ownership: { ...initial, name: 'South', version: 5 },
    })
    const revoked = fixture({ ...account, members: ['member'] })
    expect(await revoked.call(inspect)).toEqual(forbidden)
    expect(await revoked.call(rename)).toEqual(forbidden)
    expect(revoked.save).not.toHaveBeenCalled()
  }
})

it('visibility changes revoke old summary links without transferring management', async () => {
  for (const account of roots) {
    const f = fixture(account)
    const input =
      account.kind === 'Enterprise' ? { enterprise: 'old-name' } : { username: 'old-name' }
    const sources = addresses(f.read, account.id)
    expect(await readAddressSummary(input, sources)).toEqual({ status: 'ok', title: 'North' })
    const hide = {
      accountId: account.id,
      action: 'visibility',
      expectedVersion: 4,
      visible: false,
    } as const
    expect(await f.call(hide, 'member')).toEqual(forbidden)
    expect(await f.call(hide)).toEqual({ status: 'ok', version: 5 })
    expect(await f.call(hide)).toEqual(conflict)
    expect(f.save).toHaveBeenCalledExactlyOnceWith(account.id, 4, { visible: false })
    expect(await f.read()).toEqual({ ...account, visible: false, version: 5 })
    expect(await readAddressSummary(input, sources)).toEqual(missing)
  }
})

it('deletion rechecks dependencies and revision before staging any removal', async () => {
  for (const account of roots) {
    const intent = { accountId: account.id, action: 'delete', expectedVersion: 4 } as const
    for (const blocked of ['missing', 'stale', 'children', 'repository', 'project', 'clear']) {
      const remove = vi.fn()
      const services = ownershipServices(
        {
          read: () => Promise.resolve(account),
          create: vi.fn(),
          createEnterprise: vi.fn(),
          matchesCreation: vi.fn(),
          replace: vi.fn(),
          save: vi.fn(),
          remove: (id, version) => {
            expect(id).toBe(account.id)
            return stageAccountRemoval(version, {
              read: () =>
                Promise.resolve(
                  blocked === 'missing'
                    ? undefined
                    : { ...account, version: blocked === 'stale' ? 5 : 4 },
                ),
              hasChildren: () => Promise.resolve(blocked === 'children'),
              hasOwnedRepositories: () => Promise.resolve(blocked === 'repository'),
              hasOwnedProjects: () => Promise.resolve(blocked === 'project'),
              remove,
            })
          },
        },
        undefined,
        vi.fn(),
      )
      expect(await manageOwners('member', intent, services)).toEqual(forbidden)
      expect(await manageOwners('owner', intent, services)).toEqual(
        blocked === 'clear' ? { status: 'ok', version: 5 } : conflict,
      )
      if (blocked === 'clear') expect(remove).toHaveBeenCalledExactlyOnceWith(initial.members)
      else expect(remove).not.toHaveBeenCalled()
    }
    const f = fixture(account)
    expect(await f.call(intent)).toEqual({ status: 'ok', version: 5 })
    expect(await f.read()).toBeUndefined()
    expect(await f.call(intent)).toEqual(forbidden)
    expect(f.remove).toHaveBeenCalledExactlyOnceWith(account.id, 4)
  }
})

it('governance distinguishes linked entry from direct ownership', async () => {
  const teamId = enterprise + '/ops'
  const current = {
    ...initial,
    id: enterprise,
    kind: 'Enterprise' as const,
    teams: [
      {
        id: teamId,
        name: 'ops',
        visible: true as const,
        incarnation: 'g1',
        ownerAccountId: enterprise,
        members: ['owner'],
      },
    ],
  }
  const affiliated = {
    id: org,
    name: 'South',
    version: 8,
    members: ['v'],
    directOwners: ['v', 'owner'],
    linkedTeams: [teamId],
  }
  const rows = vi.fn(() => Promise.resolve([affiliated]))
  const read = () => Promise.resolve(current)
  expect(await readAccountGovernance('member', enterprise, read, rows)).toEqual(forbidden)
  expect(rows).not.toHaveBeenCalled()
  expect(await readAccountGovernance('owner', enterprise, read, rows)).toEqual({
    status: 'ok',
    kind: 'Enterprise',
    owners: ['owner'],
    organizations: [
      {
        id: org,
        name: 'South',
        version: 8,
        canEnter: true,
        canManage: false,
        linkedTeams: [teamId],
      },
    ],
  })
  const child = { ...initial, id: org, kind: 'Organization' as const, enterpriseId: enterprise }
  expect(
    await readAccountGovernance(
      'owner',
      org,
      (id) => Promise.resolve(id === org ? child : { ...current, id: 'enterprise:other' }),
      rows,
    ),
  ).toEqual({ status: 'ok', kind: 'Organization', organizationOwners: ['owner'], owners: [] })
  expect(rows).toHaveBeenCalledTimes(1)
})

it('public repository summaries follow current ownership and generation', async () => {
  const sources = addresses(() => Promise.resolve(undefined), '3')
  const query = { username: 'old-name', slug: 'former-slug' }
  const repo = { ownerId: org, name: 'Docs', publicSummary: true, ownerGeneration: 3 }
  sources.repository.mockResolvedValue(repo)
  expect(await readAddressSummary(query, sources)).toEqual({ status: 'ok', title: 'Docs' })
  for (const delta of [{ ownerId: 'other' }, { ownerGeneration: 4 }, { publicSummary: false }]) {
    sources.repository.mockResolvedValue({ ...repo, ...delta })
    expect(await readAddressSummary(query, sources)).toEqual(missing)
  }
})

it('merges company contacts only for a current owner at the observed company version', async () => {
  const { call, read, save } = fixture(roots[0])
  const input = {
    action: 'company-profile' as const,
    accountId: org,
    expectedVersion: 4,
    profile: { location: 'Taipei' },
  }
  expect(await call(input, 'member')).toEqual(forbidden)
  expect(await call({ ...input, expectedVersion: 3 })).toEqual(conflict)
  expect(save).not.toHaveBeenCalled()
  expect(await call(input)).toEqual({ status: 'ok', version: 5 })
  expect(await call(input)).toEqual(conflict)
  expect(await call({ ...input, profile: { company: 'Acme' }, expectedVersion: 5 })).toEqual({
    status: 'ok',
    version: 6,
  })
  expect(await read()).toMatchObject({ companyProfile: { location: 'Taipei', company: 'Acme' } })
  expect(await fixture(roots[1]).call({ ...input, accountId: enterprise })).toEqual(forbidden)
})
