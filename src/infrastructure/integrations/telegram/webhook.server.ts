import { readBoundedBody } from '../../http/request/bounded-body.server.ts'
import { timingSafeEqual } from 'node:crypto'

type Dependencies = {
  secret: string | undefined
  claim: (updateId: number) => Promise<boolean>
  reply: (chatId: number) => Promise<void>
}

function status(code: number) {
  return new Response(null, { status: code, headers: { 'Cache-Control': 'no-store' } })
}

/** Authenticate a Telegram update and answer only private /ping messages.
 * Claim before sending. A lost acknowledgement must never trigger a second send.
 */
export async function receiveTelegramWebhook(
  request: Request,
  { secret, claim, reply }: Dependencies,
) {
  if (!secret || !/^[A-Za-z0-9_-]{1,256}$/.test(secret)) return status(503)
  const provided = Buffer.from(request.headers.get('X-Telegram-Bot-Api-Secret-Token') ?? '')
  if (provided.length !== secret.length || !timingSafeEqual(provided, Buffer.from(secret)))
    return status(403)

  let update
  try {
    const bytes = await readBoundedBody(request)
    if (!bytes) return status(400)
    update = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return status(400)
  }
  if (!Number.isSafeInteger(update?.update_id) || update.update_id < 0) return status(400)
  const message = update.message
  if (message?.text !== '/ping' || message.chat?.type !== 'private') return status(204)
  const chatId = message.chat.id
  if (
    !Number.isSafeInteger(chatId) ||
    chatId <= 0 ||
    message.from?.id !== chatId ||
    message.from.is_bot !== false
  )
    return status(400)

  try {
    if (!(await claim(update.update_id))) return status(204)
  } catch {
    console.error('Telegram update claim failed')
    return status(503)
  }
  try {
    await reply(chatId)
  } catch {
    // SDK exceptions can contain the token, chat and payload. Keep the receipt on ambiguous delivery.
    console.error('Telegram reply unconfirmed')
    return status(502)
  }
  return status(204)
}
