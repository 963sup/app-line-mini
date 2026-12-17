/** Reserve a single attempt for a bot-scoped update before sending pong.
 * A lost acknowledgement keeps the reservation to avoid duplicate delivery.
 */
export function telegramPingResponder(
  claim: (updateId: number) => Promise<boolean>,
  send: (chatId: number, text: string) => Promise<unknown>,
) {
  return async (updateId: number, chatId: number) => {
    try {
      if (!(await claim(updateId))) return 'duplicate' as const
    } catch {
      console.error('Telegram update claim failed')
      return 'claim-failed' as const
    }
    try {
      await send(chatId, 'pong')
      return 'accepted' as const
    } catch {
      // SDK exceptions can contain the token, chat and payload.
      console.error('Telegram reply unconfirmed')
      return 'unconfirmed' as const
    }
  }
}
