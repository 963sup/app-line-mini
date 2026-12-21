import { expect, it, vi } from 'vitest'
import {
  commitGroupCheckIn,
  listGroupResources,
  manageGroupSettings,
  permitsWork,
} from '../../src/contexts/communication/contracts/channel-application.api.ts'
import type { GroupBinding } from '../../src/contexts/communication/contracts/channel-persistence.api.ts'
import type { GroupCheckInIntent } from '../../src/contexts/communication/contracts/channel-public.api.ts'
import { advanceWork } from '../../src/contexts/communication/domain/channel-group-binding-group-work.policy.ts'
import type {
  GroupWork,
  WorkChange,
} from '../../src/contexts/communication/domain/channel-group-binding-group-work.policy.ts'

it('requires a complete report before delivery and prevents skipped or duplicated reviews', () => {
  const run = (
    current: GroupWork | undefined,
    step: WorkChange['step'],
    version: number,
    percent?: number,
  ) => advanceWork(current, { step, version, percent, revision: 'r', note: 'ok' }, 'u', 123)
  const initial = run(undefined, 'report', 0, 80)
  expect(run(initial, 'deliver', 1)).toBeUndefined()
  expect(run(initial, 'report', 1, 101)).toBeUndefined()
  const ready = run(initial, 'report', 1, 100)
  const sent = run(ready, 'deliver', 2)
  expect(run(sent, 'accept', 3)).toBeUndefined()
  expect(run(sent, 'check', 2)).toBeUndefined()
  const approved = run(sent, 'check', 3)
  expect(run(approved, 'return', 4)?.stage).toBe('reported')
  expect(run(approved, 'accept', 4)).toMatchObject({ stage: 'accepted', version: 5 })
})

it('uses live repository rights and prevents a writer from reviewing or accepting work', () => {
  const writer = {
    canRead: true,
    canWrite: true,
    canMaintain: false,
    canManageAccess: false,
    archived: false,
  }
  expect(permitsWork(writer, 'report')).toBe(true)
  expect(permitsWork(writer, 'check')).toBe(false)
  expect(permitsWork({ ...writer, canMaintain: true }, 'check')).toBe(true)
  expect(permitsWork({ ...writer, canMaintain: true }, 'accept')).toBe(false)
  expect(permitsWork({ ...writer, canManageAccess: true }, 'accept')).toBe(true)
  expect(permitsWork({ ...writer, archived: true }, 'deliver')).toBe(false)
  expect(permitsWork({ ...writer, canRead: false })).toBe(false)
})

it('rereads repository grants and binding generation before revealing a name or recording work', async () => {
  const resource = { kind: 'Repository', id: 'repo' } as const
  const groupId = 'group'
  const actor = 'writer'
  const binding = {
    resource,
    groupId,
    subject: 'manager',
    ownerId: 'owner',
    incarnation: '2',
    state: 'active' as const,
    capturedAt: 1,
    activatedAt: 2,
    capabilities: {},
    revision: 'r',
  }
  const access = {
    ownerId: 'owner',
    ownerGeneration: 2,
    publicSummary: false,
    archived: false,
    canRead: true,
    canWrite: true,
    canMaintain: false,
    canManageAccess: false,
  }
  const change: WorkChange = {
    step: 'report',
    note: 'ready',
    percent: 100,
    version: 0,
    revision: 'r',
  }
  let present = true
  const writes: Array<unknown> = []
  const store: Parameters<typeof manageGroupSettings>[2] &
    Parameters<typeof listGroupResources>[3] = {
    forGroup: () => Promise.resolve([binding]),
    bindings: () => Promise.resolve([binding]),
    isPresent: () => Promise.resolve(present),
    update: (next, renew) => writes.push([next.work, renew]),
    recordChange: (input, by, owner, time) => writes.push([input, by, owner, time]),
    bind: () => Promise.reject(Error('unexpected bind')),
    remove: () => {
      throw Error('unexpected remove')
    },
  }
  let names = 0
  const sources = {
    workAccess: (id: string, who: string) =>
      Promise.resolve(id === resource.id && who === actor ? access : undefined),
    resolve: () => Promise.resolve({ status: 'forbidden' as const }),
    project: () => Promise.resolve(undefined),
    repositorySummary: () => {
      names++
      return Promise.resolve({ name: 'private' })
    },
    now: () => 42,
    canEnableGroupCheckIn: () => false,
    eligibleForGroupDelivery: () => false,
  }
  const list = (work = true) => listGroupResources(actor, groupId, work, store, sources)
  const run = (proposal: WorkChange) =>
    manageGroupSettings(
      actor,
      { kind: 'work', data: { action: 'group-work', groupId, resource, change: proposal } },
      store,
      sources,
    )
  expect((await list(false)).rows).toEqual([])
  access.ownerGeneration = 3
  expect((await list()).rows).toEqual([])
  expect((await run(change)).status).toBe('not-found')
  access.ownerGeneration = 2
  access.canRead = false
  expect((await list()).rows).toEqual([])
  expect(names).toBe(0)
  expect((await run(change)).status).toBe('forbidden')
  access.canRead = true
  present = false
  expect((await list()).rows).toEqual([{ resource, name: 'private', active: false }])
  expect((await run(change)).status).toBe('not-found')
  present = true
  expect((await list()).rows).toEqual([{ resource, name: 'private', active: true }])
  access.canWrite = false
  expect((await run(change)).status).toBe('forbidden')
  access.canWrite = true
  expect((await run({ ...change, step: 'check' })).status).toBe('forbidden')
  expect((await run({ ...change, revision: 'old' })).status).toBe('conflict')
  expect((await run({ ...change, version: 1 })).status).toBe('conflict')
  expect(writes).toEqual([])
  expect((await run(change)).status).toBe('ok')
  expect(writes).toEqual([
    [
      { stage: 'reported', note: 'ready', percent: 100, by: actor, updatedAt: 42, version: 1 },
      false,
    ],
    [{ action: 'group-work', groupId, resource, change }, actor, 'owner', 42],
  ])
})

it('records Channel interactions once and only delegates an authorized, unambiguous break', async () => {
  const ownerId = 'organization:10000000-0000-4000-8000-000000000001'
  const resource = { kind: 'Repository', id: 'repo' } as const
  const row: GroupBinding = {
    resource,
    ownerId,
    incarnation: '2',
    subject: 'manager',
    revision: 'binding',
    groupId: 'group',
    state: 'active',
    capturedAt: 1,
    activatedAt: 2,
    capabilities: { 'check-in-out': 3 },
  }
  const input = { eventId: 'event', groupId: 'group', subject: 'worker', occurredAt: 3 }
  const access = { ownerId, ownerGeneration: 2, archived: false }
  const forGroup = vi.fn<() => Promise<Array<GroupBinding>>>()
  const authorize = vi.fn<() => Promise<typeof access | undefined>>()
  const record = vi.fn<Parameters<typeof commitGroupCheckIn>[2]['record']>()
  const perform = vi.fn(() => Promise.resolve({ status: 'started', event: 'workforce-event' }))
  const stageReply = vi.fn<Parameters<typeof commitGroupCheckIn>[2]['stageReply']>(
    (_result, revisions) => (revisions.length ? 'reply' : undefined),
  )
  const ports = {
    forGroup,
    authorize,
    exists: () => Promise.resolve(false),
    isPresent: () => Promise.resolve(true),
    record,
    break: perform,
    stageReply,
  }
  const command: GroupCheckInIntent = { capability: 'check-in-out', action: 'break' }
  const run = async (
    rows: Array<GroupBinding>,
    status: string,
    revisions: Array<string> = [],
    scope: typeof access | null = access,
    action = command.action,
    present = true,
  ) => {
    vi.clearAllMocks()
    forGroup.mockResolvedValue(rows)
    authorize.mockResolvedValue(scope ?? undefined)
    const result = await commitGroupCheckIn({ ...command, action }, input, {
      ...ports,
      authorize,
      isPresent: () => Promise.resolve(present),
    })
    expect(record).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ...input, action, result: status }),
    )
    expect(stageReply).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ status }),
      revisions,
    )
    if (status === 'started') {
      expect(perform).toHaveBeenCalledExactlyOnceWith(
        resource.id,
        ownerId,
        access,
        input.subject,
        input.occurredAt,
      )
      expect(result).toEqual({ replyId: 'reply', event: 'workforce-event' })
    } else {
      expect(perform).not.toHaveBeenCalled()
      expect(result).toEqual({ replyId: revisions.length ? 'reply' : undefined, event: undefined })
    }
  }
  await run([{ ...row, groupId: 'wrong' }], 'unbound')
  await run([{ ...row, activatedAt: 4 }], 'disabled')
  await run([{ ...row, state: 'disabled' }], 'disabled')
  await run([row], 'disabled', [], access, 'break', false)
  await run([{ ...row, incarnation: '1' }], 'forbidden')
  await run([row], 'forbidden', [], null)
  await run([row], 'forbidden', [], { ...access, archived: true })
  await run([row], 'forbidden', [], { ...access, ownerId: 'other' })
  // A malformed duplicate can never lend its revision to the selected binding.
  await run(
    [
      { ...row, revision: '' },
      { ...row, state: 'disabled', revision: 'other' },
    ],
    'forbidden',
  )
  await run(
    [row, { ...row, resource: { ...resource, id: 'other' }, revision: 'other' }],
    'ambiguous',
    ['binding', 'other'],
  )
  await run([row], 'open-app', ['binding'], access, 'check-in')
  await run([row], 'started', ['binding'])
  vi.clearAllMocks()
  await commitGroupCheckIn(command, { ...input, subject: null }, ports)
  expect(record).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ subject: null, result: 'unauthenticated' }),
  )
  for (const fn of [forGroup, authorize, perform]) expect(fn).not.toHaveBeenCalled()
  vi.clearAllMocks()
  expect(
    await commitGroupCheckIn(command, input, { ...ports, exists: () => Promise.resolve(true) }),
  ).toBeUndefined()
  for (const fn of [forGroup, authorize, perform, record, stageReply])
    expect(fn).not.toHaveBeenCalled()
})
