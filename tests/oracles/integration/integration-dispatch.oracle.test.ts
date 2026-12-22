/*
# 派送期限與 Telegram 診斷重送

## Purpose

派送期限與 Telegram 診斷重送。避免截止瞬間仍送出通知。

```ts
receiveTelegramWebhook(unverifiedRequest, ports) // → no dispatch
telegramPingResponder(reserveUpdate, sendReply) // → duplicate update cannot send twice
```

## Scope

驗證通知派送函式與 Telegram Webhook、診斷回應器間的呼叫順序及結果。

## Laws

### MSG-DISPATCH-01

延遲通知必須已保留、仍獲授權且尚未抵達有效截止時間。Telegram 私聊診斷回覆須先保留更新編號，確認遺失也不得重送，未通過來源驗證不得進入派送。保留失敗與結果不明須記錄不含供應商錯誤細節的診斷。

## Authority

MSG-DISPATCH-01 依據 [來源契約](../../../src/contexts/communication/AGENTS.md)。

## Invariants

延遲通知必須已保留、仍獲授權且尚未抵達有效截止時間。

## State Transitions

保留 → 送出 → 確認成功或結果不明 → 同更新重送。兩條路徑都只能送出一次。

## Edge Cases

期限前後與重送、回覆結果不明、保留失敗。

## Counterexamples

校準刻意模擬截止瞬間仍送出通知，應由 MSG-DISPATCH-01 捕獲。

## Known Limitations

單一機器人的合成保留紀錄，不使用 SDK 或真實通道。

## Unresolved Design Decisions

本範圍沒有待決政策。
*/
import { differs, oracleProperty, pass } from '@tanstack/oracles'
import * as fc from 'fast-check'
import { vi } from 'vitest'
import * as messaging from '../../../src/contexts/communication/adapters/outbound/messaging/messaging-dispatch.adapter.ts'
import { telegramPingResponder } from '../../../src/contexts/communication/adapters/outbound/messaging/telegram/messaging-telegram-ping.server.ts'
import { receiveTelegramWebhook } from '../../../src/interfaces/webhooks/telegram/telegram-webhook.server.ts'

const deadline = 100
const outcomes = ['accepted', 'lost', 'busy'] as const
const law = 'MSG-DISPATCH-01'
const histories = fc.tuple(fc.integer({ min: 0, max: 1000 }), fc.constantFrom(...outcomes))
oracleProperty<typeof histories extends fc.Arbitrary<infer H> ? H : never, unknown>({
  id: law,
  law: {
    statement:
      '延遲通知必須已保留、仍獲授權且尚未抵達有效截止時間。Telegram 私聊診斷回覆須先保留更新編號，確認遺失也不得重送，未通過來源驗證不得進入派送。保留失敗與結果不明須記錄不含供應商錯誤細節的診斷。',
    authority: 'src/contexts/communication/AGENTS.md',
    limits: '單一機器人的合成保留紀錄，不使用 SDK 或真實通道。',
  },
  owns: [
    'src/contexts/communication/adapters/outbound/messaging/messaging-dispatch.adapter.ts#dispatchIfCurrent',
    'src/contexts/communication/adapters/outbound/messaging/telegram/messaging-telegram-ping.server.ts#telegramResponder',
    'src/contexts/communication/adapters/outbound/messaging/telegram/messaging-telegram-ping.server.ts#telegramPingResponder',
  ],
  histories: {
    arbitrary: histories,
    fixedSeeds: [42],
    runs: 60,
    fixed: [
      { name: '期限前後與重送', history: [1, 'accepted'] },
      { name: '回覆結果不明', history: [2, 'lost'] },
      { name: '保留失敗', history: [0, 'busy'] },
    ],
  },
  model(h) {
    const [id, outcome] = h
    const sent = outcome !== 'busy'
    return {
      delivery: ['accepted', 'stopped', 'stopped', 'stopped', 'stopped', 'stopped'],
      calls: [99],
      statuses: [403, 400, 204, outcome === 'lost' ? 502 : sent ? 204 : 503, sent ? 204 : 503],
      reads: 4,
      permissions: sent
        ? [
            { kind: 'diagnostic', reserved: true },
            { kind: 'diagnostic', reserved: false },
          ]
        : [],
      diagnostics:
        outcome === 'busy' ? ['claim', 'claim'] : outcome === 'lost' ? ['unconfirmed'] : [],
      effects: sent
        ? [
            ['claim', id],
            ['send', 7, 'pong'],
            ['claim', id],
          ]
        : [
            ['claim', id],
            ['claim', id],
          ],
    }
  },
  async driver(h, observe) {
    // Record actual diagnostic permissions without replacing the dispatch decision.
    const dispatch = vi.spyOn(messaging, 'dispatchIfCurrent')
    const diagnostics: Array<string> = []
    const log = vi.spyOn(console, 'error').mockImplementation((...args: Array<unknown>) => {
      const message = args.join(' ')
      diagnostics.push(
        message.includes('fixture')
          ? 'leak'
          : message.includes('claim')
            ? 'claim'
            : message.includes('unconfirmed')
              ? 'unconfirmed'
              : 'unknown',
      )
    })
    try {
      const [id, outcome] = h
      const calls: Array<number> = [],
        delivery = []
      for (const [reserved, authorized, now, sendBefore] of [
        [true, true, 99, deadline],
        [true, true, 100, deadline],
        [true, true, 101, deadline],
        [false, true, 98, deadline],
        [true, false, 97, deadline],
        [true, true, 96, Infinity],
      ] as const)
        delivery.push(
          await messaging.dispatchIfCurrent(
            { kind: 'notification', reserved, authorized, sendBefore, clock: () => now },
            () => Promise.resolve(calls.push(now)),
          ),
        )
      dispatch.mockClear()
      const effects: Array<Array<string | number>> = []
      let reserved = false,
        reads = 0
      const answerPing = telegramPingResponder(
        (update) => {
          effects.push(['claim', update])
          if (outcome === 'busy') return Promise.reject(new Error('fixture'))
          if (reserved) return Promise.resolve(false)
          reserved = true
          return Promise.resolve(true)
        },
        (chat, text) => {
          effects.push(['send', chat, text])
          return outcome === 'lost' ? Promise.reject(new Error('fixture')) : Promise.resolve()
        },
      )
      const statuses = []
      for (const mode of ['invalid', 'mismatch', 'group', 'private', 'private']) {
        const request = new Request('https://fixture.invalid', {
          headers: { 'X-Telegram-Bot-Api-Secret-Token': mode === 'invalid' ? 'wrong' : 'local' },
        })
        const response = await receiveTelegramWebhook(request, {
          secret: 'local',
          answerPing,
          readBoundedBody: () => {
            reads++
            return Promise.resolve(
              new TextEncoder().encode(
                JSON.stringify({
                  update_id: id,
                  message: {
                    text: '/ping',
                    chat: { type: mode === 'group' ? 'group' : 'private', id: 7 },
                    from: { id: mode === 'mismatch' ? 8 : 7, is_bot: false },
                  },
                }),
              ),
            )
          },
        })
        statuses.push(response.status)
      }
      const permissions = dispatch.mock.calls.map(([permission]) => permission)
      observe('result', { delivery, calls, statuses, reads, effects, diagnostics, permissions })
    } catch (error) {
      observe('result', { threw: error instanceof Error ? error.name : 'unknown' })
    } finally {
      dispatch.mockRestore()
      log.mockRestore()
    }
  },
  check: (_, trace, expected) =>
    differs('result', law, trace, [{ checkpoint: 'result', value: expected }]) ?? pass,
  calibrations: [
    {
      name: '截止瞬間仍送出通知',
      law,
      history: { fixed: '期限前後與重送' },
      corrupt(trace) {
        const value = structuredClone(trace[0].value) as { calls: Array<number> }
        value.calls.push(100)
        return [{ checkpoint: 'result', value }]
      },
    },
  ],
})
