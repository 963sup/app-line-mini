/*
# LINE 操作、身分與來源決策

## Purpose

驗證群組設定、簽到簽退與摘要訂閱的公開入口。操作名稱保留相容性，權威依實際決策分配。

## Scope

十二個 RPC 動作及一個 HTTP 相容入口。以合成 principal、記憶體 Port 和框架註冊替身執行原始驗證器、處理函式與來源決策。

## Laws

### LINE-ACTOR-01

身分綁定若有提供就必須符合登入者。摘要操作必須提供綁定。身分衝突不得讀取受保護資料或產生寫入。

## Authority

[操作清冊](../../development/operations.md) · [群組互動](../../design/line/group/interaction.md) · [Human 與 Intangible](../../../src/contexts/resource/ports.md)

## Invariants

下表每列以 LINE-ACTOR-01 為共同條件。最後一欄是同檔的行為案例，涵蓋該條件以外的來源規則。

| Operation 或 HTTP 路徑 | 來源不變量 | 驗證案例 |
| --- | --- | --- |
| interaction.groupBinding.bind | 重複有效綁定不得建立第二筆 | binding lifecycle |
| interaction.groupBinding.inspect | 只列目前歸屬世代 | binding lifecycle |
| interaction.groupBinding.setState | 同狀態重送不增加異動 | binding lifecycle |
| interaction.groupBinding.setCapability | 同能力重送不增加異動 | binding lifecycle |
| interaction.groupBinding.remove | 移除後不可見，再移除回報不存在 | binding lifecycle |
| repository.activity.checkIn | 相同意圖只產生一次簽到 | participation lifecycle |
| repository.activity.checkOut | 只結束本人有效場次一次 | participation lifecycle |
| repository.activity.list | 一般成員查詢限定本人 | participation lifecycle |
| repository.activity.participation | 參與者與日統計共用本人範圍 | participation lifecycle |
| conversation.digestSubscription.read | 讀取不改版本 | digest lifecycle |
| conversation.digestSubscription.subscribe | 相同重送不重排，舊版本衝突 | digest lifecycle |
| conversation.digestSubscription.cancel | 取消後讀回無下一次，重送不增版 | digest lifecycle |
| POST /api/line/group-notifications | Project 保留相容路徑，其餘具名設定沿用 IAM | compatibility |

## State Transitions

綁定、停用、移除。建立及結束場次。訂閱、取消並重讀版本。

## Edge Cases

失效世代、身分不符、錯誤場次、過期訂閱與無效請求。

## Counterexamples

校準將錯誤主體改成允許。各入口另驗證拒絕後沒有來源效果。

## Known Limitations

來源資格以測試資料提供。不涵蓋實際登入、框架網路傳輸、Firestore 並行交易、LINE 派送或裝置。身分法則的變異範圍限共用判定，其他案例屬入口整合測試。

## Unresolved Design Decisions

本範圍無待決事項。
*/
import { beforeEach, expect, it, vi } from 'vitest'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import {
  matchesExpectedSubject,
  matchesRequiredSubject,
} from '../../../src/core/authorization/expected-subject.ts'
import { transactionScopeBrand } from '../../../src/core/transaction/scope.ts'
import {
  manageLineGroup,
  manageRepositoryGroupNotification,
} from '../../../src/contexts/iam/application/commands/ownership/manage-line-group.ts'
import type { GroupBinding } from '../../../src/contexts/iam/domain/ownership/resource-group.ts'
import type { GroupSettingsCommand } from '../../../src/contexts/iam/application/commands/ownership/manage-line-group.ts'
import { operateParticipation } from '../../../src/contexts/resource/application/commands/human/operate-participation.ts'
import type { CheckInSession } from '../../../src/contexts/resource/domain/human/participation.ts'
import { manageDigestSubscription } from '../../../src/contexts/resource/application/commands/intangible/conversation/operate-conversation.ts'
import { decideDigestSubscription } from '../../../src/contexts/resource/domain/intangible/daily-digest/digest-subscription.ts'
import type { Conversation } from '../../../src/contexts/resource/domain/intangible/conversation/conversation.ts'
import { run as bindingHandler } from '../../../src/routes/functions/iam/ownership/manage-group-binding.functions.ts'
import { run as digestHandler } from '../../../src/routes/functions/repository/digest-subscription/digest-subscription.functions.ts'
import { repositoryActivity } from '../../../src/routes/functions/repository/activity/repository-activity.functions.ts'
import { groupNotificationSettings } from '../../../src/routes/api/handlers/line/group-notifications/group-notifications.http.server.ts'

const law = 'LINE-ACTOR-01'
type Case = { value?: string; optional: boolean; required: boolean }
oracleProperty<Case, unknown>({
  id: law,
  owns: [
    'src/core/authorization/expected-subject.ts#matchesExpectedSubject',
    'src/core/authorization/expected-subject.ts#matchesRequiredSubject',
  ],
  law: {
    statement: 'Optional and required actor bindings preserve identity',
    authority: 'docs/development/operations.md',
    limits: 'Verified principal supplied',
  },
  histories: [
    { optional: true, required: false },
    { value: 'viewer', optional: true, required: true },
    { value: 'other', optional: false, required: false },
    { value: '', optional: false, required: false },
  ],
  label: (s) => JSON.stringify(s),
  model: ({ optional, required }) => [optional, required],
  driver({ value }, observe) {
    observe('actor', [
      matchesExpectedSubject('viewer', value),
      matchesRequiredSubject('viewer', value),
    ])
  },
  check: (_, trace, expected) =>
    differs('actor', law, trace, [{ checkpoint: 'actor', value: expected }]) ?? pass,
  calibrations: [
    {
      name: 'wrong actor accepted',
      law,
      history: { enumerated: 2 },
      corrupt: () => [{ checkpoint: 'actor', value: [true, true] }],
    },
  ],
})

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
vi.mock('../../../src/infrastructure/http/middleware/server-function-middleware.ts', () => ({
  operationResponse: {},
}))
vi.mock('../../../src/bootstrap/index.server.ts', () => ({
  withPrincipal: (
    _: unknown,
    data: unknown,
    call: (p: { subject: string }, v: unknown) => unknown,
  ) => call({ subject: 'viewer' }, data),
}))
vi.mock(
  '../../../src/bootstrap/operations/account/index.server.ts',
  () =>
    import('../../../src/bootstrap/operations/account/group-binding/manage-group-binding.server.ts'),
)
vi.mock(
  '../../../src/bootstrap/operations/line-messaging/line-group-notifications.server.ts',
  () => ({
    operateGroupSettings: (actor: string, cmd: GroupSettingsCommand) => state.settings(actor, cmd),
  }),
)
vi.mock('../../../src/bootstrap/operations/line-messaging/index.server.ts', () => ({
  operateGroupSettings: (actor: string, cmd: GroupSettingsCommand) => state.settings(actor, cmd),
}))
vi.mock('../../../src/bootstrap/operations/repository/index.server.ts', () => ({
  performActivity: (
    { subject }: { subject: string },
    data: Parameters<typeof operateParticipation>[1],
  ) => state.activitySource(subject, data),
}))
vi.mock('../../../src/bootstrap/operations/content/index.server.ts', () => ({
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
const inspect = { resource, action: 'inspect' }
const create = { ...scope, action: 'bind' }
const disable = { ...scope, action: 'set-state', enabled: false }
const enable = { ...scope, action: 'set-capability', capability: 'check-in-out', enabled: true }
const remove = { ...scope, action: 'remove' }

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
    routes.push(cmd.kind === 'legacy' ? 'legacy' : cmd.data.resource.kind)
    return cmd.kind === 'legacy'
      ? manageRepositoryGroupNotification(cmd.data, actor, target, port, 10)
      : manageLineGroup(cmd.data, actor, target, port, 10)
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
    removed: [],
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
  await expect(bind(project)).rejects.toThrow()
  expect(await post(project, 200)).toMatchObject({ status: 'ok', bindings: [] })
  expect(await post(create, 200)).toEqual(ok)
  expect(await post(create, 409)).toEqual(conflict)
  expect(await post(inspect, 200)).toEqual(await bind(inspect))
  expect(await post({ ...inspect, expectedSubject: 'other' }, 403)).toEqual(forbidden)
  expect(await post({ ...create, groupId: 'bad' }, 400)).toEqual({ status: 'invalid' })
  expect(await post({ repositoryId: id, action: 'inspect' }, 200)).toMatchObject({
    state: 'unbound',
  })
  expect(state.routes).toEqual([
    'Project',
    'Repository',
    'Repository',
    'Repository',
    'Repository',
    'legacy',
  ])
  expect(state.changes).toEqual(['bind'])
})
