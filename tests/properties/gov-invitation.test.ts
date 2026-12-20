import { expect, test, vi } from 'vitest'
import {
  changeAccessInvitation,
  readInvitations,
} from '../../src/contexts/governance/contracts/iam-application.api.ts'
import { newInvitation } from '../../src/contexts/governance/contracts/iam-public.api.ts'

const ownerId = 'organization:a'
const owner = { id: ownerId, version: 7, members: ['owner', 'member'], directOwners: ['owner'] }
const target = { ownerId }
const view = { view: 'governance', target } as const

function directory() {
  const invitation = newInvitation(target, 'recipient', 'owner', 'a', 0, 0)
  return {
    ownership: vi.fn(() => Promise.resolve(owner)),
    userExists: () => Promise.resolve(true),
    inspect: vi.fn(() => Promise.resolve({ status: 'forbidden' })),
    organizations: () => Promise.resolve([ownerId]),
    list: vi.fn(() => Promise.resolve([{ id: 'id', invitation }])),
    collaborators: vi.fn(() =>
      Promise.resolve([{ repositoryId: 'r', collaborators: ['member', 'outside'] }]),
    ),
  }
}

test('invitation governance shares roster facts within one read and discards them on revocation', async () => {
  const sources = directory()
  expect(await readInvitations('owner', view, sources, 1)).toMatchObject({
    rows: [{ canAccept: true }],
    outside: [{ uid: 'outside', sources: [{ ownerId, repositoryId: 'r', canManage: true }] }],
  })
  expect(sources.ownership).toHaveBeenCalledExactlyOnceWith(ownerId)
  sources.ownership.mockResolvedValue({ ...owner, directOwners: ['member'] })
  expect(await readInvitations('owner', view, sources, 1)).toEqual({ status: 'forbidden' })
  expect(sources.list).toHaveBeenCalledTimes(1)
  expect(sources.collaborators).toHaveBeenCalledTimes(1)
})

test('enterprise oversight cannot substitute for an organization owner or a missing child roster', async () => {
  const sources = directory()
  const enterprise = { ...owner, id: 'enterprise:e', members: ['admin'], directOwners: ['admin'] }
  const query = { view: 'governance', target: { ownerId: enterprise.id } } as const
  sources.ownership.mockResolvedValueOnce(enterprise)
  expect(await readInvitations('admin', query, sources, 1)).toMatchObject({
    rows: [{ canAccept: true }],
    outside: [{ uid: 'outside', sources: [{ ownerId, canManage: false }] }],
  })
  sources.ownership.mockResolvedValue(enterprise)
  expect(await readInvitations('admin', query, sources, 1)).toMatchObject({
    rows: [{ canAccept: false }],
    outside: [],
  })
  expect(sources.collaborators).toHaveBeenCalledTimes(1)
})

test('an inbox hint cannot grant after the issuer loses authority at the same numeric version', async () => {
  const sources = directory()
  const [{ invitation }] = await sources.list()
  expect(await readInvitations('recipient', { view: 'inbox' }, sources, 1)).toMatchObject({
    rows: [{ canAccept: true }],
  })
  const record = vi.fn()
  const joinAccount = vi.fn(() => Promise.resolve(true))
  sources.ownership.mockResolvedValue({ ...owner, id: 'organization:b' })
  expect(
    await changeAccessInvitation(
      'recipient',
      { action: 'accept', id: 'id', attempt: 'a' },
      invitation,
      2,
      {
        ...sources,
        record,
        joinAccount,
        permitsDirectRole: () => false,
        usedAttempt: () => Promise.resolve(false),
        publishAccessChange: vi.fn(),
        acceptRepository: () => Promise.resolve({ status: 'forbidden' }),
      },
    ),
  ).toEqual({ status: 'conflict' })
  expect(joinAccount).not.toHaveBeenCalled()
  expect(record).toHaveBeenCalledExactlyOnceWith(
    {
      ...invitation,
      state: 'failed',
      reason: 'authority-or-target-changed',
      updatedAt: 2,
    },
    undefined,
  )
})
