import * as v from 'valibot'
import { expect, test, vi } from 'vitest'
import {
  changeAccessInvitation,
  readInvitations,
} from '../../src/contexts/governance/iam/contracts/application.ts'
import type {
  InvitationCommand,
  InvitationQuery,
} from '../../src/contexts/governance/iam/contracts/application.ts'
import type { AccessInvitation } from '../../src/contexts/governance/iam/contracts/index.ts'
import { manageInvitationContract } from '../../src/contexts/governance/iam/contracts/operations/invitation/manage-invitation.contract.ts'
import { readInvitationsContract } from '../../src/contexts/governance/iam/contracts/operations/invitation/read-invitations.contract.ts'

const ownerId = 'organization:aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const target = { ownerId, repositoryId: 'project' }
const attempt = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
const next = 'cccccccc-cccc-cccc-cccc-cccccccccccc'
const id = 'd'.repeat(64)
const token = 'e'.repeat(64)
const send = { action: 'send', target, uid: 'guest', attempt, role: 'read' } as const
const accept = { action: 'accept', id, attempt } as const
const revoke = { action: 'revoke', id, attempt } as const
const issue = { action: 'create-link', token, target, attempt } as const
const preview = { action: 'preview-link', token } as const
const redeem = { action: 'redeem-link', token } as const
const live = { status: 'ok', version: 7, ownerGeneration: 3, name: 'Visible', archived: false }

type Transaction = Parameters<typeof changeAccessInvitation>[4]

// One stored invitation per history. The ports expose requested effects, not a database commit.
function history() {
  let stored: AccessInvitation | undefined
  const sources = {
    inspect: vi.fn<Transaction['inspect']>((actor: string) =>
      Promise.resolve(actor === 'owner' ? live : { status: 'forbidden' }),
    ),
    ownership: () =>
      Promise.resolve({ id: ownerId, version: 5, directOwners: ['owner'], members: ['owner'] }),
    userExists: vi.fn<Transaction['userExists']>(() => Promise.resolve(true)),
    permitsDirectRole: () => true,
    usedAttempt: vi.fn<Transaction['usedAttempt']>(() => Promise.resolve(false)),
    joinAccount: vi.fn<Transaction['joinAccount']>(() => Promise.resolve(true)),
    acceptRepository: vi.fn<Transaction['acceptRepository']>(() =>
      Promise.resolve({ status: 'ok' }),
    ),
    record: vi.fn<Transaction['record']>((value: AccessInvitation) => {
      stored = value
    }),
    publishAccessChange: vi.fn<Transaction['publishAccessChange']>(),
  }
  async function run(subject: string, command: InvitationCommand, now = 2) {
    expect(v.parse(manageInvitationContract.input, command)).toEqual(command)
    const result = await changeAccessInvitation(
      subject,
      command,
      () => Promise.resolve(stored),
      now,
      sources,
    )
    expect(v.parse(manageInvitationContract.outputFor(command), result)).toEqual(result)
    return result
  }
  return { ...sources, run }
}

test('a replacement after failed delivery fences stale revocation and duplicate attempts', async () => {
  const tx = history()
  tx.userExists.mockResolvedValueOnce(false)
  expect(await tx.run('owner', send)).toEqual({ status: 'ok' })
  const failed = expect.objectContaining({
    state: 'failed',
    reason: 'recipient-unregistered',
    attempt,
  })
  expect(tx.record).toHaveBeenCalledExactlyOnceWith(failed, undefined)
  expect(tx.publishAccessChange).toHaveBeenCalledExactlyOnceWith(ownerId)
  expect(await tx.run('owner', { ...send, role: 'write' })).toEqual({ status: 'conflict' })
  const resend = { ...send, previous: attempt, attempt: next }
  tx.usedAttempt.mockResolvedValueOnce(true)
  expect(await tx.run('owner', resend)).toEqual({ status: 'conflict' })
  expect(tx.record).toHaveBeenCalledTimes(1)
  expect(await tx.run('owner', resend)).toEqual({ status: 'ok' })
  expect(tx.record).toHaveBeenLastCalledWith(
    expect.objectContaining({ state: 'pending', attempt: next }),
    failed,
  )
  const current = { ...revoke, attempt: next }
  expect(await tx.run('guest', current)).toEqual({ status: 'forbidden' })
  expect(await tx.run('owner', revoke)).toEqual({ status: 'conflict' })
  expect(tx.record).toHaveBeenCalledTimes(2)
  expect(await tx.run('owner', current, 3)).toEqual({ status: 'ok' })
  expect(await tx.run('owner', current, 4)).toEqual({ status: 'ok' })
  expect(await tx.run('guest', { ...accept, attempt: next }, 5)).toEqual({ status: 'conflict' })
  expect(tx.record).toHaveBeenCalledTimes(3)
  expect(tx.record).toHaveBeenLastCalledWith(
    expect.objectContaining({ state: 'revoked', updatedAt: 3 }),
    undefined,
  )
  expect(tx.publishAccessChange).toHaveBeenCalledTimes(5)
  expect(tx.acceptRepository).not.toHaveBeenCalled()
})

test('account acceptance retries a rejected join and never grants again for the receipt', async () => {
  const tx = history()
  expect(
    await tx.run('owner', { action: 'send', target: { ownerId }, uid: 'guest', attempt }),
  ).toEqual({ status: 'ok' })
  expect(await tx.run('other', accept)).toEqual({ status: 'forbidden' })
  tx.joinAccount.mockResolvedValueOnce(false)
  expect(await tx.run('guest', accept)).toEqual({ status: 'conflict' })
  expect(tx.record).toHaveBeenCalledTimes(1)
  expect(tx.publishAccessChange).toHaveBeenCalledTimes(2)
  expect(await tx.run('guest', accept, 3)).toEqual({ status: 'ok' })
  expect(await tx.run('guest', accept, 4)).toEqual({ status: 'ok' })
  expect(await tx.run('owner', revoke, 5)).toEqual({ status: 'conflict' })
  expect(tx.joinAccount.mock.calls).toEqual([
    [ownerId, 'guest', 5],
    [ownerId, 'guest', 5],
  ])
  expect(tx.record).toHaveBeenCalledTimes(2)
  expect(tx.record).toHaveBeenLastCalledWith(
    expect.objectContaining({ state: 'accepted', updatedAt: 3 }),
    undefined,
  )
  expect(tx.publishAccessChange).toHaveBeenCalledTimes(4)
})

test('a repository link admits one holder and replays only the receipt after authority loss', async () => {
  const tx = history()
  expect(await tx.run('other', issue)).toEqual({ status: 'forbidden' })
  tx.inspect.mockResolvedValueOnce({ ...live, archived: true })
  expect(await tx.run('owner', issue)).toEqual({ status: 'forbidden' })
  expect(tx.record).not.toHaveBeenCalled()
  expect(await tx.run('owner', issue)).toEqual({ status: 'ok' })
  expect(await tx.run('owner', issue)).toEqual({ status: 'ok' })
  const expiresAt = 604800002
  expect(await tx.run('guest', preview)).toEqual({
    status: 'ok',
    ...target,
    name: 'Visible',
    expiresAt,
  })
  for (const principal of ['owner', ownerId]) {
    expect(await tx.run(principal, redeem)).toEqual({ status: 'forbidden' })
  }
  tx.userExists.mockResolvedValueOnce(false)
  expect(await tx.run('missing', redeem)).toEqual({ status: 'forbidden' })
  expect(tx.acceptRepository).not.toHaveBeenCalled()
  expect(tx.record).toHaveBeenCalledTimes(1)
  expect(tx.publishAccessChange).toHaveBeenCalledExactlyOnceWith(ownerId)
  const receipt = { status: 'ok', ...target, accepted: true }
  expect(await tx.run('guest', redeem, 3)).toEqual(receipt)
  tx.inspect.mockResolvedValue({ status: 'forbidden' })
  expect(await tx.run('guest', redeem, 4)).toEqual(receipt)
  expect(await tx.run('guest', preview, 4)).toEqual(receipt)
  expect(await tx.run('other', redeem, 4)).toEqual({ status: 'conflict' })
  expect(tx.acceptRepository).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ uid: 'guest', ownerGeneration: 3 }),
    target.repositoryId,
    7,
  )
  expect(tx.record).toHaveBeenCalledTimes(2)
  expect(tx.publishAccessChange.mock.calls).toEqual([[ownerId], [ownerId], ['guest']])
})

test('a preview may not consume a stale or expired link', async () => {
  const tx = history()
  expect(await tx.run('owner', issue)).toEqual({ status: 'ok' })
  tx.inspect.mockResolvedValueOnce({ ...live, ownerGeneration: 4 })
  expect(await tx.run('guest', preview, 3)).toEqual({ status: 'conflict' })
  expect(await tx.run('guest', preview, 604800002)).toEqual({ status: 'conflict' })
  expect(tx.record).toHaveBeenCalledTimes(1)
  expect(tx.publishAccessChange).toHaveBeenCalledExactlyOnceWith(ownerId)
  expect(tx.acceptRepository).not.toHaveBeenCalled()
})

test('the same directory isolates inbox recipients and repository governance across expiry', async () => {
  const invitation: AccessInvitation = {
    ...target,
    uid: 'guest',
    attempt,
    inviter: 'owner',
    createdAt: 1,
    updatedAt: 1,
    expiresAt: 10,
    ownerGeneration: 3,
    state: 'pending',
  }
  const rows = [
    { id, invitation },
    { id: 'another-recipient', invitation: { ...invitation, uid: 'other' } },
    {
      id: 'another-repository',
      invitation: { ...invitation, repositoryId: 'elsewhere', uid: 'other' },
    },
    { id: 'another-owner', invitation: { ...invitation, ownerId: 'other', uid: 'other' } },
  ]
  const sources = {
    ...history(),
    list: vi.fn(() => Promise.resolve(rows)),
    collaborators: vi.fn(() => Promise.resolve([])),
    organizations: () => Promise.resolve([]),
  }
  async function query(subject: string, input: InvitationQuery, now: number) {
    expect(v.parse(readInvitationsContract.input, input)).toEqual(input)
    const result = await readInvitations(subject, input, sources, now)
    expect(v.parse(readInvitationsContract.output, result)).toEqual(result)
    return result
  }
  const inbox = { view: 'inbox' } as const
  const governance = { view: 'governance', target } as const
  expect(await query('guest', inbox, 8)).toMatchObject({
    rows: [{ id, canAccept: true, targetName: 'Visible' }],
  })
  sources.userExists.mockResolvedValueOnce(false)
  expect(await query('guest', inbox, 9)).toEqual({
    status: 'ok',
    rows: [{ id, invitation, canAccept: false }],
    outside: [],
  })
  expect(await query('guest', inbox, 10)).toEqual({
    status: 'ok',
    rows: [{ id, invitation: { ...invitation, state: 'expired' }, canAccept: false }],
    outside: [],
  })
  expect(invitation.state).toBe('pending')
  expect(await query('guest', governance, 11)).toEqual({ status: 'forbidden' })
  expect(sources.list).toHaveBeenCalledTimes(3)
  expect(await query('owner', governance, 11)).toMatchObject({
    rows: [{ id }, { id: 'another-recipient' }],
    outside: [],
  })
  expect(sources.collaborators).not.toHaveBeenCalled()
  expect(sources.record).not.toHaveBeenCalled()
  expect(sources.publishAccessChange).not.toHaveBeenCalled()
})
