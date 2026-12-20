import { dispatchIfCurrent } from '../messaging-dispatch.adapter.ts'
/** Reserve a single attempt for a bot-scoped update before sending pong.
 * A lost acknowledgement keeps the reservation to avoid duplicate delivery.
 */
export function telegramResponder<T>(
  claim: (updateId: number) => Promise<boolean>,
  send: (target: T) => Promise<unknown>,
) {
  return async (updateId: number, target: T) => {
    let reserved: boolean
    try {
      reserved = await claim(updateId)
    } catch {
      console.error('Telegram update claim failed')
      return 'claim-failed' as const
    }
    try {
      const outcome = await dispatchIfCurrent({ kind: 'diagnostic', reserved }, () => send(target))
      return outcome === 'stopped' ? ('duplicate' as const) : outcome
    } catch {
      // SDK exceptions can contain the token, chat and payload.
      console.error('Telegram reply unconfirmed')
      return 'unconfirmed' as const
    }
  }
}

export function telegramPingResponder(
  claim: (id: number) => Promise<boolean>,
  send: (id: number, text: string) => Promise<unknown>,
) {
  return telegramResponder<number>(claim, (id) => send(id, 'pong'))
}
