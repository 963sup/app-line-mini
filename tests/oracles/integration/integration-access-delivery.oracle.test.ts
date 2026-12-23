/*
# Repository 存取與 LINE 事件處理

## Purpose

保護直接授權的版本判定、事件順序與 LINE 重送分類。

```ts
changeDirectGrant(repository, staleCommand, false, true) // → no write
deliveryRetryKey([id, 'event']) // → same key on replay
linePushFailure(error, sending) // → retryable on temporary failure
selectEvents(payload, subscriptions) // → active matching postbacks in source order
```

## Scope

涵蓋個人庫直接讀寫授權、事件接納及送達重試。這些決策各自驗證，不代表已驗證跨系統交易。

## Laws

### reader

Only a current version may change reader membership. Archived repositories still permit removal. Only a change increments the version.

### delivery

Replays preserve the retry key. Only an accepted-request receipt during sending confirms a duplicate. Temporary failures remain retryable. The retry window ends one minute before the 24-hour key lifetime.

### personal-role

Only a non-owner can receive a personal write grant. A revoked role cannot be restored by an old version. An existing unrelated writer survives.

### grant-boundary

A direct grant cannot redefine ownership, skip user lookup or overflow a revision. None of these attempts writes state.

### admission

Only active postbacks become push commands, preserving source order and event IDs until inbox deduplication.

### GRANT-REMOVAL-01

Removal clears both direct access paths atomically, preserves siblings and never revokes ownership.

## Authority

- reader — Repository direct grant policy and versioned access contract
- delivery — LINE messaging delivery retry protocol
- personal-role — Personal repository role contract and optimistic version checks
- grant-boundary — DirectGrantIntent, changeDirectGrant and core resource version contract
- admission — LINE active and standby modes and selectEvents Batch contract

## Invariants

舊版本不得寫入。只有狀態改變才增加版本。相同重試保留相同識別，已接受的證據必須來自發送階段。

## State Transitions

授予、移除、使用舊版本重播，以及從事件篩選到推播命令的順序均由既有歷程驗證。

## Edge Cases

封存、擁有者、帳號不存在、安全整數上限、standby 事件與缺少收據的重複請求。

## Counterexamples

校準會模擬無效的成員資格、遺失回傳事件或缺少必要證據卻判定已接受的觀測。

## Known Limitations

- reader — One non-owner reader, no roles or inherited grants.
- delivery — HTTP classification and ordered retry keys. Excludes queue time and provider outages.
- personal-role — Personal scope, owner and one target, no inherited team rights.
- grant-boundary — Empty, active personal repository at the initial or final safe revision.
- admission — Recognized private push postbacks. Persistence tested in the emulator.

## Unresolved Design Decisions

現有五項契約沿用原始 ID。其他授權組合與外部服務故障情境仍在範圍外。
*/
import * as grants from '../../../src/contexts/collaboration/domain/repository-grants.policy.ts'
import { selectEvents } from '../../../src/infrastructure/integrations/line/messaging/events/line-events.protocol.ts'
import { HTTPFetchError } from '@line/bot-sdk'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import fc from 'fast-check'
import { changeDirectGrant } from '../../../src/contexts/collaboration/domain/repository-grants.policy.ts'
import {
  deliveryRetryKey,
  linePushFailure,
  lineRetryWindowMs,
} from '../../../src/infrastructure/integrations/line/messaging/delivery/line-retry-protocol.server.ts'

type Step = { grant: boolean; stale: boolean; archived: boolean; exists: boolean }
const grant = { grant: true, stale: false, archived: false, exists: true }
oracleProperty({
  id: 'reader',
  law: {
    statement:
      'Only a current version may change reader membership. Archived repositories still permit removal. Only a change increments the version.',
    authority: 'Repository direct grant policy and versioned access contract',
    limits: 'One non-owner reader, no roles or inherited grants.',
  },
  owns: ['src/contexts/collaboration/domain/repository-grants.policy.ts#changeDirectGrant'],
  histories: {
    arbitrary: fc.array(
      fc.record({
        grant: fc.boolean(),
        stale: fc.boolean(),
        archived: fc.boolean(),
        exists: fc.boolean(),
      }),
      { minLength: 1, maxLength: 12 },
    ),
    fixedSeeds: [42],
    runs: 80,
    constructed: [
      {
        name: 'revoke',
        enters: [],
        build: () => [
          grant,
          grant,
          { ...grant, stale: true, grant: false },
          { ...grant, archived: true, grant: false, exists: false },
        ],
      },
    ],
  },
  model: (steps: Array<Step>) => {
    let member = false,
      version = 0
    return steps.map((s) => {
      const status =
        s.stale || (s.archived && s.grant) ? 'conflict' : s.grant && !s.exists ? 'invalid' : 'ok'
      if (status === 'ok' && member !== s.grant) {
        version++
        member = s.grant
      }
      return [status, member, version]
    })
  },
  driver: (steps, observe) => {
    try {
      let state = { ownerId: 'a', directReaders: new Array<string>(), accessVersion: 0 }
      for (const s of steps) {
        const r = changeDirectGrant(
          { ...state, archived: s.archived },
          {
            uid: 'b',
            version: state.accessVersion + Number(s.stale),
            action: s.grant ? 'grant-direct' : 'revoke-direct',
          },
          false,
          s.exists,
        )
        if (r.status === 'ok' && r.update) state = { ...state, ...r.update }
        observe('access', [r.status, state.directReaders.includes('b'), state.accessVersion])
      }
    } catch (error) {
      observe('threw', error instanceof Error ? error.name : 'unknown')
    }
  },
  check: (_, trace, expected) =>
    differs(
      'access',
      'reader',
      trace.map((t) => t.value),
      expected,
    ) ?? pass,
  calibrations: [
    {
      name: 'lost revocation',
      law: 'reader',
      history: { constructed: 'revoke' },
      corrupt: (trace) => trace.slice(0, -1),
    },
  ],
})

oracleProperty({
  id: 'delivery',
  law: {
    statement:
      'Replays preserve the retry key. Only an accepted-request receipt during sending confirms a duplicate. Temporary failures remain retryable. The retry window ends one minute before the 24-hour key lifetime.',
    authority: 'LINE messaging delivery retry protocol',
    limits: 'HTTP classification and ordered retry keys. Excludes queue time and provider outages.',
  },
  owns: [
    'src/infrastructure/integrations/line/messaging/delivery/line-retry-protocol.server.ts#lineRetryWindowMs',
    'src/infrastructure/integrations/line/messaging/delivery/line-retry-protocol.server.ts#acceptedLineRetry',
    'src/infrastructure/integrations/line/messaging/delivery/line-retry-protocol.server.ts#linePushFailure',
    'src/infrastructure/integrations/line/messaging/delivery/line-retry-protocol.server.ts#deliveryRetryKey',
  ],
  histories: {
    arbitrary: fc.string({ maxLength: 24 }),
    runs: 40,
    fixedSeeds: [42],
    constructed: [{ name: 'retry', enters: [], build: () => 'retry' }],
  },
  model: () => [
    true,
    true,
    true,
    'retry',
    'retry',
    'retry',
    'reject',
    'reject',
    'unknown',
    'unknown',
    'accepted',
    'reject',
    'retry',
    86_340_000,
  ],
  driver: (id: string, observe) => {
    try {
      const key = deliveryRetryKey(['event', id])
      observe('stable', key === deliveryRetryKey(['event', id]))
      observe('ordered', id === 'event' || key !== deliveryRetryKey([id, 'event']))
      observe('uuid', /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-8[a-f0-9]{3}-[a-f0-9]{12}$/.test(key))
      for (const [status, receipt, sending] of [
        [408, '', true],
        [429, '', true],
        [500, '', true],
        [400, '', true],
        [400, 'ack', true],
        [409, '', true],
        [409, ' ', true],
        [409, id + '-ack', true],
        [409, 'ack', false],
        [0, '', true],
      ] as const) {
        const error = status
          ? new HTTPFetchError('fixture', {
              status,
              statusText: 'fixture',
              body: '',
              headers: new Headers(receipt ? { 'x-line-accepted-request-id': receipt } : {}),
            })
          : new Error('timeout')
        const result = linePushFailure(error, sending)
        observe(
          'classification',
          result.status !== status
            ? 'incorrect HTTP status'
            : result.accepted
              ? 'accepted'
              : result.retryable
                ? 'retry'
                : result.unconfirmed
                  ? 'unknown'
                  : 'reject',
        )
      }
      observe('retry window', lineRetryWindowMs)
    } catch (error) {
      observe('threw', error instanceof Error ? error.name : 'unknown')
    }
  },
  check: (_, trace, expected) =>
    differs(
      'classification',
      'delivery',
      trace.map((t) => t.value),
      expected,
    ) ?? pass,
  calibrations: [
    {
      name: 'false acceptance',
      law: 'delivery',
      history: { constructed: 'retry' },
      corrupt: (trace) => trace.map((t, i) => (i === 7 ? { ...t, value: 'accepted' } : t)),
    },
  ],
})

oracleProperty({
  id: 'personal-role',
  law: {
    statement:
      'Only a non-owner can receive a personal write grant. A revoked role cannot be restored by an old version. An existing unrelated writer survives.',
    authority: 'Personal repository role contract and optimistic version checks',
    limits: 'Personal scope, owner and one target, no inherited team rights.',
  },
  owns: ['src/contexts/collaboration/domain/repository-grants.policy.ts#changeDirectGrant'],
  histories: {
    arbitrary: fc.array(fc.constantFrom('grant', 'remove', 'replay', 'wrong', 'owner', 'missing'), {
      minLength: 1,
      maxLength: 12,
    }),
    runs: 100,
    fixedSeeds: [42],
    constructed: [
      {
        name: 'role',
        enters: [],
        build: () => ['grant', 'remove', 'replay', 'wrong', 'owner', 'missing'],
      },
    ],
  },
  model: (actions: Array<string>) => {
    let writer = false,
      version = 0
    return actions.map((action) => {
      const status =
        action === 'replay'
          ? 'conflict'
          : ['wrong', 'owner', 'missing'].includes(action)
            ? 'invalid'
            : 'ok'
      if (status === 'ok' && writer !== (action === 'grant')) {
        writer = !writer
        version++
      }
      return [status, version, writer ? ['other', 'member'] : ['other']]
    })
  },
  driver: (actions, observe) => {
    try {
      let state = {
        ownerId: 'owner',
        archived: false,
        accessVersion: 0,
        directRoles: [{ uid: 'other', role: 'write' }],
      }
      for (const action of actions) {
        const result = changeDirectGrant<string>(
          state,
          {
            action: 'set-role',
            role: action === 'remove' ? null : action === 'wrong' ? 'read' : 'write',
            uid: action === 'owner' ? 'owner' : 'member',
            version: action === 'replay' ? Math.abs(state.accessVersion - 1) : state.accessVersion,
          },
          false,
          action !== 'missing',
        )
        if (result.status === 'ok' && result.update) state = { ...state, ...result.update }
        observe('role', [
          result.status,
          state.accessVersion,
          state.directRoles.map((r) => (r.role === 'write' ? r.uid : null)),
        ])
      }
    } catch (error) {
      observe('threw', error instanceof Error ? error.name : 'unknown')
    }
  },
  check: (_, trace, expected) =>
    differs(
      'role',
      'personal-role',
      trace.map((t) => t.value),
      expected,
    ) ?? pass,
  calibrations: [
    {
      name: 'revocation omitted',
      history: { constructed: 'role' },
      law: 'personal-role',
      corrupt: (trace) => trace.slice(1),
    },
  ],
})

const refusals = {
  'owner-role-removal': 'invalid',
  'owner-reader': 'invalid',
  'reader-lookup': 'check-user',
  'role-lookup': 'check-user',
  'reader-limit': 'conflict',
  'role-limit': 'conflict',
} as const
type Refusal = keyof typeof refusals
const cases = Object.keys(refusals) as Array<Refusal>
oracleProperty({
  id: 'grant-boundary',
  law: {
    statement:
      'A direct grant cannot redefine ownership, skip user lookup or overflow a revision. None of these attempts writes state.',
    authority: 'DirectGrantIntent, changeDirectGrant and core resource version contract',
    limits: 'Empty, active personal repository at the initial or final safe revision.',
  },
  owns: ['src/contexts/collaboration/domain/repository-grants.policy.ts#changeDirectGrant'],
  histories: {
    arbitrary: fc.shuffledSubarray(cases, { minLength: 1 }),
    runs: 40,
    fixedSeeds: [42],
    constructed: [{ name: 'boundaries', enters: [], build: () => cases }],
  },
  model: (steps: Array<Refusal>) => steps.map((step) => ({ status: refusals[step] })),
  driver: (steps, observe) => {
    for (const step of steps) {
      const version = step.endsWith('limit') ? Number.MAX_SAFE_INTEGER : 0
      const uid = step.startsWith('owner') ? 'owner' : 'member'
      const intent = step.includes('role')
        ? { action: 'set-role' as const, role: step === 'owner-role-removal' ? null : 'write' }
        : { action: 'grant-direct' as const }
      observe(
        'result',
        changeDirectGrant(
          { archived: false, ownerId: 'owner', accessVersion: version },
          { uid, version, ...intent },
          false,
          step.endsWith('lookup') ? undefined : true,
        ),
      )
    }
  },
  check: (_, trace, expected) =>
    differs(
      'result',
      'grant-boundary',
      trace.map((t) => t.value),
      expected,
    ) ?? pass,
  calibrations: [
    {
      name: 'lost refusal',
      history: { constructed: 'boundaries' },
      law: 'grant-boundary',
      corrupt: (trace) => trace.slice(1),
    },
  ],
})

oracleProperty({
  id: 'admission',
  law: {
    statement:
      'Only active postbacks become push commands, preserving source order and event IDs until inbox deduplication.',
    authority: 'LINE active and standby modes and selectEvents Batch contract',
    limits: 'Recognized private push postbacks. Persistence tested in the emulator.',
  },
  owns: [
    'src/infrastructure/integrations/line/messaging/events/line-events.protocol.ts#selectEvents',
  ],
  histories: {
    arbitrary: fc.array(fc.constantFrom('a', 'b', 'standby'), { minLength: 1, maxLength: 12 }),
    runs: 80,
    fixedSeeds: [42],
    constructed: [{ name: 'reverse', enters: [], build: () => ['b', 'standby', 'a', 'b'] }],
  },
  model: (ids: Array<string>) => ({
    destination: 'test',
    ignored: ids.filter((id) => id === 'standby').length + 3,
    jobs: ids
      .filter((id) => id !== 'standby')
      .map((id) => ({
        eventId: id,
        token: null,
        command: {
          operation: 'fixture',
          delivery: 'push',
          context: {
            type: 'postback',
            conversation: 'user',
            destination: 'test',
            eventId: id,
            subject: 'member',
            sourceId: 'member',
            timestamp: 42,
            params: { key: id },
          },
        },
      })),
  }),
  driver: (ids, observe) => {
    try {
      const events = ids.map((webhookEventId) => ({
        mode: webhookEventId === 'standby' ? 'standby' : 'active',
        webhookEventId,
        type: 'postback',
        timestamp: 42,
        postback: { data: 'fixture', params: { key: webhookEventId } },
        source: { type: 'user', userId: 'member' },
      }))
      const sample = { ...events[0], mode: 'active' }
      const batch = selectEvents(
        {
          destination: 'test',
          events: [
            ...events,
            { ...sample, source: { type: 'group', groupId: 'g' } },
            { ...sample, postback: { data: 'other' } },
            { ...sample, source: { type: 'user' } },
          ],
        },
        [
          {
            postback: 'fixture',
            conversations: ['user'],
            delivery: 'push',
            publicReply: 'ok',
            privatePostback: (_, ctx) => Promise.resolve(ctx.eventId),
          },
        ],
      )
      observe('commands', batch)
    } catch (error) {
      observe('threw', error instanceof Error ? error.name : 'unknown')
    }
  },
  check: (_, trace, expected) =>
    differs('commands', 'admission', trace[0]?.value, expected) ?? pass,
  calibrations: [
    {
      name: 'lost batch',
      history: { constructed: 'reverse' },
      law: 'admission',
      corrupt: () => [],
    },
  ],
})

oracleProperty<number, unknown>({
  id: 'GRANT-REMOVAL-01',
  law: {
    statement:
      'Removal clears both direct access paths atomically, preserves siblings and never revokes ownership.',
    authority: 'repository-grants.policy public contract',
    limits: 'Pure inputs and returned values, without storage.',
  },
  owns: ['src/contexts/collaboration/domain/repository-grants.policy.ts#changeDirectGrant'],
  histories: [0],
  label: () => 'boundary matrix',
  model: () => [
    { status: 'invalid' },
    { status: 'ok' },
    { status: 'conflict' },
    {
      status: 'ok',
      update: { directReaders: ['s'], directRoles: [{ uid: 's', role: 'read' }], accessVersion: 2 },
    },
    { status: 'ok', update: { directReaders: [], directRoles: [], accessVersion: 2 } },
    { status: 'ok', update: { directReaders: [], directRoles: [], accessVersion: 2 } },
  ],
  driver(_history, observe) {
    try {
      const api = grants

      const remove = (
        uid: string,
        version: number,
        directReaders?: Array<string>,
        directRoles?: Array<{ uid: string; role: string }>,
      ) =>
        api.changeDirectGrant(
          { ownerId: 'o', archived: true, accessVersion: version, directReaders, directRoles },
          { uid, version, action: 'remove-collaborator' },
          false,
          false,
        )
      const role = { uid: 'u', role: 'write' }
      observe('matrix', [
        remove('o', 1),
        remove('u', 1),
        remove('u', Number.MAX_SAFE_INTEGER, ['u']),
        remove('u', 1, ['s', 'u'], [role, { uid: 's', role: 'read' }]),
        remove('u', 1, ['u']),
        remove('u', 1, [], [role]),
      ])
    } catch (error) {
      observe('unexpected exception', String(error))
    }
  },
  check: (_, trace, expected) =>
    differs('matrix', 'GRANT-REMOVAL-01', trace, [{ checkpoint: 'matrix', value: expected }]) ??
    pass,
  calibrations: [
    {
      name: 'lost decisions',
      law: 'GRANT-REMOVAL-01',
      history: { enumerated: 0 },
      corrupt: () => [],
    },
  ],
})
