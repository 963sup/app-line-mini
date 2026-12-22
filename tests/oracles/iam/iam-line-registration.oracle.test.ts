/*
# IAM LINE 一鍵確認註冊

## Purpose

保護新版註冊的零手動輸入、當次確認卡，以及唯一帳戶與公開 ID 的一致性。

```ts
registerLineChat(startEvent, ports) // → confirmation draft without account creation
registerLineChat(expiredConfirmation, ports) // → no account creation
```

## Scope

從已驗證私聊進入 Account 註冊用例，觀察每次交易結果、草稿、占名、帳戶建立及提交後 Auth 呼叫。Profile 由可信渠道取得；此處以合成輸入替代外部服務。

## Laws

### IAM-REG-01

每個尚未綁定的有效 LINE 註冊開始事件，應從有效顯示名稱產生待確認草稿與合法公開 ID，不占名、不建帳；只有當次未逾期草稿的確認可在同一交易占名及建立帳戶。取消、逾時、舊卡、無效名稱、既有帳戶、跨入口衝突均不能建立新帳戶。占名衝突重新提供待確認草稿；已成功的重送只能依仍一致的 UID 重試 Auth，不得重建或覆寫。

## Authority

- 2026-12-18 使用者核准一鍵確認註冊、使用 LINE name 並自動產生公開 ID。
- [IAM 私聊註冊](../../../docs/domain/iam.model.md#model-12)、[IAM 身分映射及唯一名稱](../../../docs/domain/iam.model.md#scope) 與 [Organization Username](../../../src/contexts/governance/domain/organization-account-addressing.aggregate.ts)。

## Invariants

名稱僅初始化平台 Profile；唯一公開 ID 與平台 UID 不可用 LINE 顯示名稱推定。確認卡以草稿事件識別限定；10 分鐘、事件單調性、再次身分核對、原子占名、Auth 提交後重試不變。

## State Transitions

開始 → 待確認 → 建立。取消或期限到達 → 關閉。占名衝突 → 新待確認卡；既有或衝突身分拒絕建立。舊版姓名／公開 ID 草稿要求重新開始，不遷移。

## Edge Cases

產生 Unicode 名稱及可變事件時刻；固定案例覆蓋 1/50/51 碼點、缺少名稱、控制字元、重送、逾時邊界、較舊／同毫秒事件、失效卡、重啟、取消、占名衝突、既有身分及確認時身分改變。

## Counterexamples

校準將有效確認的結果替換為已建立但無占名、無確認便建帳、重放新增帳戶或不符合草稿識別仍建帳的錯誤觀測；逐次比對應拒絕。

## Known Limitations

以合成 UnitOfWork 驗證交易內的寫入意圖與提交順序；不證明 Firestore 的實際競爭提交、LINE Profile HTTP、簽章、回應 Flex 或真實 LINE 送達。URL 名稱由合成隨機 ID 決定；熵源不在本 oracle 範圍。

## Unresolved Design Decisions

沒有待決的主流程政策；LINE 名稱無法取得時不建帳，提示重新開始。
*/
import type { UsernameStore } from '../../../src/contexts/governance/ports/outbound/organization-username-store.out-port.ts'
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import { registerLineChat } from '../../../src/contexts/governance/application/iam-register-line-chat.command.ts'
import type { RegistrationInput } from '../../../src/contexts/governance/ports/inbound/iam-register-line-chat.in-port.ts'
import { transactionScopeBrand } from '../../../src/core/transaction/transaction-scope.core.ts'
import type {
  RegistrationStep,
  RegistrationStore,
} from '../../../src/contexts/governance/ports/outbound/iam-register-line.out-port.ts'
import type { UnitOfWork } from '../../../src/core/transaction/transaction-unit-of-work.core.ts'

type Identity = Awaited<ReturnType<RegistrationStore['identity']>>
type Action = {
  kind: 'start' | 'confirm' | 'cancel'
  eventId: string
  timestamp: number
  now: number
  displayName?: string
  draftId?: string
  id: string
  identity?: Identity
  taken?: boolean
}
type Draft = {
  stage: string
  eventId: string
  timestamp: number
  expires: number
  displayName?: string
  username?: string
  uid?: string
  draftId?: string
}
type Creation = { uid: string; displayName: string; username: string }
type Observation = {
  result: unknown
  draft: Draft | undefined
  creates: Array<Creation>
  reservations: Array<{ username: string; uid: string }>
  auth: Array<string>
  identityReads: number
}
const clock = 1800000000000
const ttl = 600000
const uuid = (index: number) => index.toString(16).padStart(8, '0') + '-abcd-4000-8000-000000000000'
const publicId = (index: number) => 'member-' + index.toString(16).padStart(8, '0') + 'abcd'
const cue = (kind: Action['kind'], index: number, options: Partial<Action> = {}): Action => ({
  kind,
  eventId: 'event-' + index,
  timestamp: clock + index,
  now: clock + index,
  id: uuid(index),
  ...options,
})
type History = { actions: Array<Action>; legacy?: Draft }
const start = (index: number, displayName = '小安') => cue('start', index, { displayName })
const confirm = (index: number, draft = 1, options: Partial<Action> = {}) =>
  cue('confirm', index, { draftId: 'event-' + draft, ...options })
const cancel = (index: number, draft?: number) =>
  cue('cancel', index, { draftId: draft === undefined ? undefined : 'event-' + draft })
const existing = { state: 'registered', uid: 'existing' } as const
const conflict = { state: 'conflict' } as const
const blankHistory = (actions: Array<Action>): History => ({ actions })

// The model is a declarative protocol over offered cards and receipts; it computes
// expected observations without invoking naming, registration or identity policies.
function model(history: History): Array<Observation> {
  let draft = history.legacy
  let identity: Identity = { state: 'unregistered' }
  const creates: Array<Creation> = [],
    reservations: Observation['reservations'] = [],
    auth: Array<string> = []
  let identityReads = 0
  const offer = () => ({
    status: 'confirm',
    draftId: draft!.eventId,
    displayName: draft!.displayName,
    username: draft!.username,
  })
  return history.actions.map((action) => {
    if (action.identity) identity = action.identity
    let result: unknown
    const event = { eventId: action.eventId, timestamp: action.timestamp }
    const id = 'line-' + action.id
    // A card grant is valid only within its original interval and for its event.
    const validEvent =
      action.eventId.length > 0 &&
      Number.isInteger(action.timestamp) &&
      Math.abs(action.timestamp) <= Number.MAX_SAFE_INTEGER &&
      action.timestamp - action.now <= 60000 &&
      action.now - action.timestamp < ttl
    const same = draft?.eventId === action.eventId
    const later = !draft || action.timestamp > draft.timestamp
    const open = draft && action.now < draft.expires
    const activeCard = draft?.stage === 'confirm' && action.draftId === draft.eventId
    const currentReceipt =
      draft?.stage === 'created' &&
      (same || (action.kind === 'confirm' && action.draftId === draft.draftId))
    const close = () => {
      draft = { ...event, stage: 'closed', expires: draft!.expires }
    }
    const preview = (name: string, expiry: number) => {
      draft = {
        ...event,
        stage: 'confirm',
        displayName: name,
        username: 'member-' + action.id.split('-').slice(0, 2).join('').toLowerCase(),
        expires: expiry,
      }
      return offer()
    }
    if (validEvent) {
      const receiptRead = open && currentReceipt && (same || later)
      const beginRead = !same && later && action.kind === 'start'
      const confirmRead = !same && later && open && activeCard && action.kind === 'confirm'
      if (receiptRead || beginRead || confirmRead) identityReads++
      if (
        open &&
        currentReceipt &&
        identity.state === 'registered' &&
        identity.uid === draft?.uid &&
        (same || later)
      ) {
        auth.push(identity.uid)
        result = 'created'
      } else if (same && open && draft?.stage === 'confirm') result = offer()
      else if (!same && later) {
        if (action.kind === 'start') {
          if (identity.state !== 'unregistered') result = identity.state
          else {
            const name = action.displayName?.trim()
            // Unicode code points, not grapheme clusters, define the documented limit.
            let count = 0
            let singleLine = true
            for (const point of name ?? '') {
              count++
              if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(point)) singleLine = false
            }
            const valid = name && count <= 50 && singleLine
            if (valid) result = preview(name, action.timestamp + ttl)
            else {
              draft = { ...event, stage: 'closed', expires: action.timestamp + ttl }
              result = 'profileUnavailable'
            }
          }
        } else if (draft && (draft.stage === 'name' || draft.stage === 'username')) {
          if (action.kind === 'cancel' && action.draftId === undefined) {
            const expired = action.now >= draft.expires
            close()
            result = expired ? 'expired' : 'cancelled'
          } else result = 'stale'
        } else if (
          activeCard ||
          (draft?.stage === 'confirm' && action.kind === 'cancel' && action.draftId === undefined)
        ) {
          if (!open || action.kind === 'cancel') {
            close()
            result = open ? 'cancelled' : 'expired'
          } else if (identity.state !== 'unregistered') {
            close()
            result = identity.state
          } else if (action.taken) result = preview(draft!.displayName!, draft!.expires)
          else {
            const username = draft!.username!,
              displayName = draft!.displayName!,
              draftId = draft!.eventId,
              expires = draft!.expires
            reservations.push({ username, uid: id })
            creates.push({ uid: id, displayName, username })
            identity = { state: 'registered', uid: id }
            draft = { ...event, stage: 'created', expires, uid: id, draftId }
            auth.push(id)
            result = 'created'
          }
        } else if (action.kind === 'confirm' || action.draftId !== undefined) result = 'stale'
      }
    }
    return structuredClone({ result, draft, creates, reservations, auth, identityReads })
  })
}

// The driver uses the actual Account entry with a synthetic transaction-scoped store.
// Each attempt records all concrete writes and Auth effects, not only the reply.
async function driver(history: History, observe: (name: string, value: unknown) => void) {
  let draft = history.legacy as RegistrationStep | undefined
  let identity: Identity = { state: 'unregistered' }
  const creates: Array<Creation> = [],
    reservations: Observation['reservations'] = [],
    auth: Array<string> = []
  let identityReads = 0
  let taken = false,
    inTransaction = false
  const scope = { [transactionScopeBrand]: true } as const
  const names: UsernameStore = {
    account: () => Promise.resolve(undefined),
    binding: () => Promise.resolve(taken ? { kind: 'Organization', id: 'other' } : null),
    receipt: () => Promise.resolve(undefined),
    reserve: (username, target) => {
      if (!inTransaction) throw Error('reserve before transaction')
      reservations.push({ username, uid: target.id })
    },
    update: () => {
      throw Error('unexpected name update')
    },
    record: () => {
      throw Error('unexpected name receipt')
    },
  }
  const store: RegistrationStore = {
    step: () => Promise.resolve(draft),
    save: (s) => {
      if (!inTransaction) throw Error('save before transaction')
      draft = s
    },
    identity: () => {
      identityReads++
      return Promise.resolve(identity)
    },
    names,
    create: (uid, displayName, username) => {
      if (!inTransaction) throw Error('create before transaction')
      creates.push({ uid, displayName, username })
      identity = { state: 'registered', uid }
    },
  }
  const work: UnitOfWork = {
    async run(fn) {
      inTransaction = true
      try {
        return await fn(scope)
      } finally {
        inTransaction = false
      }
    },
  }
  for (const action of history.actions) {
    if (action.identity) identity = action.identity
    taken = action.taken ?? false
    const { kind, eventId, timestamp, displayName, draftId } = action
    let result: unknown
    try {
      result = await registerLineChat(
        { kind, eventId, timestamp, displayName, draftId } as RegistrationInput,
        {
          newId: () => action.id,
          now: () => action.now,
          work,
          store: () => store,
          ensureUser: (uid) => {
            if (inTransaction) throw Error('Auth before commit')
            auth.push(uid)
            return Promise.resolve()
          },
        },
      )
    } catch (error) {
      result = { error: String(error) }
    }
    observe('event', structuredClone({ result, draft, creates, reservations, auth, identityReads }))
  }
}

// The history grammar varies names and each protocol event. Fixed histories reconstruct
// the states with exact deadlines and stale/replayed cards; generated histories explore
// the same graph with arbitrary timestamps/actions, not unknown provider event kinds.
const names = fc.constantFrom(
  undefined,
  '',
  '   ',
  '小安',
  'A',
  '🙂'.repeat(50),
  '🙂'.repeat(51),
  'a\nb',
  'a\u2028b',
  'a\u2029b',
  '  Alice  ',
)
const actionArbitrary = fc
  .record({
    kind: fc.constantFrom<Action['kind']>('start', 'confirm', 'cancel'),
    index: fc.integer({ min: 1, max: 12 }),
    at: fc.constantFrom(-1, 0, 1, 2, 3, 60000, 60001, 599999, 600000, 600001, NaN, 1.5),
    now: fc.constantFrom(0, 1, 2, 3, 600000, 600001, 660001),
    displayName: names,
    draftId: fc.constantFrom('event-1', 'event-2', 'event-3', 'other'),
    identity: fc.constantFrom(undefined, { state: 'unregistered' } as const, existing, conflict),
    taken: fc.boolean(),
  })
  .map(({ index, at, now, ...rest }) => ({
    ...rest,
    eventId: 'event-' + index,
    timestamp: clock + at,
    now: clock + now,
    id: uuid(index),
  }))
const fixed = [
  {
    name: 'valid confirmation and replay',
    history: blankHistory([start(1), confirm(2), confirm(2), confirm(3)]),
  },
  {
    name: 'start replay retains original snapshot',
    history: blankHistory([start(1), start(1, 'changed'), confirm(2)]),
  },
  {
    name: 'restart and stale card',
    history: blankHistory([start(1), start(2, '新名字'), confirm(3, 1), confirm(4, 2)]),
  },
  {
    name: 'collision then confirmation',
    history: blankHistory([start(1), confirm(2, 1, { taken: true }), confirm(3, 1), confirm(4, 2)]),
  },
  { name: 'cancel and stale confirm', history: blankHistory([start(1), cancel(2, 1), confirm(3)]) },
  { name: 'typed cancellation', history: blankHistory([start(1), cancel(2), confirm(3)]) },
  {
    name: 'expiry exact',
    history: blankHistory([
      start(1),
      confirm(2, 1, { timestamp: clock + ttl + 1, now: clock + ttl + 1 }),
    ]),
  },
  {
    name: 'expiry last millisecond',
    history: blankHistory([start(1), confirm(2, 1, { timestamp: clock + ttl, now: clock + ttl })]),
  },
  {
    name: 'same millisecond and older event',
    history: blankHistory([
      start(2),
      confirm(3, 2, { timestamp: clock + 2 }),
      confirm(4, 2, { timestamp: clock + 1 }),
      confirm(5, 2),
    ]),
  },
  {
    name: 'existing and conflict',
    history: blankHistory([
      cue('start', 1, { identity: existing }),
      cue('start', 2, { identity: conflict }),
    ]),
  },
  {
    name: 'identity changes before confirmation',
    history: blankHistory([start(1), confirm(2, 1, { identity: existing })]),
  },
  {
    name: 'conflict before confirmation',
    history: blankHistory([start(1), confirm(2, 1, { identity: conflict })]),
  },
  {
    name: 'same receipt at expiry',
    history: blankHistory([start(1), confirm(2), confirm(2, 1, { now: clock + ttl + 1 })]),
  },
  {
    name: 'old confirmation card at expiry',
    history: blankHistory([
      start(1),
      confirm(2),
      confirm(3, 1, { timestamp: clock + ttl + 1, now: clock + ttl + 1 }),
    ]),
  },
  {
    name: 'replay binding points elsewhere',
    history: blankHistory([
      start(1),
      confirm(2),
      confirm(2, 1, { identity: existing }),
      confirm(3, 1, { identity: existing }),
    ]),
  },
  {
    name: 'fresh confirmation after conflict',
    history: blankHistory([start(1), confirm(2), confirm(3, 1, { identity: conflict })]),
  },
  {
    name: 'replayed cancelled card',
    history: blankHistory([start(1), cancel(2, 1), cancel(2, 1)]),
  },
  {
    name: 'legacy cancel',
    history: {
      legacy: { stage: 'name', eventId: 'event-1', timestamp: clock + 1, expires: clock + ttl },
      actions: [cancel(2), confirm(3)],
    },
  },
  {
    name: 'legacy cancel expired',
    history: {
      legacy: { stage: 'name', eventId: 'event-1', timestamp: clock + 1, expires: clock + ttl },
      actions: [cue('cancel', 2, { timestamp: clock + ttl, now: clock + ttl })],
    },
  },
  {
    name: 'confirm draft replay at expiry after collision',
    history: blankHistory([
      start(1),
      confirm(2, 1, { taken: true }),
      confirm(2, 1, { taken: true, now: clock + ttl + 1 }),
    ]),
  },
  {
    name: 'identity revoked on replay',
    history: blankHistory([start(1), confirm(2), confirm(2, 1, { identity: conflict })]),
  },
  {
    name: 'invalid profile',
    history: blankHistory([
      start(1, ''),
      start(2, '🙂'.repeat(51)),
      start(3, 'a\nb'),
      start(4, 'a\u2028b'),
      start(5, 'a\u2029b'),
      start(6, '🙂'.repeat(50)),
      confirm(7, 6),
    ]),
  },
  {
    name: 'legacy draft is not confirmed',
    history: {
      legacy: {
        stage: 'username',
        eventId: 'event-1',
        timestamp: clock + 1,
        expires: clock + ttl,
        displayName: 'legacy',
      },
      actions: [confirm(2), start(3), confirm(4, 3)],
    },
  },
  {
    name: 'empty event and future edge',
    history: blankHistory([
      cue('start', 1, { eventId: '', displayName: 'A' }),
      cue('start', 2, { timestamp: clock + 60001, now: clock, displayName: 'A' }),
      cue('start', 3, { timestamp: clock + 60000, now: clock, displayName: 'A' }),
    ]),
  },
]
const law = 'IAM-REG-01'
oracleProperty<History, Array<Observation>>({
  id: law,
  law: {
    statement:
      'A verified fresh LINE registration offers one draft with a LINE display name and generated public ID. Only its legal confirmation can create and reserve once; replay and rejection preserve the account.',
    authority:
      'docs/domain/iam.model.md#model, docs/domain/iam.model.md#scope, user approval 2026-12-18',
    limits:
      'Synthetic Account transaction ports; no network, real Firestore contention or provider delivery.',
  },
  owns: ['src/contexts/governance/application/iam-register-line-chat.command.ts#registerLineChat'],
  histories: {
    arbitrary: fc.oneof(
      fc.constantFrom(...fixed.map(({ history }) => history)),
      fc.array(actionArbitrary, { minLength: 1, maxLength: 12 }).map((actions) => ({ actions })),
      names.map((displayName) =>
        blankHistory([cue('start', 1, { displayName }), confirm(2), confirm(2)]),
      ),
    ),
    fixedSeeds: [731],
    runs: 160,
    fixed,
  },
  // Avoid extra receipt-path evaluations when an event cannot authorize a receipt reread.
  work: { ratio: 1.01 },
  model,
  driver,
  check: (_, trace, expected) =>
    differs(
      'events',
      law,
      trace,
      expected.map((value) => ({ checkpoint: 'event', value })),
    ) ?? pass,
  calibrations: [
    {
      name: 'missing reservation',
      law,
      history: { fixed: 'valid confirmation and replay' },
      corrupt(trace) {
        const copy = structuredClone(trace)
        const value = copy[1].value as Observation
        value.reservations = []
        return copy
      },
    },
    {
      name: 'creation before confirmation',
      law,
      history: { fixed: 'valid confirmation and replay' },
      corrupt(trace) {
        const copy = structuredClone(trace)
        const value = copy[0].value as Observation
        value.creates.push({ uid: 'line-' + uuid(1), displayName: '小安', username: publicId(1) })
        return copy
      },
    },
    {
      name: 'stale card creates account',
      law,
      history: { fixed: 'restart and stale card' },
      corrupt(trace) {
        const copy = structuredClone(trace)
        ;(copy[2].value as Observation).result = 'created'
        return copy
      },
    },
  ],
})
