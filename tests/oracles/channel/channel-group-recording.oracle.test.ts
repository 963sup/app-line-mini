/*
# 群組收集開關

## Purpose

管理員控制整群授權成員的新訊息收集。

```ts
setRecording(input, ports) // → no recording write when the actor is not a current authorized administrator
```

## Scope

已驗證群組事件與現行政策的交易決策。[群組綁定與能力設定](../integration/line-operations.md#invariants)另驗。綁定本身不授予訊息收集權。

## Laws

### GROUP-RECORD-01

只有目前有權的管理員能在有效期限內切換；保留名單、期限與既有內容。舊事件不能覆寫新狀態。

## Authority

GROUP-RECORD-01 依據管理員整群開關需求及 docs/design/line/SECURITY.md。

## Invariants

拒絕、過時與重送均不寫入。

## State Transitions

開始或停止各推進一次版本，時間相同時停止優先。

## Edge Cases

生效瞬間、到期、未來事件、缺少政策、非管理員與重送。

## Counterexamples

校準將成功寫入替換為空結果。

## Known Limitations

不驗證 LINE 網路與 Firestore 交易。

## Unresolved Design Decisions

此範圍無待決項目。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import { setRecording } from '../../../src/contexts/communication/application/channel-set-recording.command.ts'
import type { Conversation } from '../../../src/contexts/communication/domain/channel-conversation.aggregate.ts'

const law = 'GROUP-RECORD-01'
const start = { actor: 'admin', eventId: 'start', enabled: true, at: 10 }
const stop = { ...start, eventId: 'stop', enabled: false }
const base: Conversation = {
  policy: {
    id: 'p',
    subject: 'admin',
    bindingRevision: 'r',
    resource: { kind: 'Repository', id: 'repo' },
    authors: ['a', 'b'],
    notice: 'notice',
    startedAt: 5,
    expiresAt: 20,
  },
  messages: [],
  evidenceSequence: 0,
  summary: null,
  revision: 3,
}
type Case = {
  input: typeof start
  last?: typeof start
  now?: number
  missing?: boolean
  status: string
}
const cases: Array<Case> = [
  { input: start, status: 'ok' },
  { input: stop, status: 'ok' },
  { input: start, missing: true, status: 'missing' },
  { input: { ...start, at: 5 }, status: 'ok' },
  { input: { ...start, at: 4 }, status: 'denied' },
  { input: { ...start, at: 8.5 }, status: 'denied' },
  { input: { ...start, eventId: '' }, status: 'denied' },
  { input: { ...start, actor: '' }, status: 'denied' },
  { input: { ...start, actor: 'member' }, status: 'denied' },
  { input: start, now: 10, status: 'ok' },
  { input: start, now: 9, status: 'denied' },
  { input: start, now: 20, status: 'denied' },
  { input: start, last: start, status: 'replay' },
  { input: stop, last: stop, status: 'replay' },
  { input: start, last: stop, status: 'stale' },
  { input: stop, last: start, status: 'ok' },
  { input: { ...start, eventId: 'other' }, last: start, status: 'stale' },
  { input: { ...start, actor: 'owner' }, last: start, status: 'stale' },
  { input: { ...stop, enabled: true }, last: stop, status: 'stale' },
  { input: { ...start, at: 9 }, last: stop, status: 'stale' },
  { input: { ...start, at: 11 }, last: stop, status: 'ok' },
]
oracleProperty<Case, unknown>({
  id: law,
  law: {
    statement: '管理員依有效政策切換，拒絕與重送不寫入。',
    authority: 'docs/design/line/SECURITY.md',
    limits: '不驗證外部交付',
  },
  owns: ['src/contexts/communication/application/channel-set-recording.command.ts#setRecording'],
  histories: cases,
  label: (s) => JSON.stringify(s),
  model: ({ status, input }) => ({
    status,
    writes:
      status === 'ok'
        ? [{ ...base, revision: 4, policy: { ...base.policy, recording: input } }]
        : [],
  }),
  async driver({ input, last, now, missing }, observe) {
    const writes: Array<Conversation> = []
    try {
      const status = await setRecording(input, {
        read: () =>
          Promise.resolve(
            missing
              ? undefined
              : { ...base, policy: { ...base.policy, ...(last && { recording: last }) } },
          ),
        permitted: (_, actor) => Promise.resolve(actor !== 'member'),
        save: (r) => writes.push(r),
        now: () => now ?? 15,
      })
      observe('result', { status, writes })
    } catch {
      observe('result', 'threw')
    }
  },
  check: (_, trace, expected) =>
    differs('result', law, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [{ name: '未寫入', law, history: { enumerated: 0 }, corrupt: () => [] }],
})
