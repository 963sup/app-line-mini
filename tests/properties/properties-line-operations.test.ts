import { changeBinding } from '../../src/contexts/communication/domain/channel-group-binding-resource-group.aggregate.ts'
import { isLineCapabilityActiveAt } from '../../src/contexts/communication/domain/channel-group-binding-active-line-capability.policy.ts'
import { beforeEach, expect, it, vi } from 'vitest'
import { transactionScopeBrand } from '../../src/core/transaction/transaction-scope.core.ts'
import { manageLineGroup } from '../../src/contexts/communication/application/channel-manage-line-group.command.ts'
import type { GroupBinding } from '../../src/contexts/communication/domain/channel-group-binding-resource-group.aggregate.ts'
import type { GroupSettingsCommand } from '../../src/contexts/communication/application/channel-manage-line-group.command.ts'
import { operateParticipation } from '../../src/contexts/operations/application/workforce-operate-participation.command.ts'
import type { CheckInSession } from '../../src/contexts/operations/domain/workforce-attendance-participation.aggregate.ts'
import { manageDigestSubscription } from '../../src/contexts/communication/application/channel-operate-conversation.command.ts'
import { decideDigestSubscription } from '../../src/contexts/communication/domain/notification-daily-digest-digest-subscription.entity.ts'
import type { Conversation } from '../../src/contexts/communication/domain/channel-conversation.aggregate.ts'
import { run as bindingHandler } from '../../src/contexts/communication/adapters/inbound/functions/iam/ownership/manage-group-binding.functions.ts'
import { run as digestHandler } from '../../src/contexts/collaboration/adapters/inbound/functions/repository/digest-subscription/digest-subscription.functions.ts'
import { repositoryActivity } from '../../src/contexts/collaboration/adapters/inbound/functions/repository/activity/repository-activity.functions.ts'
import { groupNotificationSettings } from '../../src/contexts/communication/adapters/inbound/http/line/group-notifications/group-notifications.http.server.ts'

// Capture the actual server validator and handler without a browser or network.
vi.mock('@tanstack/react-start', () => ({
  createServerFn: () => ({
    middleware() {
      return this
    },
    validator(parse: (v: unknown) => unknown) {
      return {
        handler: (handle: (v: { data: unknown }) => unknown) => async (data: unknown) =>
          await handle({ data: parse(data) }),
      }
    },
  }),
}))
vi.mock('@tanstack/react-start/server', () => ({
  getRequest: () => new Request('https://example.test/'),
}))
vi.mock(
  '../../src/infrastructure/http/middleware/http-server-function-middleware.adapter.ts',
  () => ({
    operationResponse: {},
  }),
)
vi.mock('../../src/bootstrap/bootstrap-public.server.ts', () => ({
  withPrincipal: (
    _: unknown,
    data: unknown,
    call: (p: { subject: string }, v: unknown) => unknown,
  ) => call({ subject: 'viewer' }, data),
}))
vi.mock(
  '../../src/bootstrap/operations/account/account-public.server.ts',
  () =>
    import('../../src/bootstrap/operations/account/group-binding/account-manage-group-binding.server.ts'),
)
vi.mock(
  '../../src/bootstrap/operations/line-messaging/line-messaging-line-group-notifications.server.ts',
  () => ({
    operateGroupSettings: (actor: string, cmd: GroupSettingsCommand) => state.settings(actor, cmd),
  }),
)
vi.mock('../../src/bootstrap/operations/line-messaging/line-messaging-public.server.ts', () => ({
  operateGroupSettings: (actor: string, cmd: GroupSettingsCommand) => state.settings(actor, cmd),
}))
vi.mock('../../src/bootstrap/operations/repository/repository-public.server.ts', () => ({
  performActivity: (
    { subject }: { subject: string },
    data: Parameters<typeof operateParticipation>[1],
  ) => state.activitySource(subject, data),
}))
vi.mock('../../src/bootstrap/operations/content/content-public.server.ts', () => ({
  operateDigestSubscription: (
    { subject }: { subject: string },
    data: Parameters<typeof manageDigestSubscription>[1],
  ) => state.digestSource(subject, data),
}))
type Call = (data: unknown) => Promise<unknown>
const bind = bindingHandler as unknown as Call
const activity = repositoryActivity as unknown as Call
const digest = digestHandler as unknown as Call
const id = '10000000-0000-4000-8000-000000000001'
const resource = { kind: 'Repository', id } as const
const groupId = 'C' + 'a'.repeat(32)
const subject = 'viewer'
const ownerId = 'organization:' + id
const scope = { resource, groupId }
const destination = 'U' + '1'.repeat(32)
const recipient = 'U' + '2'.repeat(32)
const plan = { ...scope, subject, destination }
const request = { ownerId, repositoryId: id, expectedSubject: subject }
const location = { latitude: 25, longitude: 121, capturedAt: 1000, accuracy: 1 }
const sessionId = 'a'.repeat(64)
const start = { ...request, action: 'check-in', requestId: id, location }
const stop = { ...start, action: 'check-out', sessionId, requestId: id.slice(0, -1) + '2' }
const subscribe = {
  ...plan,
  action: 'subscribe',
  policyId: id,
  version: 0,
  recipient,
  notice: 'daily',
}
const cancel = { ...plan, action: 'cancel', policyId: id, version: 1 }
const read = { ...plan, action: 'read' }
const ok = { status: 'ok' }
const forbidden = { status: 'forbidden' }
const conflict = { status: 'conflict' }
const inspect = { expectedSubject: subject, resource, action: 'inspect' }
const create = { expectedSubject: subject, ...scope, action: 'bind' }
const disable = { expectedSubject: subject, ...scope, action: 'set-state', enabled: false }
const enable = {
  expectedSubject: subject,
  ...scope,
  action: 'set-capability',
  capability: 'check-in-out',
  enabled: true,
}
const remove = { expectedSubject: subject, ...scope, action: 'remove' }

function fixture() {
  const rows: Array<GroupBinding> = []
  const changes: Array<string> = []
  const target = { ownerId, incarnation: 'current', allowed: ['check-in-out' as const] }
  const port: Parameters<typeof manageLineGroup>[3] = {
    bindings: (r) =>
      Promise.resolve(rows.filter((b) => b.resource.id === r.id && b.resource.kind === r.kind)),
    isPresent: () => Promise.resolve(true),
    bind: (b) => {
      rows.push({ ...b, revision: 'one', state: 'active', activatedAt: 10, capturedAt: 10 })
      return Promise.resolve(true)
    },
    update: (b) => {
      rows[0] = b
    },
    remove: () => {
      rows.shift()
    },
    recordChange: (c) => {
      changes.push(c.action)
    },
  }
  const routes: Array<string> = []
  const settings = (actor: string, cmd: GroupSettingsCommand) => {
    routes.push(cmd.data.resource.kind)
    return manageLineGroup(cmd.data, actor, target, port, 10)
  }
  const sessions: Array<CheckInSession> = []
  const receipts = new Map<string, Record<string, unknown>>()
  const events: Array<string> = []
  const filters: Array<string | undefined> = []
  const access = vi.fn()
  const run: Parameters<typeof operateParticipation>[2]['snapshot'] = (work) => {
    access('participation')
    return work({ [transactionScopeBrand]: true })
  }
  const source = {
    movement: () => Promise.resolve(undefined),
    authorize: () => Promise.resolve(undefined),
    pointer: () =>
      Promise.resolve(
        sessions.some((s) => s.checkedOutAt === undefined)
          ? { ownerId, repositoryId: id, ownerGeneration: 1, sessionId }
          : undefined,
      ),
    session: (_: unknown, key: string) => Promise.resolve(sessions.find((s) => s.id === key)),
  }
  const activitySource = (actor: string, data: Parameters<typeof operateParticipation>[1]) =>
    operateParticipation(actor, data, {
      snapshot: run,
      unitOfWork: { run },
      authorize: () => Promise.resolve({ archived: false, canManage: false, ownerGeneration: 1 }),
      query: () => ({
        ...source,
        list: (f) => {
          filters.push(f.member)
          return Promise.resolve(sessions.filter((s) => s.subject === f.member))
        },
        observations: (f) => {
          filters.push(f.member)
          return Promise.resolve(sessions.filter((s) => s.subject === f.member))
        },
      }),
      command: () => ({
        ...source,
        key: (parts) =>
          parts[0] === 'activity' && parts.at(-1) === id ? sessionId : JSON.stringify(parts),
        receipt: (key) => Promise.resolve(receipts.get(key)),
        fences: () => Promise.resolve([]),
        start: (s) => {
          sessions.push(s)
          return Promise.resolve()
        },
        finish: (key, change) => {
          Object.assign(
            sessions.find((s) => s.id === key)!,
            change,
          )
        },
        record: (e, r) => {
          receipts.set(e.id, r)
          return Promise.resolve()
        },
        movementRecords: () => {
          throw Error('unexpected movement')
        },
        setMovement: () => {
          throw Error('unexpected movement')
        },
      }),
      publish: () => {
        throw Error('record port supplies publication')
      },
      dispatch: (e) => {
        events.push(e.type)
        return Promise.resolve()
      },
      now: () => 1000,
    })
  let record: Conversation = {
    policy: {
      id,
      subject,
      bindingRevision: 'r',
      resource,
      authors: [subject],
      notice: 'notice',
      startedAt: 1,
      expiresAt: 86400000,
    },
    revision: 1,
    messages: [],
    evidenceSequence: 0,
    summary: null,
  }
  const versions: Array<number> = []
  const digestSource = (actor: string, data: Parameters<typeof manageDigestSubscription>[1]) =>
    manageDigestSubscription(actor, data, (cmd) => {
      access('digest')
      if (cmd.action !== 'conversation-set-digest' && cmd.action !== 'conversation-digest-settings')
        throw Error('wrong intent')
      expect(cmd).toMatchObject({ destination, groupId, resource })
      const result = decideDigestSubscription(record, actor, cmd, 1000)
      if ('record' in result && result.record) {
        record = result.record
        versions.push(record.digestVersion!)
        return Promise.resolve(okResult())
      }
      return Promise.resolve(result)
    })
  return {
    access,
    settings,
    activitySource,
    digestSource,
    rows,
    changes,
    routes,
    sessions,
    events,
    filters,
    versions,
    receipts,
  }
}
function okResult() {
  return { status: 'ok' } as const
}
let state: ReturnType<typeof fixture>
beforeEach(() => {
  state = fixture()
})
it('binding lifecycle', async () => {
  expect(await bind(create)).toEqual(ok)
  expect(await bind(create)).toEqual(conflict)
  for (const input of [enable, enable, disable, disable]) expect(await bind(input)).toEqual(ok)
  state.rows.push({ ...state.rows[0], incarnation: 'old', groupId: 'C' + 'b'.repeat(32) })
  expect(await bind(inspect)).toEqual({
    status: 'ok',
    available: ['check-in-out'],
    bindings: [{ groupId, state: 'disabled', present: true, capabilities: ['check-in-out'] }],
  })
  expect(await bind(remove)).toEqual(ok)
  expect(await bind(remove)).toEqual({ status: 'not-found' })
  expect(await bind(inspect)).toMatchObject({ bindings: [] })
  expect(state.changes).toEqual(['bind', 'set-capability', 'set-state', 'remove'])
})
it('reactivation and capability renewal exclude events from older windows', async () => {
  await bind(create)
  const original = state.rows[0]
  const grant = { action: 'set-capability', capability: 'issue-closed', enabled: true } as const
  const on = changeBinding(original, grant, 11)!
  expect(changeBinding(on, grant, 12)).toBeUndefined()
  const off = changeBinding(on, { action: 'set-state', enabled: false }, 13)!
  const active = changeBinding(off, { action: 'set-state', enabled: true }, 14)!
  const removed = changeBinding(active, { ...grant, enabled: false }, 15)!
  const renewed = changeBinding(removed, grant, 16)!
  expect(
    [on, off, active, removed, renewed].map((row) =>
      [10, 11, 13, 14, 15, 16].map((t) => isLineCapabilityActiveAt(row, 'issue-closed', t)),
    ),
  ).toEqual([
    [false, true, true, true, true, true],
    [false, false, false, false, false, false],
    [false, false, false, true, true, true],
    [false, false, false, false, false, false],
    [false, false, false, false, false, true],
  ])
})
it('participation lifecycle', async () => {
  expect(await activity({ ...start, location: null })).toEqual({ status: 'location-required' })
  expect(await activity({ ...start, expectedOwnerGeneration: 0 })).toEqual(conflict)
  for (const input of [start, start]) expect(await activity(input)).toEqual(ok)
  expect(await activity({ ...start, location: { ...location, latitude: 24 } })).toEqual(conflict)
  expect(await activity({ ...stop, sessionId: 'b'.repeat(64) })).toEqual(conflict)
  const list = { ...request, action: 'list', member: 'other' }
  expect(await activity(list)).toMatchObject({
    current: { id: sessionId, subject },
    sessions: [{ id: sessionId, subject }],
  })
  for (const input of [stop, stop]) expect(await activity(input)).toEqual(ok)
  expect(await activity(list)).toMatchObject({ current: null, sessions: [{ checkedOutAt: 1000 }] })
  expect(await activity({ ...list, action: 'participation' })).toEqual({
    status: 'ok',
    participants: [subject],
    calendar: { '1970-01-01': 1 },
  })
  expect(state.filters).toEqual([subject, subject, subject])
  expect(state.events).toEqual(['activity.checked-in', 'activity.checked-out'])
  expect(state.receipts.size).toBe(2)
})
it('digest lifecycle', async () => {
  expect(await digest(read)).toEqual({ ...ok, policyId: id, version: 0, nextAt: null })
  for (const input of [subscribe, subscribe])
    expect(await digest(input)).toEqual({ ...ok, policyId: id, state: 'subscribed' })
  expect(await digest(read)).toEqual({ ...ok, policyId: id, version: 1, nextAt: 10800000 })
  expect(await digest({ ...subscribe, notice: 'changed' })).toEqual(conflict)
  expect(await digest({ ...cancel, version: 0 })).toEqual(conflict)
  for (const input of [cancel, cancel])
    expect(await digest(input)).toEqual({ ...ok, policyId: id, state: 'cancelled' })
  expect(await digest(subscribe)).toEqual(conflict)
  expect(await digest(read)).toEqual({ ...ok, policyId: id, version: 2, nextAt: null })
  expect(state.versions).toEqual([1, 2])
})
it('all twelve RPC actions reject mismatched subjects before source effects', async () => {
  for (const input of [create, inspect, enable, disable, remove])
    expect(await bind({ ...input, expectedSubject: 'other' })).toEqual(forbidden)
  for (const input of [
    start,
    stop,
    { ...request, action: 'list' },
    { ...request, action: 'participation' },
  ])
    expect(await activity({ ...input, expectedSubject: 'other' })).toEqual(forbidden)
  for (const input of [read, subscribe, cancel])
    expect(await digest({ ...input, subject: 'other' })).toEqual(forbidden)
  expect(state.access).not.toHaveBeenCalled()
  expect([
    ...state.routes,
    ...state.filters,
    ...state.events,
    ...state.versions,
    ...state.sessions,
  ]).toEqual([])
})
it('invalid payloads fail before dispatch', async () => {
  await expect(bind({ ...create, expectedSubject: undefined })).rejects.toThrow()
  await expect(bind({ ...create, groupId: 'bad' })).rejects.toThrow()
  await expect(activity({ ...stop, sessionId: 'bad' })).rejects.toThrow()
  await expect(digest({ ...subscribe, notice: ' ' })).rejects.toThrow()
  await expect(digest({ ...read, subject: undefined })).rejects.toThrow()
})
it('compatibility', async () => {
  async function post(input: unknown, status: number) {
    const httpRequest = new Request('https://example.test/api/line/group-notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    const response = await groupNotificationSettings({ request: httpRequest })
    expect(response.status).toBe(status)
    return response.json()
  }
  const project = { ...inspect, resource: { kind: 'Project', id } }
  expect(await bind(project)).toMatchObject({ status: 'ok', bindings: [] })
  expect(await post({ ...project, expectedSubject: undefined }, 400)).toEqual({ status: 'invalid' })
  expect(await post({ ...project, expectedSubject: 'other' }, 403)).toEqual(forbidden)
  expect(await post({ ...project, repositoryId: id }, 400)).toEqual({ status: 'invalid' })
  expect(await post(project, 200)).toMatchObject({ status: 'ok', bindings: [] })
  expect(await post(create, 200)).toEqual(ok)
  expect(await post(create, 409)).toEqual(conflict)
  expect(await post(inspect, 200)).toEqual(await bind(inspect))
  expect(await post({ ...inspect, expectedSubject: 'other' }, 403)).toEqual(forbidden)
  expect(await post({ ...create, groupId: 'bad' }, 400)).toEqual({ status: 'invalid' })
  expect(await post({ repositoryId: id, action: 'inspect' }, 400)).toEqual({ status: 'invalid' })
  expect(state.routes).toEqual([
    'Project',
    'Project',
    'Repository',
    'Repository',
    'Repository',
    'Repository',
  ])
  expect(state.changes).toEqual(['bind'])
})
